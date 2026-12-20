// Small helpers shared by every module: formatting, dates, ids.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// 12345.6 -> "12,346" (or with d decimals). Always en-US so the grouping matches the design.
export const fmt = (n, d = 0) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// Reads what a person typed: "1,500", "15.20", "15,20 MAD" -> a number (NaN when empty).
export const num = (v) => parseFloat(String(v ?? '').replace(/,/g, '.').replace(/[^0-9.]/g, ''));
// Whole number from text with grouping: "128,800 km" -> 128800 (0 when empty).
export const intOf = (v) => parseInt(String(v ?? '').replace(/[^0-9]/g, ''), 10) || 0;

const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export const parseISO = (iso) => {
  const p = String(iso || '').split('-').map(Number);
  return p.length === 3 && p.every((n) => !isNaN(n)) ? new Date(p[0], p[1] - 1, p[2]) : null;
};
export const isISO = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && !!parseISO(iso);
export const dayNo = (iso) => Math.round(Date.UTC(...isoParts(iso)) / 86400000);
const isoParts = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m - 1, d];
};
export const daysBetween = (a, b) => dayNo(b) - dayNo(a);
export const addDays = (iso, n) => toISO(new Date(...isoParts(iso).map((v, i) => (i === 2 ? v + n : v))));
export const addMonths = (iso, n) => {
  const [y, m, d] = isoParts(iso);
  const t = new Date(y, m + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d, last));
  return toISO(t);
};

// "18 Dec" and "18 Dec 2026"
export const fdS = (iso) => {
  const d = parseISO(iso);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : '';
};
export const fd = (iso) => {
  const d = parseISO(iso);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
};
export const fMonthYear = (iso) => {
  const d = parseISO(iso);
  return d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
};
// "Today", "Yesterday" or "18 Dec"
export const fdRel = (iso, today = todayISO()) => {
  const n = daysBetween(iso, today);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : fdS(iso);
};

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many || one + 's'}`;
}
