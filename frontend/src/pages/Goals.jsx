import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { Target, Trash2, CheckCircle2, CircleAlert, TrendingUp } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useRewards } from '../context/RewardsContext';
import { ConfirmDialog, EmptyState, ErrorState, Field, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { formatDate, formatKg, formatNumber } from '../lib/format';

const PRESETS = [
  { label: '1 week', days: 7, target: 10 },
  { label: '2 weeks', days: 14, target: 20 },
  { label: '1 month', days: 30, target: 45 },
];

const STATUS = {
  ACTIVE: { label: 'In progress', className: 'bg-canopy-50 text-canopy-700' },
  COMPLETED: { label: 'Completed', className: 'bg-leaf-soft text-leaf' },
  FAILED: { label: 'Missed', className: 'bg-mist text-muted' },
};

function GoalForm({ onCreated, activeCount }) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { targetReduction: 20, periodDays: 14, startDate: today },
  });
  const limitReached = activeCount >= 3;

  const onSubmit = async (data) => {
    try {
      await api.post('/api/goals', {
        targetReduction: parseFloat(data.targetReduction),
        periodDays: parseInt(data.periodDays, 10),
        startDate: data.startDate,
      });
      toast.success('Goal created');
      reset({ targetReduction: 20, periodDays: 14, startDate: today });
      onCreated();
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't create this goal."));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="panel panel-pad h-fit space-y-4" noValidate>
      <div>
        <h2 className="text-lg font-semibold">New goal</h2>
        <p className="mt-1 text-sm text-muted">Pick how much CO₂e to save and over how long.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-body hover:border-canopy-300"
            onClick={() => {
              setValue('periodDays', p.days);
              setValue('targetReduction', p.target);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <Field label="Save (kg CO₂e)" htmlFor="targetReduction" error={errors.targetReduction?.message}>
        <input
          id="targetReduction"
          type="number"
          step="any"
          inputMode="decimal"
          className={`input num ${errors.targetReduction ? 'input-invalid' : ''}`}
          {...register('targetReduction', {
            required: 'Enter a target',
            min: { value: 1, message: 'Use a target of at least 1 kg' },
            max: { value: 5000, message: 'That target is too large for one goal' },
          })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Over (days)" htmlFor="periodDays" error={errors.periodDays?.message}>
          <input
            id="periodDays"
            type="number"
            inputMode="numeric"
            className={`input num ${errors.periodDays ? 'input-invalid' : ''}`}
            {...register('periodDays', {
              required: 'Enter a number of days',
              min: { value: 1, message: 'At least 1 day' },
              max: { value: 365, message: 'Up to 365 days' },
            })}
          />
        </Field>
        <Field label="Starting" htmlFor="startDate" error={errors.startDate?.message}>
          <input id="startDate" type="date" min={today} className="input" {...register('startDate', { required: 'Pick a start date', validate: (v) => v >= today || "Goals can't start in the past" })} />
        </Field>
      </div>

      <p className="rounded-lg bg-mist px-3.5 py-3 text-[13px] leading-relaxed text-body">
        Savings are measured against a typical day of 15 kg CO₂e, on the days you log. A day where you log 9 kg counts as 6 kg saved. The goal
        completes as soon as you reach the target.
      </p>

      <button type="submit" className="btn-primary w-full" disabled={isSubmitting || limitReached}>
        {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
        Create goal
      </button>
      {limitReached && <p className="field-hint">You can have up to 3 goals in progress at once.</p>}
    </form>
  );
}

function GoalCard({ goal, details, onDelete }) {
  const progress = details?.progress;
  const prediction = details?.prediction;
  const status = STATUS[goal.status] ?? STATUS.ACTIVE;
  const end = new Date(goal.startDate);
  end.setDate(end.getDate() + goal.periodDays - 1);

  return (
    <article className="panel panel-pad">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-sans text-base font-semibold text-ink">Save {formatKg(goal.targetReduction)}</h3>
          <p className="text-[13px] text-muted">
            {formatDate(goal.startDate, { day: 'numeric', month: 'short' })} to {formatDate(end)}, {goal.periodDays} days
          </p>
        </div>
        <div className="flex items-center gap-1">
          <span className={`chip ${status.className}`}>{status.label}</span>
          <button type="button" onClick={() => onDelete(goal)} className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label="Delete goal">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {goal.status === 'ACTIVE' && !progress && (
        <div className="mt-5 flex justify-center">
          <Spinner />
        </div>
      )}

      {goal.status === 'ACTIVE' && progress && (
        <>
          <div className="mt-5 flex items-baseline justify-between">
            <p className="num font-display text-2xl font-semibold text-ink">
              {formatKg(progress.carbonSaved)} <span className="text-base font-medium text-muted">of {formatKg(goal.targetReduction)}</span>
            </p>
            <p className="num text-sm font-semibold text-leaf">{Math.round(progress.percentComplete)}%</p>
          </div>
          <div className="mt-2">
            <ProgressBar value={progress.percentComplete} tone="leaf" label="Goal progress" />
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-muted">Typical days</dt>
              <dd className="num font-semibold text-ink">{formatKg(progress.baselineEmissions)}</dd>
            </div>
            <div>
              <dt className="text-muted">You logged</dt>
              <dd className="num font-semibold text-ink">{formatKg(progress.actualEmissions)}</dd>
            </div>
            <div>
              <dt className="text-muted">Days left</dt>
              <dd className="num font-semibold text-ink">{progress.daysRemaining}</dd>
            </div>
          </dl>
          {prediction && (
            <div className={`mt-4 flex gap-2.5 rounded-lg px-3.5 py-3 text-[13px] ${prediction.onTrack ? 'bg-leaf-soft text-[#1F5E3C]' : 'bg-turmeric-soft text-turmeric-deep'}`}>
              {prediction.onTrack ? <TrendingUp size={16} className="mt-0.5 shrink-0" /> : <CircleAlert size={16} className="mt-0.5 shrink-0" />}
              <p>
                {prediction.onTrack
                  ? `On track. You're saving about ${formatNumber(prediction.currentDailySavingRate)} kg a day${prediction.estimatedCompletionDate ? `, so you should reach the target around ${formatDate(prediction.estimatedCompletionDate, { day: 'numeric', month: 'short' })}` : ''
                  }.`
                  : `Behind for now. You need about ${formatNumber(prediction.dailySavingRateNeeded)} kg a day from here; you're averaging ${formatNumber(prediction.currentDailySavingRate)} kg. Log a few lower-carbon days to catch up.`}
              </p>
            </div>
          )}
        </>
      )}

      {goal.status === 'COMPLETED' && (
        <p className="mt-4 flex items-center gap-2 text-sm text-leaf">
          <CheckCircle2 size={16} /> Target reached. 100 points added.
        </p>
      )}
      {goal.status === 'FAILED' && <p className="mt-4 text-sm text-muted">The period ended before the target was reached. A shorter goal can be easier to hit.</p>}
    </article>
  );
}

const Goals = () => {
  const { refresh } = useRewards();
  const [goals, setGoals] = useState(null);
  const [details, setDetails] = useState({});
  const [error, setError] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/goals');
      const list = res.data?.data ?? [];
      setGoals(list);
      setError(false);
      list
        .filter((g) => g.status === 'ACTIVE')
        .forEach(async (g) => {
          try {
            const [p, pr] = await Promise.all([api.get(`/api/goals/${g.id}/progress`), api.get(`/api/goals/${g.id}/prediction`)]);
            setDetails((prev) => ({ ...prev, [g.id]: { progress: p.data?.data, prediction: pr.data?.data } }));
          } catch {
            /* the card shows without details */
          }
        });
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/api/goals/${pendingDelete.id}`);
      toast.success('Goal deleted');
      setPendingDelete(null);
      load();
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't delete this goal."));
    } finally {
      setDeleting(false);
    }
  };

  const active = goals?.filter((g) => g.status === 'ACTIVE') ?? [];
  const past = goals?.filter((g) => g.status !== 'ACTIVE') ?? [];

  return (
    <>
      <PageHeader backTo="/dashboard" title="Goals" description="Set a reduction target and see whether you're on track to hit it." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <GoalForm onCreated={load} activeCount={active.length} />
        <div className="space-y-4">
          {error ? (
            <ErrorState message="We couldn't load your goals." onRetry={load} />
          ) : goals === null ? (
            <div className="panel flex justify-center py-16">
              <Spinner />
            </div>
          ) : goals.length === 0 ? (
            <div className="panel">
              <EmptyState icon={Target} title="No goals yet">
                Start with a one-week goal. It's short enough to stay motivated and long enough to see a pattern.
              </EmptyState>
            </div>
          ) : (
            <>
              {active.map((g) => (
                <GoalCard key={g.id} goal={g} details={details[g.id]} onDelete={setPendingDelete} />
              ))}
              {past.length > 0 && (
                <>
                  <h2 className="pt-4 font-sans text-sm font-semibold text-muted">Past goals</h2>
                  {past.map((g) => (
                    <GoalCard key={g.id} goal={g} onDelete={setPendingDelete} />
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this goal?"
        message={pendingDelete?.status === 'COMPLETED' ? 'The 100 points from completing it will be removed.' : "Your logged activities won't be affected."}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
};

export default Goals;
