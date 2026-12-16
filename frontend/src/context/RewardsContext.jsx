import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../services/api';

const RewardsContext = createContext({ summary: null, loading: true, refresh: () => {}, refreshAfterActivity: () => {} });

export function RewardsProvider({ children }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const earnedRef = useRef(null);

  const refresh = useCallback(async ({ announce = false } = {}) => {
    try {
      const res = await api.get('/api/rewards/summary');
      const next = res.data?.data;
      if (!next) return null;

      if (announce && earnedRef.current) {
        const fresh = (next.recentBadges ?? []).filter((b) => !earnedRef.current.has(b.id));
        fresh.forEach((b) => toast.success(`Badge earned: ${b.name} (+${b.points} points)`, { autoClose: 5000 }));
      }
      earnedRef.current = new Set((next.recentBadges ?? []).map((b) => b.id));
      setSummary(next);
      return next;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /** Badges and goals are evaluated just after an activity is saved, so check twice. */
  const refreshAfterActivity = useCallback(() => {
    refresh({ announce: true });
    setTimeout(() => refresh({ announce: true }), 2500);
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <RewardsContext.Provider value={{ summary, loading, refresh, refreshAfterActivity }}>{children}</RewardsContext.Provider>
  );
}

export const useRewards = () => useContext(RewardsContext);
