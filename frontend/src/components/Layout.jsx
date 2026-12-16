import React, { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PenLine,
  Route as RouteIcon,
  Target,
  Medal,
  BarChart3,
  Trophy,
  FileBadge,
  Building2,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Flame,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RewardsProvider, useRewards } from '../context/RewardsContext';
import { Avatar, ConfirmDialog, PageLoader } from './ui';
import { formatPoints } from '../lib/format';
import { LevelArt } from './Media';
import AIChatbot from './AIChatbot';

export const LOGO_URL = 'https://res.cloudinary.com/dngurjsdw/image/upload/v1783233674/carbon_tracker_ojorhq.png';

export function Wordmark({ light = false, className = '' }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <img src={LOGO_URL} alt="" className="h-7 w-7 object-contain" />
      <span className={`font-display text-[19px] font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
        CarbonMitra
      </span>
    </span>
  );
}

function navGroups(role) {
  const groups = [
    {
      items: [
        { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/log-activity', label: 'Log activity', icon: PenLine },
        { to: '/route-planner', label: 'Route planner', icon: RouteIcon },
      ],
    },
    {
      label: 'Progress',
      items: [
        { to: '/goals', label: 'Goals', icon: Target },
        { to: '/rewards', label: 'Rewards', icon: Medal },
        { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'Community',
      items: [
        { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
        { to: '/certificate', label: 'Certificate', icon: FileBadge },
      ],
    },
  ];
  const manage = [];
  if (role === 'ROLE_ORGANIZATION_ADMIN' || role === 'ROLE_ADMIN') {
    manage.push({ to: '/organization-dashboard', label: 'Organization', icon: Building2 });
  }
  if (role === 'ROLE_ADMIN') {
    manage.push({ to: '/admin-dashboard', label: 'Admin', icon: ShieldCheck });
  }
  if (manage.length) groups.push({ label: 'Manage', items: manage });
  return groups;
}

function Sidebar({ onNavigate, onSignOut }) {
  const { user } = useAuth();
  const { summary } = useRewards();

  return (
    <div className="flex h-full flex-col border-r border-line bg-white text-body">
      <Link to="/dashboard" onClick={onNavigate} className="px-5 pb-6 pt-5">
        <Wordmark />
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3" aria-label="Main">
        {navGroups(user?.role).map((group, i) => (
          <div key={group.label ?? i}>
            {group.label && <p className="mb-1 px-3 text-[13px] text-muted">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3 rounded-md px-3 py-[7px] text-[14.5px] font-medium transition-colors ${
                        isActive
                          ? 'bg-canopy-50 text-canopy before:absolute before:-left-3 before:inset-y-1.5 before:w-[3px] before:rounded-r before:bg-canopy'
                          : 'text-body hover:bg-mist hover:text-ink'
                      }`
                    }
                  >
                    <Icon size={17} strokeWidth={1.75} />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        {summary && (
          <Link
            to="/rewards"
            onClick={onNavigate}
            className="mb-2 flex items-center gap-3 rounded-md px-2 py-2 text-[13px] hover:bg-mist"
          >
            <LevelArt level={summary.levelIndex} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{summary.levelName}</span>
              <span className="num text-turmeric-deep">{formatPoints(summary.points)} points</span>
            </span>
            {summary.currentStreak > 0 && (
              <span className="flex items-center gap-1 font-semibold text-ink" title="Current streak">
                <Flame size={15} className="text-turmeric" />
                {summary.currentStreak}
              </span>
            )}
          </Link>
        )}
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <Link to="/profile" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md hover:opacity-90">
            <Avatar name={user?.username} src={user?.profilePicture} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{user?.username}</span>
              <span className="block truncate text-xs text-muted">View profile</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-md p-2 text-muted hover:bg-mist hover:text-ink"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Shown on every page of a demo session, so nobody mistakes it for their own account. */
function DemoBanner({ onCreateAccount, busy }) {
  return (
    <div className="no-print border-b border-turmeric/30 bg-turmeric-soft">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-2 px-4 py-2.5 text-sm text-turmeric-deep sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <p>
          <span className="font-semibold">You're in the demo.</span> Everything here is sample data, and the account is deleted 24 hours after it was opened.
        </p>
        <button type="button" onClick={onCreateAccount} disabled={busy} className="w-fit shrink-0 font-semibold underline underline-offset-2 hover:no-underline">
          Create your own account
        </button>
      </div>
    </div>
  );
}

function Shell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // The route guard moves the page once the session is cleared (see exitTo in AuthContext)
  const signOut = async () => {
    setSigningOut(true);
    await logout('/');
  };

  const leaveDemoForSignUp = async () => {
    setSigningOut(true);
    await logout('/register');
  };

  return (
    <div className="min-h-screen lg:pl-[248px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <Sidebar onSignOut={() => setConfirmSignOut(true)} />
      </aside>

      {/* Mobile top bar */}
      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/dashboard">
          <Wordmark />
        </Link>
        <button type="button" onClick={() => setDrawerOpen(true)} className="rounded-md p-2 text-ink hover:bg-mist" aria-label="Open menu">
          <Menu size={20} />
        </button>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw] animate-fade-in shadow-pop">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-md p-1.5 text-muted hover:bg-mist"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
            <Sidebar onNavigate={() => setDrawerOpen(false)} onSignOut={() => setConfirmSignOut(true)} />
          </div>
        </div>
      )}

      {user?.demo && <DemoBanner onCreateAccount={leaveDemoForSignUp} busy={signingOut} />}

      <main id="main" className="mx-auto w-full max-w-[1180px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>

      <AIChatbot />

      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out?"
        message={user?.demo ? 'This ends the demo. Its sample data is deleted within a day.' : "You'll need to sign in again to log activities."}
        confirmLabel="Sign out"
        tone="primary"
        busy={signingOut}
        onConfirm={signOut}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  );
}

export default function Layout() {
  return (
    <RewardsProvider>
      <Shell />
    </RewardsProvider>
  );
}
