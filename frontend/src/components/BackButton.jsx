import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Navigates one step back in router history, or falls back to `defaultPath`
 * when opened directly or when going back would re-trigger an auth redirect.
 */
export default function BackButton({ defaultPath = '/dashboard', label = 'Back', forceDefault = false, className = '' }) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleBack = () => {
    const canGoBack = !forceDefault && !location.state?.from && window.history.state?.idx > 0;
    if (canGoBack) {
      navigate(-1);
    } else {
      navigate(defaultPath);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`no-print group inline-flex w-fit items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-body transition-colors hover:border-canopy-200 hover:bg-mist hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy-300 ${className}`}
      aria-label={label === 'Back' ? 'Go back' : label}
    >
      <ArrowLeft size={14} className="transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
