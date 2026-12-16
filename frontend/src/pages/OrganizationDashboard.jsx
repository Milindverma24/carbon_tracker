import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Check, Copy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { EmptyState, ErrorState, PageHeader, Skeleton, Avatar } from '../components/ui';
import { formatKg, formatNumber } from '../lib/format';

const roleLabel = { ROLE_ORGANIZATION_ADMIN: 'Organization admin', ROLE_ADMIN: 'Site admin', ROLE_USER: 'Member' };

const OrganizationDashboard = () => {
  const { user } = useAuth();
  const [members, setMembers] = useState([]);
  const [emissions, setEmissions] = useState(0);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const orgId = user?.organizationId;

  const load = useCallback(async () => {
    if (!orgId) return;
    setStatus('loading');
    try {
      const [m, e] = await Promise.all([api.get('/api/organization/members'), api.get(`/api/analytics/organization/${orgId}`)]);
      setMembers(m.data?.data ?? []);
      setEmissions(e.data?.data ?? 0);
      setStatus('ready');
    } catch (err) {
      setError(getErrorMessage(err, "We couldn't load your organization."));
      setStatus('error');
    }
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(orgId));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the ID is visible on screen */
    }
  };

  if (!orgId) {
    return (
      <>
        <PageHeader backTo="/dashboard" title="Organization" />
        <div className="panel">
          <EmptyState icon={Building2} title="You're not part of an organization">
            Organization admins create one when they register. Members join by entering its ID at sign-up.
          </EmptyState>
        </div>
      </>
    );
  }

  const perMember = members.length ? emissions / members.length : 0;

  return (
    <>
      <PageHeader backTo="/dashboard" title={user.organizationName || 'Organization'} description="Combined footprint and members of your organization." />

      {status === 'error' ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="panel panel-pad">
              <p className="text-sm text-muted">Emissions, last 30 days</p>
              {status === 'loading' ? <Skeleton className="mt-2 h-8 w-32" /> : <p className="num mt-1 font-display text-3xl font-semibold text-ink">{formatKg(emissions)}</p>}
            </div>
            <div className="panel panel-pad">
              <p className="text-sm text-muted">Average per member</p>
              {status === 'loading' ? <Skeleton className="mt-2 h-8 w-24" /> : <p className="num mt-1 font-display text-3xl font-semibold text-ink">{formatKg(perMember)}</p>}
              <p className="mt-1 text-xs text-muted">Across {formatNumber(members.length, 0)} {members.length === 1 ? 'member' : 'members'}</p>
            </div>
            <div className="panel panel-pad">
              <p className="text-sm text-muted">Join ID</p>
              <div className="mt-1 flex items-center gap-3">
                <p className="num font-display text-3xl font-semibold text-ink">{orgId}</p>
                <button type="button" onClick={copy} className="btn-secondary btn-sm" aria-label="Copy join ID">
                  {copied ? <Check size={14} className="text-leaf" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-1 text-xs text-muted">Share this with colleagues. They enter it when creating an account.</p>
            </div>
          </div>

          <section className="panel mt-5 overflow-hidden">
            <h2 className="border-b border-line px-5 py-4 font-display text-lg font-semibold">Members</h2>
            {status === 'loading' ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : members.length === 0 ? (
              <EmptyState icon={Users} title="No members yet" compact>
                Share the join ID above to bring people in.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Sign-in</th>
                      <th className="text-right">Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <span className="flex items-center gap-3">
                            <Avatar name={m.username} src={m.profilePicture} size={30} />
                            <span className="font-medium text-ink">
                              {m.username}
                              {m.id === user.id && <span className="ml-1.5 font-normal text-muted">(you)</span>}
                            </span>
                          </span>
                        </td>
                        <td className="text-body">{m.email}</td>
                        <td className="text-body">{m.provider === 'DEMO' ? 'Demo' : m.provider === 'GOOGLE' ? 'Google' : 'Email'}</td>
                        <td className="text-right">
                          <span className={`chip ${m.role === 'ROLE_USER' ? 'bg-mist text-body' : 'bg-canopy-50 text-canopy-600'}`}>{roleLabel[m.role] ?? m.role}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
};

export default OrganizationDashboard;
