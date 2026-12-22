// The numbers behind the screens. Pure functions: easy to test, no DOM.
import { WASH_EVERY } from './catalog.js';
import { addDays, addMonths, daysBetween, fd, fMonthYear, fmt, intOf, parseISO, toISO } from './util.js';
import { OIL_KM, costCat, lastOil, otherType } from './visits.js';

export const LEAD_DAYS = { '1 week': 7, '2 weeks': 14, '30 days': 30 };
export const leadDays = (lead) => LEAD_DAYS[lead] || 30;
export const leadKmN = (s) => intOf(s) || 1500;

// ---------- oil ----------

// The next oil change is 10,000 km after the last one, of the other type (normal, then complet).
export function oilState(car, records = []) {
  const last = lastOil(car, records);
  const due = last.km + OIL_KM;
  const raw = due - car.km;
  const overdue = raw <= 0;
  const left = Math.max(0, raw);
  return { due, overdue, left, over: Math.max(0, -raw), pct: Math.min(1, left / OIL_KM), type: otherType(last.type), lastKm: last.km, lastType: last.type };
}

// ---------- driving ----------

// Average km per day from dated odometer readings. Needs at least a week of history.
export function kmPerDay(readings, today) {
  const recent = readings.filter((r) => daysBetween(r.date, today) <= 150);
  const list = recent.length >= 2 ? recent : readings;
  if (list.length < 2) return null;
  const a = list[0];
  const z = list[list.length - 1];
  const span = daysBetween(a.date, z.date);
  if (span < 7 || z.km <= a.km) return null;
  return Math.max(1, Math.round((z.km - a.km) / span));
}

// L/100 km: litres add up over every fill-up until the mileage moves, then are divided by that distance.
// The average covers the last five such results.
export function fuelStats(fills) {
  const pairs = [];
  let litres = 0;
  for (let i = 1; i < fills.length; i++) {
    litres += fills[i].l || 0;
    const d = fills[i].km - fills[i - 1].km;
    if (d > 0) {
      if (litres > 0) pairs.push((litres / d) * 100);
      litres = 0;
    }
  }
  const recent = pairs.slice(-5);
  const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  return { avg, recent, count: pairs.length };
}

export const monthTotal = (fills, today) => {
  const ym = today.slice(0, 7);
  return fills.filter((f) => f.date.slice(0, 7) === ym).reduce((a, f) => a + (f.mad || 0), 0);
};

// "in about 3 weeks" / "in about 5 days"
export function whenIn(km, perDay) {
  if (!perDay) return '';
  const days = Math.max(1, Math.round(km / perDay));
  const weeks = Math.round(km / perDay / 7);
  return weeks <= 1 ? `${days} ${days === 1 ? 'day' : 'days'}` : `${weeks} weeks`;
}

// ---------- car wash ----------

export const washDueDate = (date, every) => (every === '2w' ? addDays(date, 14) : addMonths(date, every === '2m' ? 2 : 1));

// Where the car stands: dusty by default, foamy on the day of a wash, muddy when late.
export function washState(car, records, today) {
  const on = car.washOn !== false;
  const every = WASH_EVERY.some((e) => e[0] === car.washEvery) ? car.washEvery : '1m';
  const everyText = WASH_EVERY.find((e) => e[0] === every)[2];
  const last = records.filter((r) => r.kind === 'Wash').reduce((a, r) => (!a || r.date > a.date ? r : a), null);
  if (!last) return { on, every, everyText, last: null, due: '', age: 0, left: 0, late: false, now: false, dirt: 0.6, foam: false };
  const due = washDueDate(last.date, every);
  const age = Math.max(0, daysBetween(last.date, today));
  const left = daysBetween(today, due);
  const late = on && left < 0;
  const span = Math.max(1, daysBetween(last.date, due));
  const dirt = age === 0 ? 0 : late ? 1 : 0.2 + 0.6 * Math.min(1, age / span);
  return { on, every, everyText, last, due, age, left, late, now: on && left <= 0, dirt, foam: age === 0 };
}

export const inDays = (n) => (n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

// ---------- yearly papers ----------

// Vignette is due by 31 Jan. A payment made from 1 Nov to 31 Jan covers that year.
export function nextVignette(today, records) {
  const y = parseISO(today).getFullYear();
  let year = today <= `${y}-01-31` ? y : y + 1;
  const paid = (Y) =>
    records.some((r) => r.type === 'vig' && r.date >= `${Y - 1}-11-01` && r.date <= `${Y}-01-31`);
  while (paid(year)) year++;
  return { year, due: `${year}-01-31` };
}

// Time interval typed by a person: "40,000 km or 2 years", "12 months", "30000".
export function parseEvery(text) {
  const t = String(text || '').toLowerCase();
  let km = 0;
  let months = 0;
  const k = t.match(/([\d][\d,.\s]*)\s*(km|k\b)/);
  if (k) {
    const raw = k[1].replace(/[,\s]/g, '');
    km = Math.round(parseFloat(raw) * (k[2] === 'k' && parseFloat(raw) < 1000 ? 1000 : 1)) || 0;
  }
  const y = t.match(/([\d.]+)\s*(years?|yrs?|y\b)/);
  if (y) months += Math.round(parseFloat(y[1]) * 12);
  const m = t.match(/([\d.]+)\s*(months?|mos?\b)/);
  if (m) months += Math.round(parseFloat(m[1]));
  if (!km && !months) {
    const n = intOf(t);
    if (n >= 1000) km = n;
    else if (n > 0) months = n;
  }
  return { km, months };
}

export function everyLabel({ km, months }) {
  const parts = [];
  if (km) parts.push(`${fmt(km)} km`);
  if (months) parts.push(months % 12 === 0 ? `${months / 12} ${months === 12 ? 'year' : 'years'}` : `${months} ${months === 1 ? 'month' : 'months'}`);
  return parts.join(' or ');
}

// ---------- reminders ----------

const DOT = { overdue: 'var(--dbar)', soon: 'var(--wbar)', ok: 'var(--dash)', info: 'var(--if)' };

function dateRow(base, iso, today, win) {
  const days = daysBetween(today, iso);
  const tone = days < 0 ? 'overdue' : days <= win ? 'soon' : 'ok';
  const d = parseISO(iso);
  return {
    ...base,
    tone,
    group: tone === 'ok' ? 'later' : 'soon',
    v: days < 0 ? `${-days} ${-days === 1 ? 'day' : 'days'} over` : days === 0 ? 'Today' : tone === 'soon' ? `${days} ${days === 1 ? 'day' : 'days'}` : fMonthYear(iso),
    dot: DOT[tone],
    vc: tone === 'overdue' ? 'var(--df)' : tone === 'soon' ? 'var(--tx)' : 'var(--mu)',
    mon: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()),
    pill: days < 0 ? `${-days} days over` : days === 0 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'}`,
    date: iso,
  };
}

function kmRow(base, dueKm, km, win) {
  const left = dueKm - km;
  const tone = left <= 0 ? 'overdue' : left <= win ? 'soon' : 'ok';
  return {
    ...base,
    tone,
    group: tone === 'ok' ? 'later' : 'soon',
    v: tone === 'ok' ? `At ${fmt(dueKm)} km` : left <= 0 ? `${fmt(-left)} km over` : `${fmt(left)} km left`,
    dot: DOT[tone],
    vc: tone === 'overdue' ? 'var(--df)' : tone === 'soon' ? 'var(--tx)' : 'var(--mu)',
    mon: 'KM',
    day: dueKm >= 10000 ? `${Math.round(dueKm / 1000)}k` : fmt(dueKm),
    pill: left <= 0 ? `${fmt(-left)} km over` : `${fmt(left)} km`,
    dueKm,
  };
}

const infoRow = (base) => ({ ...base, tone: 'info', group: 'info', r: base.rInfo, v: 'Add', dot: DOT.info, vc: 'var(--ac)' });

// Every reminder the app can show, in one list. `group` is soon | info | later.
export function buildReminders({ car, parts = [], records = [], today, lead = '30 days', leadKm = '1,500 km', perDay = 0 }) {
  if (!car) return [];
  const win = leadDays(lead);
  const winKm = leadKmN(leadKm);
  const rows = [];

  const o = oilState(car, records);
  const oilTone = o.overdue ? 'overdue' : o.left <= winKm ? 'soon' : 'ok';
  rows.push({
    id: 'oil', kind: 'oil', n: `Oil change, ${o.type}`, r: `At ${fmt(o.due)} km`, tone: oilTone,
    group: oilTone === 'ok' ? 'later' : 'soon',
    v: o.overdue ? `${fmt(o.over)} km over` : `in ${fmt(o.left)} km`,
    dot: oilTone === 'overdue' ? DOT.overdue : oilTone === 'soon' ? DOT.soon : 'var(--okd)',
    vc: o.overdue ? 'var(--df)' : 'var(--tx)',
  });
  rows.push({
    id: 'oil-next', kind: 'oil', n: `Oil change, ${o.lastType}`, r: `At ${fmt(o.due + OIL_KM)} km`, tone: 'ok', group: 'later',
    v: `in ${fmt(o.due + OIL_KM - car.km)} km`, dot: DOT.ok, vc: 'var(--mu)',
  });

  const w = washState(car, records, today);
  const washSoon = w.on && !!w.last && w.left <= win;
  rows.push({
    id: 'wash', kind: 'wash', n: 'Car wash', r: w.on ? `Every ${w.everyText}` : 'Reminder off',
    v: !w.on ? 'Off' : w.last ? inDays(w.left) : 'Not yet', tone: washSoon ? 'soon' : 'ok', group: washSoon ? 'soon' : 'later',
    dot: washSoon ? DOT.soon : DOT.ok, vc: washSoon ? 'var(--tx)' : 'var(--mu)', date: w.due, days: washSoon ? w.left : undefined,
  });

  const vg = nextVignette(today, records);
  const vig = dateRow({ id: 'vig', kind: 'vig', n: `Vignette ${vg.year}`, r: 'By 31 Jan' }, vg.due, today, win);
  if (vig.tone === 'ok') vig.v = `in ${daysBetween(today, vg.due)} days`;
  rows.push(vig);

  const papers = [
    ['vt', 'Visite technique', car.vtDate],
    ['ins', 'Insurance', car.insDate],
  ];
  for (const [id, n, iso] of papers) {
    const base = { id, kind: id, n, r: 'Every year', rInfo: 'Date not set' };
    rows.push(iso ? dateRow(base, iso, today, win) : infoRow(base));
  }

  const belt = { id: 'belt', kind: 'belt', n: 'Timing belt kit', rInfo: 'Interval not set' };
  rows.push(
    car.beltEvery
      ? kmRow({ ...belt, r: `Every ${fmt(car.beltEvery)} km` }, (car.beltLast || 0) + car.beltEvery, car.km, winKm)
      : infoRow(belt),
  );

  for (const p of parts) {
    const every = p.label || everyLabel({ km: p.everyKm, months: p.everyMonths });
    const base = { id: p.id, kind: 'part', n: p.n, r: `Every ${every.replace(/^1 (month|year)$/, '$1')}`.trim(), part: p };
    const cands = [];
    if (p.everyKm && p.lastKm != null) cands.push(kmRow(base, p.lastKm + p.everyKm, car.km, winKm));
    if (p.everyMonths && p.lastDate) cands.push(dateRow(base, addMonths(p.lastDate, p.everyMonths), today, win));
    if (!cands.length) {
      rows.push({ ...base, tone: 'ok', group: 'later', v: 'On', dot: DOT.ok, vc: 'var(--mu)' });
    } else {
      const rank = { overdue: 0, soon: 1, ok: 2 };
      cands.sort((a, b) => rank[a.tone] - rank[b.tone]);
      rows.push(cands[0]);
    }
  }
  // Due soon, the nearest first: distances are turned into days with the daily average.
  const daysOf = (r) => {
    if (r.id === 'oil') return o.overdue ? -999 : o.left / (perDay || 40);
    if (r.days != null) return r.days;
    if (r.date) return daysBetween(today, r.date);
    return r.dueKm != null ? (r.dueKm - car.km) / (perDay || 40) : 0;
  };
  return [...rows.filter((r) => r.group === 'soon').sort((a, b) => daysOf(a) - daysOf(b)), ...rows.filter((r) => r.group !== 'soon')];
}

// Setup banner text for reminders that still need information.
export function needsText(rows) {
  const need = rows.filter((r) => r.group === 'info');
  const names = need.map((r) => r.n.toLowerCase());
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.slice(-1) : names[0] || '';
  return {
    count: need.length,
    title: need.length === 1 ? '1 reminder needs info' : `${need.length} reminders need info`,
    sub: list ? list[0].toUpperCase() + list.slice(1) : '',
    ids: need.map((r) => r.id),
  };
}

// ---------- costs ----------

export function costTotals(records, year) {
  const inYear = records.filter((r) => r.date.slice(0, 4) === String(year));
  const by = { Fuel: 0, Service: 0, Repairs: 0, Wash: 0, Yearly: 0, Other: 0 };
  for (const r of inYear) by[costCat(r)] = (by[costCat(r)] || 0) + (r.cost || 0);
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  return { by, total, count: inYear.length };
}

// ---------- scan report ----------

export function parseReport(txt) {
  const re = /\b([PCBU][0-9A-F]{4})\b/g;
  const out = [];
  const at = [];
  let m;
  while ((m = re.exec(txt))) {
    if (!out.some((o) => o.code === m[1])) {
      out.push({ code: m[1] });
      at.push(m.index);
    }
  }
  out.forEach((o, i) => {
    const seg = txt.slice(at[i], i + 1 < at.length ? at[i + 1] : undefined);
    const d = seg.match(/OBDII:\s*(.+)/) || seg.match(/Description:\s*(.+)/);
    const st = seg.match(/Status:\s*(.+)/);
    o.desc = d ? d[1].trim() : 'No description in the report';
    o.status = st ? st[1].trim().slice(0, 28) : '';
  });
  return out;
}

// Live readings a report may include (battery, coolant, engine load).
export function parseReadings(txt) {
  const defs = [
    ['Battery', /battery[^0-9\-\n]*(-?\d+(?:[.,]\d+)?)\s*V/i, (v) => `${v} V`],
    ['Coolant', /coolant[^0-9\-\n]*(-?\d+(?:[.,]\d+)?)\s*°?\s*C/i, (v) => `${v} °C`],
    ['Engine load', /(?:engine\s+)?load[^0-9\-\n]*(\d+(?:[.,]\d+)?)\s*%/i, (v) => `${v}%`],
  ];
  const out = [];
  for (const [n, re, f] of defs) {
    const m = String(txt).match(re);
    if (m) out.push({ n, v: f(m[1].replace(',', '.')) });
  }
  return out;
}

export { addDays, toISO, fd };
