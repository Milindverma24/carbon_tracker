import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../components/ui';
import { CATEGORY_KEYS, activityLabel, categoryMeta } from '../lib/activities';
import { formatKg, formatNumber } from '../lib/format';

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[13px] shadow-pop">
      <p className="font-semibold text-ink">{p.label}</p>
      <p className="num text-muted">{formatKg(p.kg)} CO₂e</p>
    </div>
  );
}

const Analytics = () => {
  const [analytics, setAnalytics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [a, l] = await Promise.all([api.get('/api/analytics'), api.get('/api/activities')]);
      setAnalytics(a.data?.data ?? {});
      setLogs(l.data?.data ?? []);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const trend = useMemo(
    () =>
      Object.entries(analytics?.monthlyTrend ?? {}).map(([date, kg]) => {
        const d = new Date(`${date}T00:00:00`);
        return { tick: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), kg };
      }),
    [analytics],
  );

  const categories = useMemo(() => {
    const rows = CATEGORY_KEYS.map((key) => ({ key, ...categoryMeta(key), kg: analytics?.categoryBreakdown?.[key] ?? 0 }));
    return [...rows].sort((a, b) => b.kg - a.kg);
  }, [analytics]);

  const topActivities = useMemo(() => {
    const since = Date.now() - 30 * 86400000;
    const totals = {};
    logs
      .filter((l) => new Date(l.logDate).getTime() >= since)
      .forEach((l) => {
        totals[l.activityType] = (totals[l.activityType] ?? 0) + l.co2e;
      });
    return Object.entries(totals)
      .map(([type, kg]) => ({ type, kg }))
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 5);
  }, [logs]);

  if (error) return <ErrorState message="We couldn't load your analytics." onRetry={load} />;
  if (!analytics) return <PageLoader />;

  const monthTotal = analytics.monthlyCo2 ?? 0;
  const activeDays = trend.filter((d) => d.kg > 0).length;
  const avgPerActiveDay = activeDays ? monthTotal / activeDays : 0;
  const maxCategory = categories[0]?.kg || 1;
  const top = categories[0];

  return (
    <>
      <PageHeader backTo="/dashboard" title="Analytics" description="Your footprint over the last 30 days, and where it comes from." />

      <dl className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-4">
        {[
          ['Today', formatKg(analytics.todayCo2)],
          ['Last 7 days', formatKg(analytics.weeklyCo2)],
          ['Last 30 days', formatKg(monthTotal)],
          ['Per day logged', formatKg(avgPerActiveDay)],
        ].map(([label, value]) => (
          <div key={label} className="bg-white px-5 py-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="num mt-1 font-display text-2xl font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      {monthTotal === 0 ? (
        <div className="panel">
          <EmptyState icon={BarChart3} title="No entries in the last 30 days" action={<Link to="/log-activity" className="btn-primary">Log an activity</Link>}>
            Charts appear here once you've logged a few activities.
          </EmptyState>
        </div>
      ) : (
        <>
          <section className="panel panel-pad">
            <h2 className="text-lg font-semibold">Daily footprint</h2>
            <p className="text-sm text-muted">Dashed line: a typical day (15 kg CO₂e)</p>
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 6, right: 8, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2C6350" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#2C6350" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#EEF1EF" />
                  <XAxis dataKey="tick" tickLine={false} axisLine={false} interval={4} tick={{ fill: '#6B7A73', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6B7A73', fontSize: 12 }} width={44} />
                  <ReferenceLine y={15} ifOverflow="extendDomain" stroke="#AFCBBD" strokeDasharray="4 4" />
                  <Tooltip content={<TrendTooltip />} />
                  <Area type="monotone" dataKey="kg" stroke="#1F4D3D" strokeWidth={2} fill="url(#trendFill)" activeDot={{ r: 4 }} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="panel panel-pad">
              <h2 className="text-lg font-semibold">By category</h2>
              <ul className="mt-5 space-y-4">
                {categories.map((c) => (
                  <li key={c.key}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="font-medium text-ink">{c.label}</span>
                      <span className="num text-muted">
                        {formatKg(c.kg)} <span className="ml-1">({monthTotal ? Math.round((c.kg / monthTotal) * 100) : 0}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-mist">
                      <div className="h-full rounded-full" style={{ width: `${(c.kg / maxCategory) * 100}%`, background: c.color }} />
                    </div>
                  </li>
                ))}
              </ul>
              {top?.kg > 0 && (
                <p className="mt-6 border-t border-line pt-4 text-sm text-body">
                  {top.label} is your largest source at {Math.round((top.kg / monthTotal) * 100)}%. Cutting it by a tenth would save about{' '}
                  <span className="num font-semibold text-ink">{formatKg(top.kg * 0.1)}</span> a month.
                </p>
              )}
            </section>

            <section className="panel panel-pad">
              <h2 className="text-lg font-semibold">Biggest sources</h2>
              <p className="text-sm text-muted">Activities with the most CO₂e in the last 30 days</p>
              <ol className="mt-4 divide-y divide-line/70">
                {topActivities.map((a, i) => (
                  <li key={a.type} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="num w-5 text-muted">{i + 1}</span>
                    <span className="flex-1 font-medium text-ink">{activityLabel(a.type)}</span>
                    <span className="num font-semibold text-ink">{formatKg(a.kg)}</span>
                    <span className="num w-12 text-right text-muted">{formatNumber((a.kg / monthTotal) * 100, 0)}%</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </>
      )}
    </>
  );
};

export default Analytics;
