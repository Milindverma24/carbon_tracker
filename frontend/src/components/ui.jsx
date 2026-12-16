import React, { useEffect, useRef } from 'react';
import { X, AlertTriangle, RotateCw } from 'lucide-react';
import BackButton from './BackButton';

export function PageHeader({ title, description, actions, backTo }) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {backTo && <BackButton defaultPath={backTo} className="mb-3" />}
        <h1 className="text-[28px] font-semibold leading-tight sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, action, className = '' }) {
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 ${className}`}>
      <h2 className="text-lg font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export function Spinner({ size = 20, className = '' }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-2 border-canopy-100 border-t-canopy-500 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-muted">
      <Spinner size={26} />
      <span>{label}…</span>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-line/60 ${className}`} />;
}

export function EmptyState({ icon: Icon, title, children, action, compact = false }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-8' : 'py-14'}`}>
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-mist text-canopy-500">
          <Icon size={20} />
        </div>
      )}
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = "We couldn't load this page.", onRetry }) {
  return (
    <div className="panel panel-pad flex flex-col items-center py-12 text-center">
      <AlertTriangle className="mb-3 text-turmeric" size={22} />
      <p className="font-semibold text-ink">{message}</p>
      <p className="mt-1 text-sm text-muted">Check your connection, then try again.</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          <RotateCw size={15} /> Try again
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'canopy', size = 'md', label }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const tones = {
    canopy: 'bg-canopy-500',
    leaf: 'bg-leaf',
    turmeric: 'bg-turmeric',
    danger: 'bg-danger',
  };
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-mist ${size === 'sm' ? 'h-1.5' : 'h-2.5'}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Runs only when the dialog opens/closes, so typing inside it never moves focus
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current?.();
    document.addEventListener('keydown', onKey);
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, textarea, button:not([aria-label="Close"])')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`panel w-full ${widths[size]} animate-fade-in shadow-pop`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="-mr-1 rounded-md p-1 text-muted hover:bg-mist hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', tone = 'danger', busy, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy ? <Spinner size={14} className="border-white/40 border-t-white" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-body">{message}</p>
    </Modal>
  );
}

export function Field({ label, htmlFor, error, hint, children, aside }) {
  return (
    <div>
      {label && (
        <div className="flex items-baseline justify-between">
          <label htmlFor={htmlFor} className="field-label">
            {label}
          </label>
          {aside}
        </div>
      )}
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

export function Avatar({ name, src, size = 36, className = '' }) {
  const valid = src && src !== 'uploading';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-canopy-100 font-semibold text-canopy-700 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {valid ? <img src={src} alt="" className="h-full w-full object-cover" /> : (name || 'U').slice(0, 1).toUpperCase()}
    </span>
  );
}
