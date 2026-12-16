import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Check, CircleHelp } from 'lucide-react';
import api from '../services/api';
import { useRewards } from '../context/RewardsContext';
import BadgeMedal, { TIERS } from '../components/BadgeMedal';
import { ErrorState, PageHeader, PageLoader, ProgressBar } from '../components/ui';
import { formatDate, formatKg, formatNumber, formatPoints } from '../lib/format';
import { LEVELS } from '../lib/rewards';
import { Art } from '../components/Media';

const PROGRESS_UNITS = {
  STREAK_DAYS: ['day in a row', 'days in a row'],
  CARBON_SAVED: ['kg avoided', 'kg avoided'],
  GOAL_COMPLETED: ['goal', 'goals'],
  ACTIVITIES_LOGGED: ['entry', 'entries'],
  GREEN_TRIPS: ['trip', 'trips'],
  PLANT_BASED_MEALS: ['meal', 'meals'],
};

function progressText(badge) {
  const [one, many] = PROGRESS_UNITS[badge.triggerType] ?? ['', ''];
  const value = badge.triggerType === 'CARBON_SAVED' ? formatNumber(badge.progress ?? 0) : Math.floor(badge.progress ?? 0);
  const target = formatNumber(badge.threshold, 0);
  return `${value} of ${target} ${badge.threshold === 1 ? one : many}`;
}

function LevelLadder({ summary }) {
  return (
    <ol className="relative mt-6 grid grid-cols-7 gap-1">
      {LEVELS.map((level) => {
        const reached = summary.points >= level.min;
        const current = level.index === summary.levelIndex;
        return (
          <li key={level.index} className="flex flex-col items-center text-center">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${current
                ? 'border-turmeric bg-turmeric text-white'
                : reached
                  ? 'border-canopy-500 bg-canopy-500 text-white'
                  : 'border-line bg-white text-muted'
                }`}
              aria-current={current ? 'step' : undefined}
            >
              {reached && !current ? <Check size={14} strokeWidth={3} /> : level.index}
            </span>
            <span className={`mt-2 hidden text-xs leading-tight sm:block ${current ? 'font-semibold text-ink' : 'text-muted'}`}>{level.name}</span>
            <span className="num mt-0.5 hidden text-[11px] text-muted sm:block">{formatPoints(level.min)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function HowPointsWork() {
  return (
    <details className="group mt-4 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-canopy-600 hover:text-canopy">
        <CircleHelp size={15} /> How points work
      </summary>
      <ul className="mt-3 space-y-1.5 text-body">
        <li>10 points for every day you log at least one activity.</li>
        <li>
          5 points for every kg of CO₂e you avoid by choosing a lower-carbon option: bus, train or an electric car instead of a petrol car,
          a vegetarian or vegan meal instead of meat, or solar instead of grid power.
        </li>
        <li>100 points for each reduction goal you complete.</li>
        <li>Each badge adds its own bonus, from 20 to 250 points.</li>
      </ul>
      <p className="mt-2 text-muted">Logging less doesn't earn points on its own, so the score reflects real choices rather than gaps in your log.</p>
    </details>
  );
}

function Breakdown({ breakdown }) {
  const rows = [
    ['consistency', 'Days logged'],
    ['lowCarbonChoices', 'Lower-carbon choices'],
    ['goals', 'Goals completed'],
    ['badges', 'Badge bonuses'],
  ];
  return (
    <dl className="divide-y divide-line text-sm">
      {rows.map(([key, label]) => (
        <div key={key} className="flex justify-between py-2">
          <dt className="text-body">{label}</dt>
          <dd className="num font-semibold text-ink">{formatPoints(breakdown?.[key] ?? 0)}</dd>
        </div>
      ))}
    </dl>
  );
}

function BadgeCard({ badge }) {
  const tier = TIERS[badge.tier] ?? TIERS.BRONZE;
  return (
    <li className={`panel flex gap-4 p-4 ${badge.awarded ? '' : 'bg-white/60'}`}>
      <BadgeMedal badge={badge} size={56} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-sans text-[15px] font-semibold text-ink">{badge.name}</h3>
          <span className="num shrink-0 text-[13px] font-semibold text-turmeric-deep">+{badge.points}</span>
        </div>
        <p className="mt-0.5 text-[13px] text-muted">{badge.description}</p>
        {badge.awarded ? (
          <p className="mt-2 text-[13px]" style={{ color: tier.fg }}>
            {tier.label}, earned {formatDate(badge.awardedAt)}
          </p>
        ) : (
          <div className="mt-2.5">
            <ProgressBar value={badge.progress ?? 0} max={badge.threshold} tone="turmeric" size="sm" label={`${badge.name} progress`} />
            <p className="num mt-1.5 text-[13px] text-muted">{progressText(badge)}</p>
          </div>
        )}
      </div>
    </li>
  );
}

const Rewards = () => {
  const { summary, refresh } = useRewards();
  const [badges, setBadges] = useState(null);
  const [error, setError] = useState(false);

  const load = async () => {
    setError(false);
    try {
      const [res] = await Promise.all([api.get('/api/badges'), refresh()]);
      setBadges(res.data?.data ?? []);
    } catch {
      setError(true);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) return <ErrorState message="We couldn't load your rewards." onRetry={load} />;
  if (!summary || !badges) return <PageLoader />;

  const earned = badges.filter((b) => b.awarded);
  const locked = badges
    .filter((b) => !b.awarded)
    .sort((a, b) => (b.progress ?? 0) / b.threshold - (a.progress ?? 0) / a.threshold);
  const toNext = summary.nextLevelPoints ? summary.nextLevelPoints - summary.points : 0;

  return (
    <>
      <PageHeader backTo="/dashboard" title="Rewards" description="Earn points for logging consistently and for choosing lower-carbon options." />

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="panel panel-pad lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <Art src={`/media/levels/level-${summary.levelIndex}.png`} alt="" size={76} />
              <div>
                <p className="text-sm text-muted">Level {summary.levelIndex} of {LEVELS.length}</p>
                <p className="font-display text-3xl font-semibold text-ink">{summary.levelName}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="num font-display text-3xl font-semibold text-turmeric-deep">{formatPoints(summary.points)}</p>
              <p className="text-sm text-muted">eco points</p>
            </div>
          </div>
          <div className="mt-5">
            <ProgressBar value={summary.levelProgress} tone="turmeric" label="Progress to next level" />
            <p className="mt-2 text-[13px] text-muted">
              {summary.nextLevelName ? `${formatPoints(toNext)} more points to reach ${summary.nextLevelName}.` : "You've reached the top level."}
            </p>
          </div>
          <LevelLadder summary={summary} />
        </section>

        <section className="panel panel-pad">
          <h2 className="text-lg font-semibold">Where your points come from</h2>
          <div className="mt-2">
            <Breakdown breakdown={summary.pointsBreakdown} />
          </div>
          <HowPointsWork />
        </section>
      </div>

      <section className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="panel panel-pad lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Weekly challenges</h2>
            <span className="text-[13px] text-muted">Reset every Monday</span>
          </div>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {summary.weeklyChallenges.map((c) => (
              <li key={c.key} className={`rounded-lg border p-4 ${c.completed ? 'border-leaf/30 bg-leaf-soft' : 'border-line'}`}>
                <p className="flex items-center justify-between font-semibold text-ink">
                  {c.title}
                  {c.completed && <Check size={16} className="text-leaf" strokeWidth={3} />}
                </p>
                <p className="mt-0.5 text-[13px] text-muted">{c.description}</p>
                <div className="mt-3">
                  <ProgressBar value={c.current} max={c.target} tone={c.completed ? 'leaf' : 'canopy'} size="sm" label={c.title} />
                </div>
                <p className="num mt-1.5 text-[13px] text-muted">
                  {c.current} of {c.target}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel panel-pad">
          <h2 className="text-lg font-semibold">Your record</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <div>
              <dt className="text-muted">Current streak</dt>
              <dd className="num mt-0.5 flex items-center gap-1 text-xl font-semibold text-ink">
                <Flame size={18} className={summary.currentStreak ? 'text-turmeric' : 'text-line'} />
                {summary.currentStreak}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Longest streak</dt>
              <dd className="num mt-0.5 text-xl font-semibold text-ink">{summary.longestStreak}</dd>
            </div>
            <div>
              <dt className="text-muted">CO₂e avoided</dt>
              <dd className="num mt-0.5 text-xl font-semibold text-leaf">{formatKg(summary.carbonAvoidedKg)}</dd>
            </div>
            <div>
              <dt className="text-muted">Days logged</dt>
              <dd className="num mt-0.5 text-xl font-semibold text-ink">{summary.activeDays}</dd>
            </div>
            <div>
              <dt className="text-muted">Green trips</dt>
              <dd className="num mt-0.5 text-xl font-semibold text-ink">{summary.greenTrips}</dd>
            </div>
            <div>
              <dt className="text-muted">Plant-based meals</dt>
              <dd className="num mt-0.5 text-xl font-semibold text-ink">{summary.plantBasedMeals}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Badges</h2>
          <span className="num text-sm text-muted">
            {earned.length} of {badges.length} earned
          </span>
        </div>

        {earned.length === 0 && (
          <p className="mb-4 rounded-lg border border-dashed border-line px-4 py-3 text-sm text-muted">
            No badges yet. <Link to="/log-activity" className="link">Log an activity</Link> to earn your first one.
          </p>
        )}

        {locked.length > 0 && (
          <>
            <h3 className="mb-3 font-sans text-sm font-semibold text-muted">In progress</h3>
            <ul className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {locked.map((b) => (
                <BadgeCard key={b.id} badge={b} />
              ))}
            </ul>
          </>
        )}

        {earned.length > 0 && (
          <>
            <h3 className="mb-3 font-sans text-sm font-semibold text-muted">Earned</h3>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {earned.map((b) => (
                <BadgeCard key={b.id} badge={b} />
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
};

export default Rewards;
