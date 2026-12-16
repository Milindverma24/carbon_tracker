import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine } from 'recharts';
import { Plus, Flame, Target, NotebookPen } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LevelArt } from '../components/Media';
import { useRewards } from '../context/RewardsContext';
import { EmptyState, ErrorState, PageHeader, PageLoader, ProgressBar } from '../components/ui';
import { ACTIVITIES, CATEGORY_KEYS, activityLabel, categoryMeta } from '../lib/activities';
import { dayLabel, formatKg, formatNumber, formatPoints, formatTime, formatQuantity } from '../lib/format';

const DAILY_REFERENCE_KG = 15;

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[13px] shadow-pop">
      <p className="font-semibold text-ink">{p.fullLabel}</p>
      <p className="num text-muted">{formatKg(p.kg)} CO₂e</p>
    </div>
  );
}

function TodayPanel({ analytics }) {
  const today = analytics?.todayCo2 ?? 0;
  const pct = Math.min(100, (today / DAILY_REFERENCE_KG) * 100);
  const over = today > DAILY_REFERENCE_KG;

  const week = Object.entries(analytics?.weeklyTrend ?? {}).map(([date, kg], i, arr) => {
    const d = new Date(`${date}T00:00:00`);
    return {
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      fullLabel: dayLabel(d),
      kg,
      isToday: i === arr.length - 1,
    };
  });
  const weekTotal = analytics?.weeklyCo2 ?? 0;
  const weekAvg = weekTotal / 7;

  return (
    <section className="panel panel-pad flex flex-col lg:col-span-2">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Today so far</p>
          <p className="num mt-1 font-display text-5xl font-semibold leading-none text-ink">
            {formatNumber(today)}
            <span className="ml-1.5 text-xl font-medium text-muted">kg CO₂e</span>
          </p>
        </div>
        <div className="text-sm sm:text-right">
          <p className="num font-semibold text-ink">{formatKg(weekTotal)} this week</p>
          <p className="num text-muted">{formatKg(weekAvg)} a day on average</p>
        </div>
      </div>

      <div className="mt-5">
        <div className="relative h-3 overflow-hidden rounded-full bg-mist">
          <div
            className={`h-full rounded-full transition-[width] duration-700 ${over ? 'bg-cat-electricity' : 'bg-canopy-500'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-[13px] text-muted">
          {over
            ? `${formatKg(today - DAILY_REFERENCE_KG)} above a typical day (${DAILY_REFERENCE_KG} kg).`
            : `${formatKg(DAILY_REFERENCE_KG - today)} under a typical day (${DAILY_REFERENCE_KG} kg).`}
        </p>
      </div>

      <div className="mt-6 h-44 min-h-[11rem] flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={week} margin={{ top: 4, right: 0, bottom: 0, left: -18 }}>
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#6B7A73', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6B7A73', fontSize: 12 }} width={44} />
            <ReferenceLine y={DAILY_REFERENCE_KG} ifOverflow="extendDomain" stroke="#AFCBBD" strokeDasharray="4 4" />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F3F6F4' }} />
            <Bar dataKey="kg" radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={false}>
              {week.map((d) => (
                <Cell key={d.fullLabel} fill={d.isToday ? '#1F4D3D' : '#AFCBBD'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function RewardsPanel({ summary, rank }) {
  if (!summary) {
    return <section className="panel panel-pad" />;
  }
  const toNext = summary.nextLevelPoints ? summary.nextLevelPoints - summary.points : 0;
  return (
    <section className="panel panel-pad flex flex-col">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <LevelArt level={summary.levelIndex} size={52} />
          <div>
            <p className="text-sm text-muted">Level {summary.levelIndex}</p>
            <p className="font-display text-2xl font-semibold text-ink">{summary.levelName}</p>
          </div>
        </div>
        <span className="chip bg-turmeric-soft text-turmeric-deep">
          <span className="num">{formatPoints(summary.points)}</span> pts
        </span>
      </div>
      <div className="mt-4">
        <ProgressBar value={summary.levelProgress} tone="turmeric" label="Progress to next level" />
        <p className="mt-2 text-[13px] text-muted">
          {summary.nextLevelName ? `${formatPoints(toNext)} points to ${summary.nextLevelName}` : 'Top level reached'}
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
        <div>
          <dt className="text-muted">Streak</dt>
          <dd className="num mt-0.5 flex items-center gap-1 font-semibold text-ink">
            <Flame size={15} className={summary.currentStreak ? 'text-turmeric' : 'text-line'} />
            {summary.currentStreak} {summary.currentStreak === 1 ? 'day' : 'days'}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Rank this month</dt>
          <dd className="num mt-0.5 font-semibold text-ink">{rank ? `#${rank}` : '—'}</dd>
        </div>
      </dl>

      <div className="mt-5 space-y-3 border-t border-line pt-4">
        <p className="text-sm font-semibold text-ink">This week</p>
        {summary.weeklyChallenges?.map((c) => (
          <div key={c.key}>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className={c.completed ? 'text-leaf' : 'text-body'}>{c.title}</span>
              <span className="num text-muted">
                {c.current}/{c.target}
              </span>
            </div>
            <ProgressBar value={c.current} max={c.target} tone={c.completed ? 'leaf' : 'canopy'} size="sm" label={c.title} />
          </div>
        ))}
      </div>

      <Link to="/rewards" className="link mt-auto pt-5 text-sm">
        Badges and points
      </Link>
    </section>
  );
}

function CategorySplit({ breakdown }) {
  const rows = CATEGORY_KEYS.map((key) => ({ key, ...categoryMeta(key), kg: breakdown?.[key] ?? 0 }));
  const total = rows.reduce((s, r) => s + r.kg, 0);

  return (
    <section className="panel panel-pad">
      <h2 className="text-lg font-semibold">Where it comes from</h2>
      <p className="text-sm text-muted">Last 30 days</p>
      {total === 0 ? (
        <EmptyState compact title="Nothing logged yet" />
      ) : (
        <>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-mist" aria-hidden="true">
            {rows
              .filter((r) => r.kg > 0)
              .map((r) => (
                <div key={r.key} style={{ width: `${(r.kg / total) * 100}%`, background: r.color }} />
              ))}
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: r.color }} />
                  {r.label}
                </span>
                <span className="num text-muted">
                  <span className="font-semibold text-ink">{formatKg(r.kg)}</span>
                  <span className="ml-2 inline-block w-10 text-right">{total ? Math.round((r.kg / total) * 100) : 0}%</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function GoalPanel({ goal, progress }) {
  return (
    <section className="panel panel-pad flex flex-col">
      <h2 className="text-lg font-semibold">Current goal</h2>
      {!goal ? (
        <EmptyState compact icon={Target} title="No active goal" action={<Link to="/goals" className="btn-secondary btn-sm">Set a goal</Link>}>
          A target and a time frame make it easier to see whether things are improving.
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted">
            Save {formatKg(goal.targetReduction)} in {goal.periodDays} days
          </p>
          <p className="num mt-5 font-display text-3xl font-semibold text-ink">
            {formatKg(progress?.carbonSaved ?? 0)}
            <span className="ml-1.5 text-base font-medium text-muted">saved</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={progress?.percentComplete ?? 0} tone="leaf" label="Goal progress" />
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {Math.round(progress?.percentComplete ?? 0)}% done, {progress?.daysRemaining ?? goal.periodDays} days left
          </p>
          <Link to="/goals" className="link mt-auto pt-5 text-sm">
            Goal details
          </Link>
        </>
      )}
    </section>
  );
}

function TipsPanel({ recommendations }) {
  const tips = recommendations?.recommendationTips ?? [];
  const top = recommendations?.highestCategory;
  return (
    <section className="panel panel-pad">
      <h2 className="text-lg font-semibold">Ideas for you</h2>
      {top && top !== 'NONE' && (
        <p className="text-sm text-muted">Based on your {categoryMeta(top).label.toLowerCase()} entries</p>
      )}
      <ul className="mt-4 space-y-3 text-sm">
        {tips.slice(0, 3).map((tip) => (
          <li key={tip} className="border-l-2 border-canopy-100 pl-3 leading-relaxed">
            {tip}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentEntries({ logs }) {
  return (
    <section className="panel">
      <div className="flex items-center justify-between px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold">Recent entries</h2>
        <Link to="/log-activity" className="link text-sm">
          All entries
        </Link>
      </div>
      {logs.length === 0 ? (
        <EmptyState icon={NotebookPen} title="Your log is empty" action={<Link to="/log-activity" className="btn-primary">Log your first activity</Link>}>
          Start with something from today, like your commute or lunch.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line/70">
          {logs.slice(0, 6).map((log) => {
            const meta = categoryMeta(log.category);
            return (
              <li key={log.id} className="flex items-center gap-3.5 px-5 py-3 sm:px-6">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: meta.color }} title={meta.label} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{activityLabel(log.activityType)}</span>
                  <span className="num text-[13px] text-muted">
                    {formatQuantity(log.quantity, ACTIVITIES[log.activityType]?.unit ?? log.unit)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="num block text-sm font-semibold text-ink">{formatKg(log.co2e)}</span>
                  <span className="text-[13px] text-muted">
                    {dayLabel(log.logDate)}, {formatTime(log.logDate)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const Dashboard = () => {
  const { user } = useAuth();
  const { summary } = useRewards();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    const [analytics, recs, goals, logs, board] = await Promise.allSettled([
      api.get('/api/analytics'),
      api.get('/api/recommendations'),
      api.get('/api/goals'),
      api.get('/api/activities'),
      api.get('/api/leaderboard', { params: { period: 'month' } }),
    ]);
    if (analytics.status === 'rejected') {
      setError(true);
      return;
    }
    const value = (r) => (r.status === 'fulfilled' ? r.value.data?.data : null);
    const activeGoal = (value(goals) ?? []).find((g) => g.status === 'ACTIVE') ?? null;
    let goalProgress = null;
    if (activeGoal) {
      try {
        goalProgress = (await api.get(`/api/goals/${activeGoal.id}/progress`)).data?.data;
      } catch {
        goalProgress = null;
      }
    }
    setData({
      analytics: value(analytics),
      recommendations: value(recs),
      goal: activeGoal,
      goalProgress,
      logs: value(logs) ?? [],
      rank: (value(board) ?? []).find((r) => r.currentUser)?.rank ?? null,
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState message="We couldn't load your overview." onRetry={load} />;
  if (!data) return <PageLoader />;

  return (
    <>
      <PageHeader
        title="Overview"
        description={`${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}. Signed in as ${user?.username}.`}
        actions={
          <Link to="/log-activity" className="btn-primary">
            <Plus size={17} /> Log activity
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <TodayPanel analytics={data.analytics} />
        <RewardsPanel summary={summary} rank={data.rank} />
        <CategorySplit breakdown={data.analytics?.categoryBreakdown} />
        <GoalPanel goal={data.goal} progress={data.goalProgress} />
        <TipsPanel recommendations={data.recommendations} />
        <div className="lg:col-span-3">
          <RecentEntries logs={data.logs} />
        </div>
      </div>
    </>
  );
};

export default Dashboard;
