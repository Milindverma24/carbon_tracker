import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Wordmark } from '../components/Layout';
import DemoButton from '../components/DemoButton';
import { Art, Backdrop, Photo, levelArtSrc, responsive, useMedia } from '../components/Media';
import useFactors from '../lib/useFactors';
import { LEVELS, POINTS } from '../lib/rewards';
import { formatNumber } from '../lib/format';

const WEEKS_PER_YEAR = 48;

const MODES = [
  { type: 'CAR_PETROL', label: 'Petrol car' },
  { type: 'CAR_DIESEL', label: 'Diesel car' },
  { type: 'CAR_ELECTRIC', label: 'Electric car' },
  { type: 'BUS', label: 'Bus' },
  { type: 'TRAIN', label: 'Metro or train' },
  { type: 'WALK', label: 'Cycle or walk' },
];

const LEDGER = [
  {
    label: 'Transport',
    color: '#3A6EA5',
    rows: [
      ['CAR_PETROL', 'Petrol car', 'km'],
      ['BUS', 'Bus', 'km'],
      ['TRAIN', 'Metro or train', 'km'],
    ],
  },
  {
    label: 'Electricity',
    color: '#C8732B',
    rows: [
      ['ELECTRICITY_GRID', 'Grid power', 'kWh'],
      ['ELECTRICITY_SOLAR', 'Rooftop solar', 'kWh'],
    ],
  },
  {
    label: 'Food',
    color: '#3F8F5A',
    rows: [
      ['MEAL_MEAT', 'Meal with meat', 'meal'],
      ['MEAL_VEGETARIAN', 'Vegetarian meal', 'meal'],
      ['MEAL_VEGAN', 'Vegan meal', 'meal'],
    ],
  },
  {
    label: 'Shopping',
    color: '#8A5A9E',
    rows: [
      ['SHOPPING_CLOTHING', 'Item of clothing', 'item'],
      ['SHOPPING_ELECTRONICS', 'Electronics', 'item'],
    ],
  },
];

function InlineSelect({ id, value, onChange, children, label }) {
  return (
    <span className="relative inline-block">
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer appearance-none border-b-2 border-canopy bg-transparent py-0 pl-1 pr-6 font-semibold text-canopy focus:outline-none focus-visible:bg-canopy-50"
      >
        {children}
      </select>
      <ChevronDown size={18} className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 text-canopy" aria-hidden="true" />
    </span>
  );
}

function CommuteCalculator() {
  const factors = useFactors();
  const [kmInput, setKmInput] = useState('12');
  const [days, setDays] = useState('5');
  const [current, setCurrent] = useState('CAR_PETROL');

  const km = Math.min(500, Math.max(0, Number(kmInput) || 0));
  const yearlyKm = km * 2 * Number(days) * WEEKS_PER_YEAR;
  const rows = useMemo(
    () => MODES.map((m) => ({ ...m, kg: yearlyKm * (m.type === 'WALK' ? 0 : factors[m.type] ?? 0) })),
    [yearlyKm, factors],
  );
  const max = Math.max(...rows.map((r) => r.kg), 1);
  const currentRow = rows.find((r) => r.type === current);
  const best = rows.filter((r) => r.type !== 'WALK' && r.kg < currentRow.kg).sort((a, b) => a.kg - b.kg)[0];
  const petrolFactor = factors.CAR_PETROL ?? 0;
  const bestPoints = best ? Math.round(yearlyKm * Math.max(0, petrolFactor - factors[best.type]) * POINTS.perKgAvoided) : 0;

  return (
    <div>
      <p className="text-[22px] leading-[2.1] text-ink sm:text-[26px]">
        I travel{' '}
        <label htmlFor="calc-km" className="sr-only">
          Kilometres each way
        </label>
        <input
          id="calc-km"
          type="number"
          inputMode="numeric"
          min="1"
          max="500"
          value={kmInput}
          onChange={(e) => setKmInput(e.target.value.slice(0, 3))}
          className="num w-[3.2ch] border-b-2 border-canopy bg-transparent px-1 text-center font-semibold text-canopy [appearance:textfield] focus:outline-none focus-visible:bg-canopy-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />{' '}
        km each way,{' '}
        <InlineSelect id="calc-days" label="Days a week" value={days} onChange={setDays}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <option key={d} value={d}>
              {d} {d === 1 ? 'day' : 'days'}
            </option>
          ))}
        </InlineSelect>{' '}
        a week, by{' '}
        <InlineSelect id="calc-mode" label="How you travel" value={current} onChange={setCurrent}>
          {MODES.map((m) => (
            <option key={m.type} value={m.type}>
              {m.type === 'WALK' ? 'cycle or on foot' : m.label.toLowerCase()}
            </option>
          ))}
        </InlineSelect>
        .
      </p>

      <p className="mt-8 flex items-baseline gap-3" aria-live="polite">
        <span className="num condensed font-display text-[64px] font-semibold leading-none text-ink sm:text-[80px]">
          {formatNumber(currentRow.kg, 0)}
        </span>
        <span className="text-lg text-muted">kg CO₂e a year</span>
      </p>

      <table className="mt-8 w-full text-[15px]">
        <caption className="sr-only">The same trip by other modes, kg CO₂e a year</caption>
        <tbody>
          {rows.map((r) => {
            const selected = r.type === current;
            const diff = currentRow.kg - r.kg;
            return (
              <tr key={r.type} className="border-t border-line">
                <th scope="row" className={`w-36 py-2.5 pr-4 text-left font-normal ${selected ? 'font-semibold text-ink' : 'text-body'}`}>
                  {r.label}
                </th>
                <td className="py-2.5" aria-hidden="true">
                  <span className="block h-1.5 rounded-full bg-mist">
                    <span
                      className={`block h-full rounded-full transition-[width] duration-300 ${selected ? 'bg-canopy' : 'bg-canopy-200'}`}
                      style={{ width: `${r.kg ? Math.max(1.5, (r.kg / max) * 100) : 0}%` }}
                    />
                  </span>
                </td>
                <td className="num w-16 py-2.5 pl-4 text-right font-semibold text-ink">{formatNumber(r.kg, 0)}</td>
                <td className="num hidden w-24 py-2.5 pl-3 text-right text-[13px] text-leaf sm:table-cell">
                  {!selected && diff > 0.5 ? `${formatNumber(diff, 0)} less` : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p className="mt-6 max-w-xl text-body">
        {km === 0 ? (
          'Enter a distance to see the comparison.'
        ) : best ? (
          <>
            By {best.label.toLowerCase()}, the same trips come to {formatNumber(best.kg, 0)} kg, which is{' '}
            <strong className="num font-semibold text-ink">{formatNumber(currentRow.kg - best.kg, 0)} kg</strong> less.
            {bestPoints > 0 && (
              <>
                {' '}Logged in CarbonMitra, that earns about{' '}
                <strong className="num font-semibold text-turmeric-deep">{formatNumber(bestPoints, 0)} points</strong> a year.
              </>
            )}
          </>
        ) : (
          'That is already the lowest-carbon way to make this trip. Every day you log it still counts towards your streak.'
        )}
      </p>
    </div>
  );
}

/* The hero background: the user's own photos, crossfading slowly. */
const HERO_PHOTOS = [
  { image: '/media/commute.jpg', position: 'center 40%' },
  { image: '/media/team.jpg', position: 'center' },
  { image: '/media/auth.jpg', position: 'center 30%' },
  { image: '/media/hero.jpg', position: 'center 60%' },
];
const PHOTO_MS = 6000;

function PhotoHero({ header, children }) {
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)');
  const [active, setActive] = useState(0);
  // Only the first photo loads with the page. Each later one starts downloading one slide before it's
  // shown, and the rotation waits until the first photo is on screen.
  const [firstLoaded, setFirstLoaded] = useState(false);
  const [upTo, setUpTo] = useState(0);

  useEffect(() => {
    if (reduceMotion || !firstLoaded) return undefined;
    const id = setInterval(() => setActive((i) => (i + 1) % HERO_PHOTOS.length), PHOTO_MS);
    return () => clearInterval(id);
  }, [reduceMotion, firstLoaded]);

  useEffect(() => {
    if (reduceMotion || !firstLoaded) return;
    setUpTo((u) => Math.max(u, Math.min(active + 1, HERO_PHOTOS.length - 1)));
  }, [active, firstLoaded, reduceMotion]);

  return (
    <div className="relative isolate flex h-[100svh] min-h-[620px] flex-col overflow-hidden bg-canopy-900 text-white">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {HERO_PHOTOS.map((d, i) =>
          i > upTo ? null : (
            <img
              key={d.image}
              {...responsive(d.image)}
              sizes="100vw"
              alt=""
              fetchpriority={i === 0 ? 'high' : 'low'}
              decoding="async"
              onLoad={i === 0 ? () => setFirstLoaded(true) : undefined}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ease-out ${i === active && (i > 0 || firstLoaded) ? 'opacity-100' : 'opacity-0'} ${reduceMotion ? '' : 'animate-drift'}`}
              style={{ objectPosition: d.position, animationDelay: `${-i * 5}s` }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                if (i === 0) setFirstLoaded(true);
              }}
            />
          ),
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 via-50% to-black/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/10 via-60% to-transparent" />
      </div>

      {header}
      <section className="mx-auto mt-auto w-full max-w-6xl px-5 pb-14 sm:px-8 sm:pb-20">{children}</section>
    </div>
  );
}

const LandingPage = () => {
  const { user } = useAuth();
  const factors = useFactors();
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-white text-body">
      <PhotoHero
        header={
          <header>
            <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
              <Link to="/" aria-label="CarbonMitra home">
                <Wordmark light />
              </Link>
              <nav className="flex items-center gap-1 text-[15px] sm:gap-2">
                <a href="#calculator" className="hidden rounded-md px-3 py-2 text-white/80 hover:text-white md:block">
                  Commute calculator
                </a>
                <a href="#rewards" className="hidden rounded-md px-3 py-2 text-white/80 hover:text-white md:block">
                  Rewards
                </a>
                <a href="#organizations" className="hidden rounded-md px-3 py-2 text-white/80 hover:text-white md:block">
                  For organizations
                </a>
                {user ? (
                  <Link to="/dashboard" className="ml-2 rounded-md bg-white px-4 py-2 font-semibold text-ink hover:bg-white/90">
                    Open dashboard
                  </Link>
                ) : (
                  <Link to="/login" className="ml-2 rounded-md border border-white/40 px-4 py-2 font-semibold text-white hover:bg-white/10">
                    Sign in
                  </Link>
                )}
              </nav>
            </div>
          </header>
        }
      >
        <h1 className="condensed max-w-[12ch] text-[56px] font-semibold leading-[0.95] text-white sm:text-[84px] lg:text-[112px]">
          Your day, measured in carbon.
        </h1>
        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-md text-lg leading-relaxed text-white/85">
            The metro, the office, the AC at night. Log what you do and CarbonMitra turns it into kilograms of CO₂e, then rewards every kilogram you avoid.
          </p>
          {user ? (
            <Link to="/dashboard" className="w-fit shrink-0 rounded-md bg-white px-5 py-3 font-semibold text-ink hover:bg-white/90">
              Open dashboard
            </Link>
          ) : (
            <div className="shrink-0">
              <div className="flex flex-wrap gap-3">
                <Link to="/register" className="rounded-md bg-white px-5 py-3 font-semibold text-ink hover:bg-white/90">
                  Create a free account
                </Link>
                <DemoButton
                  className="inline-flex items-center gap-2 rounded-md border border-white/50 px-5 py-3 font-semibold text-white hover:bg-white/10 disabled:opacity-80"
                  hintClassName="max-w-xs text-white/75"
                />
              </div>
            </div>
          )}
        </div>
      </PhotoHero>

      {/* Calculator */}
      <section id="calculator" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-20 sm:px-8 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 className="text-[34px] font-semibold leading-tight sm:text-[40px]">What does your commute cost in a year?</h2>
            <p className="mt-3 max-w-sm text-body">Round trips, about {WEEKS_PER_YEAR} working weeks. Change the words in green.</p>
            <Photo src="/media/commute.jpg" alt="Commuters stepping onto a metro train at a city station" ratio="4 / 5" className="mt-10 hidden lg:block" />
          </div>
          <CommuteCalculator />
        </div>
      </section>

      {/* Factors */}
      <section id="how-it-works" className="scroll-mt-4 bg-mist">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="max-w-2xl">
            <h2 className="text-[34px] font-semibold leading-tight sm:text-[40px]">Pick what you did and how much. We do the arithmetic.</h2>
            <p className="mt-3 text-body">
              Each entry is multiplied by an emission factor and added to your day. These are the factors the app uses right now, in kg CO₂e.
            </p>
          </div>
          <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {LEDGER.map(({ label, color, rows }) => (
              <div key={label}>
                <h3 className="flex items-center gap-2 pb-2 text-lg font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
                  {label}
                </h3>
                <dl className="border-t border-ink/15">
                  {rows.map(([type, name, unit]) => (
                    <div key={type} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-sm">
                      <dt>{name}</dt>
                      <dd className="num whitespace-nowrap text-muted">
                        <span className="font-semibold text-ink">{factors[type]}</span> per {unit}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rewards */}
      <section id="rewards" className="scroll-mt-4">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-[320px] bg-canopy-50 lg:min-h-[560px]">
            <img
              {...responsive('/media/sapling.jpg')}
              sizes="(min-width: 1024px) 50vw, 100vw"
              alt="Hands pressing soil around a newly planted sapling"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div className="px-5 py-16 sm:px-8 lg:px-16 lg:py-20">
            <h2 className="max-w-md text-[34px] font-semibold leading-tight sm:text-[40px]">Points for what you cut, not only for what you log.</h2>
            <p className="mt-4 max-w-md text-body">
              Take the metro instead of driving, eat vegetarian instead of meat, or run on solar, and the difference counts as CO₂ avoided. That is where most points come from.
            </p>
            <dl className="mt-10 max-w-md divide-y divide-line border-y border-line">
              {[
                [POINTS.perKgAvoided, 'for each kilogram you avoid, compared with a petrol car, a meat meal or grid power.'],
                [POINTS.perActiveDay, 'for each day you log something. Streaks unlock badges at 3, 7 and 30 days.'],
                [POINTS.perGoal, 'when you meet a reduction goal you set for a week or a month.'],
              ].map(([n, text]) => (
                <div key={n} className="grid grid-cols-[6.5rem_1fr] gap-4 py-4">
                  <dt className="num condensed font-display text-[32px] font-semibold leading-none text-turmeric-deep">
                    {n}
                    <span className="ml-1 font-sans text-sm font-medium text-muted" style={{ fontStretch: '100%' }}>
                      pts
                    </span>
                  </dt>
                  <dd className="text-[15px]">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <h3 className="text-2xl font-semibold">Seven levels, from a seed to an old-growth forest</h3>
          <ol className="-mx-5 mt-8 flex snap-x gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-7 sm:overflow-visible sm:px-0">
            {LEVELS.map((l, i) => (
              <li key={l.name} className="w-32 shrink-0 snap-start sm:w-auto">
                <div className="-mb-3 flex h-32 items-end justify-center overflow-hidden">
                  <Art src={levelArtSrc(i + 1)} size={176} className="-mb-6" />
                </div>
                <p className="mt-2 border-t border-line pt-3 text-[15px] font-semibold leading-tight text-ink">{l.name}</p>
                <p className="num text-[13px] text-muted">{l.min === 0 ? 'Start here' : `${formatNumber(l.min, 0)} points`}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Organizations */}
      <section id="organizations" className="scroll-mt-4 border-t border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:py-28">
          <div>
            <h2 className="text-[34px] font-semibold leading-tight sm:text-[40px]">For offices, colleges and housing societies</h2>
            <p className="mt-4 max-w-md text-body">
              Set up an organization when you sign up and the whole group gets one shared footprint, plus a leaderboard people actually check.
            </p>
            <ol className="mt-8 max-w-md space-y-4 border-l border-line pl-5">
              {[
                ['Create the organization.', 'Choose "Organization admin" when you register and give it a name.'],
                ['Share the join ID.', 'Members enter it on the sign-up form. No invites to manage.'],
                ['Track it together.', 'See the combined 30-day footprint and who has joined.'],
              ].map(([title, text]) => (
                <li key={title}>
                  <span className="font-semibold text-ink">{title}</span> {text}
                </li>
              ))}
            </ol>
          </div>
          <Photo src="/media/team.jpg" alt="Colleagues talking around a table in a bright office" ratio="4 / 3" />
        </div>
      </section>

      {/* Closing */}
      <section className="relative isolate overflow-hidden bg-canopy-900 text-white">
        <Backdrop image="/media/canopy.jpg" scrim="bg-black/45" />
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 lg:py-32">
          <h2 className="condensed max-w-[14ch] text-[44px] font-semibold leading-[1] text-white sm:text-[64px]">Start with how you got here today.</h2>
          <p className="mt-4 max-w-md text-lg text-white/85">One entry takes under a minute. Your first streak starts tomorrow.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? '/log-activity' : '/register'} className="rounded-md bg-white px-5 py-3 font-semibold text-ink hover:bg-white/90">
              {user ? 'Log an activity' : 'Create a free account'}
            </Link>
            {!user && (
              <DemoButton
                label="Look around the demo first"
                className="inline-flex items-center gap-2 rounded-md border border-white/50 px-5 py-3 font-semibold text-white hover:bg-white/10 disabled:opacity-80"
                hintClassName="w-full text-white/75"
              />
            )}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Wordmark />
        <p>&copy; {year} CarbonMitra. Emission factors are estimates for awareness, not audited accounting.</p>
      </footer>
    </div>
  );
};

export default LandingPage;
