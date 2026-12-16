import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import api from '../services/api';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { formatKg, formatPoints } from '../lib/format';

const PERIODS = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];

const PODIUM = { 1: 'bg-turmeric text-white', 2: 'bg-[#8E9C96] text-white', 3: 'bg-[#B8794A] text-white' };

const Leaderboard = () => {
  const [period, setPeriod] = useState('month');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);

  const load = async (p = period) => {
    setRows(null);
    setError(false);
    try {
      const res = await api.get('/api/leaderboard', { params: { period: p } });
      setRows(res.data?.data ?? []);
    } catch {
      setError(true);
    }
  };

  useEffect(() => {
    load(period);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const me = rows?.find((r) => r.currentUser);

  return (
    <>
      <PageHeader
        backTo="/dashboard"
        title="Leaderboard"
        description="Ranked by eco points: days logged, CO₂e avoided through lower-carbon choices, goals and badges. Other members' names are partly hidden."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-white p-1 ring-1 ring-line" role="tablist" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${period === p.key ? 'bg-canopy text-white' : 'text-body hover:text-ink'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {me && (
          <p className="text-sm text-muted">
            You're <span className="num font-semibold text-ink">#{me.rank}</span> with <span className="num font-semibold text-ink">{formatPoints(me.points)}</span> points
          </p>
        )}
      </div>

      {error ? (
        <ErrorState message="We couldn't load the leaderboard." onRetry={() => load()} />
      ) : rows === null ? (
        <div className="panel flex justify-center py-16">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <div className="panel">
          <EmptyState icon={Trophy} title="No one has scored yet in this period" action={<Link to="/log-activity" className="btn-primary">Log an activity</Link>}>
            Be the first on the board.
          </EmptyState>
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="data-table min-w-[620px]">
            <thead>
              <tr>
                <th className="w-16">Rank</th>
                <th>Member</th>
                <th className="text-right">Points</th>
                <th className="text-right">CO₂e avoided</th>
                <th className="text-right">Days logged</th>
                <th className="text-right">Badges</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const gap = i > 0 && r.rank - rows[i - 1].rank > 1;
                return (
                  <React.Fragment key={r.userId}>
                    {gap && (
                      <tr>
                        <td colSpan={6} className="py-1 text-center text-muted">
                          ⋯
                        </td>
                      </tr>
                    )}
                    <tr className={r.currentUser ? 'bg-canopy-50' : ''}>
                      <td>
                        <span
                          className={`num inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold ${PODIUM[r.rank] ?? 'text-muted'}`}
                        >
                          {r.rank}
                        </span>
                      </td>
                      <td>
                        <span className="font-semibold text-ink">{r.username}</span>
                        {r.currentUser && <span className="ml-2 chip bg-canopy text-white">You</span>}
                        <span className="block text-[13px] text-muted">{r.levelName}</span>
                      </td>
                      <td className="num text-right font-semibold text-ink">{formatPoints(r.points)}</td>
                      <td className="num text-right text-leaf">{formatKg(r.carbonAvoidedKg)}</td>
                      <td className="num text-right">{r.activeDays}</td>
                      <td className="num text-right">{r.badgesCount}</td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

export default Leaderboard;
