import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { ArrowDownUp, MapPin, Bike } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useRewards } from '../context/RewardsContext';
import { Field, PageHeader, Spinner } from '../components/ui';
import useFactors from '../lib/useFactors';
import loadLeaflet from '../lib/leaflet';
import { formatKg, formatNumber } from '../lib/format';

const MODES = [
  { type: 'CAR_PETROL', label: 'Petrol car' },
  { type: 'CAR_DIESEL', label: 'Diesel car' },
  { type: 'CAR_ELECTRIC', label: 'Electric car' },
  { type: 'BUS', label: 'Bus' },
  { type: 'TRAIN', label: 'Train or metro' },
  { type: 'WALK', label: 'Cycle or walk' },
];

async function geocode(query) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`, {
    headers: { 'Accept-Language': 'en' },
  });
  let data = await res.json();
  if (!data.length) {
    // Retry without the India filter for places abroad
    data = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`)).json();
  }
  if (!data.length) return null;
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].display_name.split(',').slice(0, 2).join(',') };
}

const RoutePlanner = () => {
  const factors = useFactors();
  const { refreshAfterActivity } = useRewards();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState('BUS');
  const [route, setRoute] = useState(null);
  const [searching, setSearching] = useState(false);
  const [logging, setLogging] = useState(false);
  const [mapError, setMapError] = useState(false);
  const mapEl = useRef(null);
  const map = useRef(null);
  const layers = useRef([]);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapEl.current || map.current) return;
        map.current = L.map(mapEl.current, { zoomControl: true }).setView([22.6, 79.0], 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
        }).addTo(map.current);
      })
      .catch(() => setMapError(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  const factorFor = (type) => (type === 'WALK' ? 0 : factors[type] ?? 0);

  const search = async (e) => {
    e.preventDefault();
    if (!from.trim() || !to.trim()) {
      toast.error('Enter both a starting point and a destination.');
      return;
    }
    setSearching(true);
    try {
      const [a, b] = await Promise.all([geocode(from), geocode(to)]);
      if (!a || !b) {
        toast.error(`We couldn't find "${!a ? from : to}". Try adding the city name.`);
        return;
      }
      const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`);
      const data = await res.json();
      if (data.code !== 'Ok' || !data.routes?.length) {
        toast.error("We couldn't find a road route between those places.");
        return;
      }
      const r = data.routes[0];
      setRoute({ km: Math.round((r.distance / 1000) * 10) / 10, minutes: Math.round(r.duration / 60), from: a.name, to: b.name });

      const L = window.L;
      if (L && map.current) {
        layers.current.forEach((l) => map.current.removeLayer(l));
        const line = L.polyline(
          r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
          { color: '#163A2E', weight: 5, opacity: 0.9 },
        ).addTo(map.current);
        const dot = (p, fill) => L.circleMarker([p.lat, p.lon], { radius: 7, color: '#fff', weight: 2, fillColor: fill, fillOpacity: 1 }).addTo(map.current);
        layers.current = [line, dot(a, '#163A2E').bindTooltip(a.name), dot(b, '#E3A21A').bindTooltip(b.name)];
        map.current.fitBounds(line.getBounds(), { padding: [32, 32] });
      }
    } catch {
      toast.error('Route search is unavailable right now. Try again in a moment.');
    } finally {
      setSearching(false);
    }
  };

  const logTrip = async () => {
    setLogging(true);
    try {
      await api.post('/api/activities', { category: 'TRANSPORT', activityType: mode, quantity: route.km, unit: 'km' });
      toast.success(`Saved: ${formatNumber(route.km)} km by ${MODES.find((m) => m.type === mode).label.toLowerCase()}`);
      refreshAfterActivity();
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't save this trip."));
    } finally {
      setLogging(false);
    }
  };

  const options = route
    ? MODES.map((m) => ({ ...m, kg: route.km * factorFor(m.type) })).sort((x, y) => y.kg - x.kg)
    : [];
  const maxKg = options[0]?.kg || 1;
  const selected = options.find((o) => o.type === mode);
  const petrol = options.find((o) => o.type === 'CAR_PETROL');

  return (
    <>
      <PageHeader backTo="/dashboard" title="Route planner" description="Compare the footprint of different ways to make a trip, then log the one you take." />

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <form onSubmit={search} className="panel panel-pad space-y-4">
            <Field label="From" htmlFor="from">
              <input id="from" className="input" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="e.g. Andheri, Mumbai" />
            </Field>
            <div className="-my-2 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setFrom(to);
                  setTo(from);
                }}
                className="rounded-full border border-line bg-white p-1.5 text-muted hover:text-ink"
                aria-label="Swap start and destination"
              >
                <ArrowDownUp size={14} />
              </button>
            </div>
            <Field label="To" htmlFor="to">
              <input id="to" className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="e.g. Bandra Kurla Complex" />
            </Field>
            <button type="submit" className="btn-primary w-full" disabled={searching}>
              {searching && <Spinner size={14} className="border-white/40 border-t-white" />}
              {searching ? 'Finding route…' : 'Find route'}
            </button>
          </form>

          {route && (
            <section className="panel panel-pad">
              <p className="text-sm text-muted">By road</p>
              <p className="num font-display text-3xl font-semibold text-ink">{formatNumber(route.km)} km</p>
              <p className="text-sm text-muted">About {route.minutes >= 60 ? `${Math.floor(route.minutes / 60)} h ${route.minutes % 60} min` : `${route.minutes} min`} by car</p>

              <fieldset className="mt-5">
                <legend className="field-label">How will you travel?</legend>
                <ul className="space-y-2.5">
                  {options.map((o) => (
                    <li key={o.type}>
                      <label className={`block cursor-pointer rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-canopy-300 ${mode === o.type ? 'border-canopy-500 bg-canopy-50' : 'border-line hover:border-canopy-200'}`}>
                        <input type="radio" name="mode" className="sr-only" checked={mode === o.type} onChange={() => setMode(o.type)} />
                        <span className="flex justify-between text-sm">
                          <span className="font-medium text-ink">{o.label}</span>
                          <span className="num font-semibold text-ink">{formatKg(o.kg)}</span>
                        </span>
                        <span className="mt-1.5 block h-1.5 rounded-full bg-mist">
                          <span className="block h-full rounded-full bg-canopy-400" style={{ width: `${Math.max(2, (o.kg / maxKg) * 100)}%` }} />
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>

              {selected && petrol && selected.type !== 'CAR_PETROL' && petrol.kg - selected.kg > 0 && (
                <p className="mt-4 text-sm text-leaf">
                  {formatKg(petrol.kg - selected.kg)} less than driving a petrol car.
                </p>
              )}

              {mode === 'WALK' ? (
                <p className="mt-4 flex items-center gap-2 text-sm text-muted">
                  <Bike size={16} /> Cycling and walking are zero-emission, so there's nothing to log.
                </p>
              ) : (
                <button type="button" className="btn-primary mt-5 w-full" onClick={logTrip} disabled={logging}>
                  {logging && <Spinner size={14} className="border-white/40 border-t-white" />}
                  Log this trip
                </button>
              )}
            </section>
          )}
        </div>

        <section className="panel overflow-hidden">
          {route && (
            <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm">
              <MapPin size={15} className="text-canopy-500" />
              <span className="truncate text-body">
                {route.from} <span className="text-muted">to</span> {route.to}
              </span>
            </div>
          )}
          <div className="relative">
            <div ref={mapEl} className="h-[420px] w-full lg:h-[560px]" />
            {mapError && (
              <div className="absolute inset-0 flex items-center justify-center bg-mist text-sm text-muted">The map couldn't load. Route comparison still works.</div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};

export default RoutePlanner;
