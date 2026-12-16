const numberFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatNumber(value, digits = 1) {
  const n = Number(value) || 0;
  if (digits === 0) return intFmt.format(n);
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n);
}

/** "12.4 kg", "1,240 kg", "1.2 t" */
export function formatKg(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 10000) return `${numberFmt.format(n / 1000)} t`;
  if (Math.abs(n) >= 100) return `${intFmt.format(n)} kg`;
  return `${numberFmt.format(n)} kg`;
}

export function formatPoints(value) {
  return intFmt.format(Number(value) || 0);
}

export function formatDate(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', opts);
}

export function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

/** "Today", "Yesterday" or "Mon 14 Dec" */
export function dayLabel(value) {
  const d = new Date(value);
  const today = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function plural(n, one, many = `${one}s`) {
  return `${formatNumber(n, 0)} ${Number(n) === 1 ? one : many}`;
}

export function initials(name = '') {
  return name.trim().slice(0, 2).toUpperCase() || 'U';
}

/** "1 meal", "2 meals", "12.5 km": singularises plural units when the quantity is exactly one. */
export function formatQuantity(quantity, unit = '') {
  const n = Number(quantity);
  const u = n === 1 && /[^s]s$/.test(unit) ? unit.slice(0, -1) : unit;
  return `${formatNumber(n)} ${u}`.trim();
}
