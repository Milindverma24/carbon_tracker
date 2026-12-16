import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

/**
 * Opens a throwaway account with a month of sample data, so people can look around without
 * signing up. `className` styles the button for wherever it sits (light page or photo).
 */
export default function DemoButton({ className = 'btn-secondary w-full py-2.5', label = 'Try the demo', hintClassName = 'text-muted' }) {
  const { startDemo } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);

  // The free server sleeps when idle; say so rather than leave a spinner running in silence
  useEffect(() => {
    if (!busy) return undefined;
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, [busy]);

  const start = async () => {
    setBusy(true);
    setSlow(false);
    const ok = await startDemo();
    setBusy(false);
    if (ok) navigate('/dashboard', { replace: true });
  };

  return (
    <>
      <button type="button" onClick={start} disabled={busy} className={className} aria-busy={busy}>
        {busy && <Spinner size={14} />}
        {busy ? 'Setting up your demo…' : label}
      </button>
      {busy && slow && (
        <p role="status" className={`mt-2 text-[13px] ${hintClassName}`}>
          The server is waking up. The first visit can take up to a minute.
        </p>
      )}
    </>
  );
}
