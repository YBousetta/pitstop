// Diesel pump prices in Morocco (MAD per litre, national average).
// Morocco has no free public price feed, so the app ships the published prices. They are revised on the
// 1st and the 16th of each month: add one line here after each revision, newest first.
// Sources: Medias24, Le Brief, Finances News Hebdo, Auto Trends (Casablanca averages; stations differ by about 0.2 to 0.5).
export const DIESEL = [
  ['2026-12-16', 14.98],
  ['2026-12-01', 15.5],
  ['2026-11-16', 16.2],
  ['2026-11-01', 16.4],
  ['2026-10-16', 15.9],
  ['2026-10-01', 16.1],
  ['2026-09-16', 15.3],
];

// Next revision day after an effective date (the 1st goes to the 16th, the 16th to the 1st of next month).
export function nextRevision(since) {
  const [y, m, d] = since.split('-').map(Number);
  if (d < 16) return `${y}-${String(m).padStart(2, '0')}-16`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-01`;
}

// The official price in force on a date. Dates before the first known price use the first one, marked approximate.
export function dieselOn(date, table = DIESEL) {
  const hit = table.find(([d]) => d <= date);
  const row = hit || table[table.length - 1];
  const since = row[0];
  return { v: row[1], since, approx: !hit, stale: !!hit && date >= nextRevision(since) && hit === table[0] };
}

// The price to use for a fill-up: a price the person typed at this station since the current official price took effect, else the official one.
export function dieselFor(date, brand, prices = {}, table = DIESEL) {
  const o = dieselOn(date, table);
  const own = prices?.[brand];
  if (own && typeof own === 'object' && own.v > 0 && own.date >= o.since && own.date <= date) return { ...o, v: own.v, own: true };
  return { ...o, own: false };
}
