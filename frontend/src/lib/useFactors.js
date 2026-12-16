import { useEffect, useState } from 'react';
import api from '../services/api';
import { FALLBACK_FACTORS } from './activities';

let cache = null;
let inflight = null;

/** Emission factors (kg CO₂e per unit) from the API, falling back to seed values offline. */
export default function useFactors() {
  const [factors, setFactors] = useState(cache ?? FALLBACK_FACTORS);

  useEffect(() => {
    if (cache) return;
    inflight ??= api
      .get('/api/emission-factors')
      .then((res) => {
        cache = { ...FALLBACK_FACTORS, ...(res.data?.data ?? {}) };
        return cache;
      })
      .catch(() => FALLBACK_FACTORS);
    let alive = true;
    inflight.then((f) => alive && setFactors(f));
    return () => {
      alive = false;
    };
  }, []);

  return factors;
}
