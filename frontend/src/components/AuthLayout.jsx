import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Wordmark } from './Layout';
import { Backdrop } from './Media';
import BackButton from './BackButton';

export default function AuthLayout({ title, subtitle, children, footer, backTo = '/' }) {
  const [params] = useSearchParams();
  const avoidRedirectLoop = params.has('session') || params.has('error');

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden bg-canopy-900 p-10 lg:flex xl:p-12">
        <Backdrop
          image="/media/auth.jpg"
          videos={['/media/auth.mp4']}
          scrim="bg-gradient-to-b from-black/45 via-transparent via-40% to-black/70"
        />
        <Link to="/" className="w-fit">
          <Wordmark light />
        </Link>

        <div className="max-w-md">
          <p className="condensed font-display text-[44px] font-semibold leading-[1.02] text-white">
            The metro home, the thali at lunch, the AC at night. Each one has a number.
          </p>
          <p className="mt-4 text-[15px] text-white/80">Free to use. Your entries stay private to you.</p>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between lg:hidden">
          <Link to="/" className="w-fit">
            <Wordmark />
          </Link>
          <BackButton defaultPath={backTo} forceDefault={avoidRedirectLoop} />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <BackButton defaultPath={backTo} forceDefault={avoidRedirectLoop} className="mb-6 hidden lg:inline-flex" />
          <h1 className="text-[34px] font-semibold leading-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function GoogleButton({ label = 'Continue with Google' }) {
  const start = () => {
    const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';
    const redirectUri = `${window.location.origin}/oauth2/redirect`;
    window.location.href = `${backendUrl}/oauth2/authorization/google?redirect_uri=${encodeURIComponent(redirectUri)}`;
  };
  return (
    <button type="button" onClick={start} className="btn-secondary w-full py-2.5">
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.74 3.27-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.44.35-2.1V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.83z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z" />
      </svg>
      {label}
    </button>
  );
}

export function Divider({ children = 'or' }) {
  return (
    <div className="my-6 flex items-center gap-3 text-[13px] text-muted">
      <span className="h-px flex-1 bg-line" />
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
