import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Pencil, Search, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Skeleton, Spinner } from '../components/ui';
import { activityLabel } from '../lib/activities';
import { formatDate } from '../lib/format';

const TABS = [
  { id: 'users', label: 'Users', url: '/api/admin/users' },
  { id: 'orgs', label: 'Organizations', url: '/api/admin/organizations' },
  { id: 'factors', label: 'Emission factors', url: '/api/admin/emission-factors' },
];

const roleLabel = { ROLE_ORGANIZATION_ADMIN: 'Org admin', ROLE_ADMIN: 'Site admin', ROLE_USER: 'Member' };

const AdminDashboard = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState('users');
  const [rows, setRows] = useState({});
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ value: '', source: '' });

  const load = useCallback(async (id) => {
    setStatus('loading');
    try {
      const res = await api.get(TABS.find((t) => t.id === id).url);
      setRows((r) => ({ ...r, [id]: res.data?.data ?? [] }));
      setStatus('ready');
    } catch (err) {
      setError(getErrorMessage(err, "We couldn't load this list."));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load(tab);
    setQuery('');
  }, [tab, load]);

  const list = rows[tab] ?? [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) => [r.username, r.email, r.name, r.activityType, r.source].some((v) => v && String(v).toLowerCase().includes(q)));
  }, [list, query]);

  const removeUser = async () => {
    setBusy(true);
    try {
      await api.delete(`/api/admin/users/${deleting.id}`);
      toast.success(`Deleted ${deleting.username}`);
      setRows((r) => ({ ...r, users: r.users.filter((u) => u.id !== deleting.id) }));
      setDeleting(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't delete this user."));
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (f) => {
    setEditing(f);
    setForm({ value: String(f.kgCo2ePerUnit), source: f.source ?? '' });
  };

  const valueNum = Number(form.value);
  const valueError = form.value === '' || Number.isNaN(valueNum) || valueNum < 0 || valueNum > 1000 ? 'Enter a number between 0 and 1000' : '';

  const saveFactor = async (e) => {
    e.preventDefault();
    if (valueError) return;
    setBusy(true);
    try {
      const res = await api.put(`/api/admin/emission-factors/${editing.id}`, {
        kgCo2ePerUnit: valueNum,
        source: form.source.trim(),
        effectiveDate: new Date().toLocaleDateString('en-CA'),
      });
      const updated = res.data?.data;
      setRows((r) => ({ ...r, factors: r.factors.map((f) => (f.id === editing.id ? { ...f, ...updated } : f)) }));
      toast.success(`Updated ${activityLabel(editing.activityType)}`);
      setEditing(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't save this factor."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader backTo="/dashboard" title="Admin" description="Accounts, organizations and the emission factors every calculation uses." />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line">
        <div role="tablist" className="-mb-px flex gap-5">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`border-b-2 pb-3 text-sm font-medium transition-colors ${tab === t.id ? 'border-canopy text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {t.label}
              {rows[t.id] && <span className="num ml-1.5 text-muted">{rows[t.id].length}</span>}
            </button>
          ))}
        </div>
        <label className="relative mb-2 w-full sm:w-64">
          <span className="sr-only">Search</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" />
        </label>
      </div>

      {status === 'error' ? (
        <ErrorState message={error} onRetry={() => load(tab)} />
      ) : (
        <section className="panel overflow-hidden">
          {status === 'loading' && !rows[tab] ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState title={query ? 'No matches' : 'Nothing here yet'} compact>
              {query ? 'Try a different search.' : null}
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              {tab === 'users' && (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Organization</th>
                      <th>Sign-in</th>
                      <th className="w-16">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((u) => (
                      <tr key={u.id}>
                        <td className="font-medium text-ink">{u.username}</td>
                        <td className="text-body">{u.email}</td>
                        <td>
                          <span className={`chip ${u.role === 'ROLE_USER' ? 'bg-mist text-body' : 'bg-canopy-50 text-canopy-600'}`}>{roleLabel[u.role] ?? u.role}</span>
                        </td>
                        <td className="text-body">{u.organizationName || <span className="text-muted">None</span>}</td>
                        <td className="text-body">{u.provider === 'DEMO' ? 'Demo' : u.provider === 'GOOGLE' ? 'Google' : 'Email'}</td>
                        <td className="text-right">
                          {u.id !== user?.id && (
                            <button type="button" onClick={() => setDeleting(u)} className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${u.username}`}>
                              <Trash2 size={15} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'orgs' && (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="w-24">ID</th>
                      <th>Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <tr key={o.id}>
                        <td className="num text-muted">{o.id}</td>
                        <td className="font-medium text-ink">{o.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'factors' && (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Activity</th>
                      <th className="text-right">kg CO₂e per unit</th>
                      <th>Unit</th>
                      <th>Source</th>
                      <th>Effective</th>
                      <th className="w-16">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((f) => (
                      <tr key={f.id}>
                        <td className="font-medium text-ink">{activityLabel(f.activityType)}</td>
                        <td className="num text-right font-semibold text-ink">{f.kgCo2ePerUnit}</td>
                        <td className="text-body">{f.unit}</td>
                        <td className="max-w-xs truncate text-body" title={f.source}>
                          {f.source || <span className="text-muted">Not set</span>}
                        </td>
                        <td className="text-body">{f.effectiveDate ? formatDate(f.effectiveDate) : ''}</td>
                        <td className="text-right">
                          <button type="button" onClick={() => openEdit(f)} className="rounded-md p-1.5 text-muted hover:bg-mist hover:text-ink" aria-label={`Edit ${activityLabel(f.activityType)}`}>
                            <Pencil size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete this account?"
        message={deleting ? `${deleting.username} (${deleting.email}) and all of their entries, goals and badges will be removed. This can't be undone.` : ''}
        confirmLabel="Delete account"
        busy={busy}
        onConfirm={removeUser}
        onCancel={() => !busy && setDeleting(null)}
      />

      <Modal
        open={!!editing}
        onClose={() => !busy && setEditing(null)}
        title={editing ? `Edit ${activityLabel(editing.activityType)}` : ''}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)} disabled={busy}>
              Cancel
            </button>
            <button type="submit" form="factor-form" className="btn-primary" disabled={busy || !!valueError}>
              {busy && <Spinner size={14} className="border-white/40 border-t-white" />}
              Save factor
            </button>
          </>
        }
      >
        {editing && (
          <form id="factor-form" onSubmit={saveFactor} className="space-y-4">
            <Field label={`kg CO₂e per ${editing.unit}`} htmlFor="factor-value" error={form.value !== '' ? valueError : ''}>
              <input
                id="factor-value"
                type="number"
                step="any"
                min="0"
                className={`input num ${form.value !== '' && valueError ? 'input-invalid' : ''}`}
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              />
            </Field>
            <Field label="Source" htmlFor="factor-source" hint="Where this number comes from, for example a CEA or IPCC publication.">
              <input id="factor-source" className="input" maxLength={255} value={form.source} onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))} />
            </Field>
            <p className="text-sm text-muted">New entries use the updated factor. Past entries keep the value they were saved with.</p>
          </form>
        )}
      </Modal>
    </>
  );
};

export default AdminDashboard;
