import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Trash2, NotebookPen, Leaf } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useRewards } from '../context/RewardsContext';
import { ConfirmDialog, EmptyState, ErrorState, Field, PageHeader, Spinner } from '../components/ui';
import useFactors from '../lib/useFactors';
import { ACTIVITIES, CATEGORIES, CATEGORY_KEYS, REFERENCE_ACTIVITY, activityLabel, avoidedFor, categoryMeta } from '../lib/activities';
import { dayLabel, formatKg, formatNumber, formatTime, formatQuantity } from '../lib/format';

const MAX_BACKDATE_DAYS = 7;
const toInputDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function EntryForm({ onSaved }) {
  const factors = useFactors();
  const { refreshAfterActivity } = useRewards();
  const today = toInputDate(new Date());
  const minDate = toInputDate(new Date(Date.now() - MAX_BACKDATE_DAYS * 86400000));

  const [category, setCategory] = useState('TRANSPORT');
  const [activityType, setActivityType] = useState('CAR_PETROL');
  const [quantity, setQuantity] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activity = ACTIVITIES[activityType];
  const qty = parseFloat(quantity);
  const validQty = Number.isFinite(qty) && qty > 0;
  const estimate = validQty ? qty * (factors[activityType] ?? 0) : 0;
  const avoided = validQty ? avoidedFor(activityType, qty, factors) : 0;
  const reference = REFERENCE_ACTIVITY[activityType];

  const pickCategory = (key) => {
    setCategory(key);
    setActivityType(CATEGORIES[key].activities[0].type);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validQty) {
      setError(`Enter how many ${activity.unit}, as a number above zero.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = { category, activityType, quantity: qty, unit: activity.unit };
      if (date !== today) payload.logDate = `${date}T12:00:00`;
      const res = await api.post('/api/activities', payload);
      toast.success(`Saved: ${activity.label}, ${formatKg(res.data?.data?.co2e)} CO₂e`);
      setQuantity('');
      onSaved();
      refreshAfterActivity();
    } catch (err) {
      setError(getErrorMessage(err, "We couldn't save this entry. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel panel-pad h-fit lg:sticky lg:top-8" noValidate>
      <h2 className="text-lg font-semibold">New entry</h2>

      <div className="mt-4 grid grid-cols-4 gap-1 rounded-lg bg-mist p-1" role="tablist" aria-label="Category">
        {CATEGORY_KEYS.map((key) => {
          const { label, icon: Icon, color } = CATEGORIES[key];
          const active = key === category;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => pickCategory(key)}
              className={`flex flex-col items-center gap-1 rounded-md px-1 py-2 text-xs font-semibold transition-colors ${active ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
                }`}
            >
              <Icon size={18} style={{ color: active ? color : undefined }} />
              {label}
            </button>
          );
        })}
      </div>

      <fieldset className="mt-5">
        <legend className="field-label">What was it?</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES[category].activities.map((a) => {
            const active = a.type === activityType;
            return (
              <label
                key={a.type}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-canopy-300 ${active ? 'border-canopy-500 bg-canopy-50 font-semibold text-canopy-700' : 'border-line text-body hover:border-canopy-200'
                  }`}
              >
                <input
                  type="radio"
                  name="activityType"
                  value={a.type}
                  checked={active}
                  onChange={() => setActivityType(a.type)}
                  className="sr-only"
                />
                {a.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-5 grid grid-cols-[1fr_auto] gap-3">
        <Field label="Amount" htmlFor="quantity">
          <div className="relative">
            <input
              id="quantity"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                setError('');
              }}
              placeholder="0"
              className={`input num pr-16 ${error ? 'input-invalid' : ''}`}
              aria-invalid={!!error}
              aria-describedby={error ? 'entry-error' : undefined}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted">{activity.unit}</span>
          </div>
        </Field>
        <Field label="Date" htmlFor="date">
          <input id="date" type="date" value={date} min={minDate} max={today} onChange={(e) => setDate(e.target.value || today)} className="input w-[150px]" />
        </Field>
      </div>

      <div className="mt-5 rounded-lg bg-mist px-4 py-3" aria-live="polite">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">Estimated footprint</span>
          <span className="num font-display text-xl font-semibold text-ink">{validQty ? formatKg(estimate) : '—'}</span>
        </div>
        {validQty && avoided > 0 && reference && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-leaf">
            <Leaf size={14} className="mt-0.5 shrink-0" />
            <span>
              {formatKg(avoided)} less than {activityLabel(reference).toLowerCase()}, worth {Math.round(avoided * 5)} points.
            </span>
          </p>
        )}
      </div>

      {error && (
        <p id="entry-error" className="field-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary mt-5 w-full" disabled={saving}>
        {saving && <Spinner size={14} className="border-white/40 border-t-white" />}
        {saving ? 'Saving…' : 'Save entry'}
      </button>
    </form>
  );
}

function History({ logs, onDelete }) {
  const [filter, setFilter] = useState('ALL');
  const [visibleDays, setVisibleDays] = useState(10);

  const groups = useMemo(() => {
    const filtered = filter === 'ALL' ? logs : logs.filter((l) => l.category === filter);
    const map = new Map();
    for (const log of filtered) {
      const key = new Date(log.logDate).toDateString();
      if (!map.has(key)) map.set(key, { date: log.logDate, total: 0, items: [] });
      const g = map.get(key);
      g.items.push(log);
      g.total += log.co2e;
    }
    return [...map.values()];
  }, [logs, filter]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['ALL', ...CATEGORY_KEYS].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors ${filter === key ? 'border-ink bg-ink text-white' : 'border-line bg-white text-body hover:border-canopy-200'
              }`}
          >
            {key === 'ALL' ? 'All' : CATEGORIES[key].label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="panel">
          <EmptyState icon={NotebookPen} title={filter === 'ALL' ? 'No entries yet' : `No ${CATEGORIES[filter].label.toLowerCase()} entries`}>
            {filter === 'ALL' ? 'Entries you save will show up here, grouped by day.' : 'Try another category, or add a new entry.'}
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.slice(0, visibleDays).map((g) => (
            <div key={g.date} className="panel">
              <div className="flex items-baseline justify-between border-b border-line px-5 py-3">
                <h3 className="font-sans text-sm font-semibold text-ink">{dayLabel(g.date)}</h3>
                <span className="num text-sm text-muted">
                  <span className="font-semibold text-ink">{formatKg(g.total)}</span> total
                </span>
              </div>
              <ul className="divide-y divide-line/70">
                {g.items.map((log) => {
                  const meta = categoryMeta(log.category);
                  const Icon = meta.icon;
                  return (
                    <li key={log.id} className="group flex items-center gap-3.5 px-5 py-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${meta.color}14`, color: meta.color }}>
                        <Icon size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{activityLabel(log.activityType)}</span>
                        <span className="num text-[13px] text-muted">
                          {formatQuantity(log.quantity, ACTIVITIES[log.activityType]?.unit ?? log.unit)}, {formatTime(log.logDate)}
                        </span>
                      </span>
                      <span className="num text-sm font-semibold text-ink">{formatKg(log.co2e)}</span>
                      <button
                        type="button"
                        onClick={() => onDelete(log)}
                        className="rounded-md p-1.5 text-muted opacity-100 transition hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                        aria-label={`Delete ${activityLabel(log.activityType)} entry`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {groups.length > visibleDays && (
            <button type="button" className="btn-secondary w-full" onClick={() => setVisibleDays((n) => n + 10)}>
              Show earlier days
            </button>
          )}
        </div>
      )}
    </section>
  );
}

const ActivityLogging = () => {
  const { refresh } = useRewards();
  const [logs, setLogs] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchLogs = async () => {
    try {
      const res = await api.get('/api/activities');
      setLogs(res.data?.data ?? []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/api/activities/${pendingDelete.id}`);
      toast.success('Entry deleted');
      setLogs((prev) => prev.filter((l) => l.id !== pendingDelete.id));
      refresh();
      setPendingDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't delete this entry."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader backTo="/dashboard" title="Log activity" description="Record what you did and see the CO₂e straight away. You can add entries for the last 7 days." />

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <EntryForm onSaved={fetchLogs} />
        {loadError ? (
          <ErrorState message="We couldn't load your entries." onRetry={fetchLogs} />
        ) : logs === null ? (
          <div className="panel flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <History logs={logs} onDelete={setPendingDelete} />
        )}
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this entry?"
        message={pendingDelete ? `${activityLabel(pendingDelete.activityType)} (${formatKg(pendingDelete.co2e)}, ${dayLabel(pendingDelete.logDate)}). Points earned from it will be removed. This can't be undone.` : ''}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
};

export default ActivityLogging;
