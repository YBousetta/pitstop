// Garage visits and oil changes: what an entry contains, when the next oil change is due.
// Pure functions. Entries saved by earlier builds only have a title and a line of text, so they are
// converted here when read; the stored copy is left as it was until the person edits it.
import { JOB, REPAIR_JOBS, WASH_PICKS } from './catalog.js';
import { daysBetween, fmt, fdS } from './util.js';

export const OIL_KM = 10000; // the next oil change is always this far after the last
export const FILTERS = ['oilf', 'airf', 'fuelf', 'cabf'];
export const OIL_PARTS = ['oil', ...FILTERS];
export const oilOrder = (type) => ['oil', 'oilf', 'airf', ...(type === 'complet' ? ['fuelf', 'cabf'] : [])];
export const otherType = (t) => (t === 'complet' ? 'normal' : 'complet');
export const typeName = (t) => (t === 'complet' ? 'Complet' : 'Normal');

const idByName = (name) => Object.keys(JOB).find((id) => !JOB[id].custom && JOB[id].n === name);

// The jobs, oil type and garage of a Service or Repairs entry (null for other entries).
export function asVisit(r) {
  if (!r || (r.kind !== 'Service' && r.kind !== 'Repairs')) return null;
  if (Array.isArray(r.order)) return { order: r.order, jobs: r.jobs || {}, oil: r.oil || '', garage: r.garage || '' };
  const order = [];
  const jobs = {};
  const loose = [];
  for (const name of r.fixId ? [] : String(r.title || '').split(', ').filter(Boolean)) {
    const id = idByName(name);
    if (id && id !== 'repair') {
      order.push(id);
      jobs[id] = {};
    } else loose.push(name);
  }
  if (r.fixId || loose.length || !order.length) {
    order.push('repair');
    jobs.repair = { what: r.fixId || !loose.length ? r.title || '' : loose.join(', ') };
  }
  const oil = order.includes('oil') ? (jobs.fuelf && jobs.cabf ? 'complet' : 'normal') : '';
  const where = String(r.meta || '').split(' · ').slice(1).join(' · ');
  return { order, jobs, oil, garage: ['Garage', 'From your fix list'].includes(where) ? '' : where };
}

// The last oil change: the one entered by hand in setup or car details, or a later logged one.
// Entries made before a hand correction are ignored, so the correction sticks. Entries from earlier
// builds (no createdAt) already moved the saved value when they were logged; they only tell its type.
export function lastOil(car, records = []) {
  const since = car.oilSetAt || 1;
  let best = { km: car.oilAt || 0, type: car.oilType || 'normal', id: null };
  for (const r of records) {
    const v = asVisit(r);
    if (!v?.oil || !r.km) continue;
    if (r.createdAt ? r.createdAt < since : !!car.oilSetAt || r.km !== car.oilAt) continue;
    if (r.km > best.km || (r.km === best.km && !best.id)) best = { km: r.km, type: v.oil, id: r.id };
  }
  return best;
}

// "Oil change, complet + 1 more", "Brake pads + Brake fluid", "Brake pads + 2 more"
export function visitTitle(order, type = '') {
  if (order.includes('oil')) {
    const more = order.filter((id) => !OIL_PARTS.includes(id)).length;
    return `Oil change${type ? `, ${type}` : ''}${more ? ` + ${more} more` : ''}`;
  }
  const names = order.map((id) => JOB[id]?.n || id);
  return names.length > 2 ? `${names[0]} + ${names.length - 1} more` : names.join(' + ');
}

export const visitKind = (order) => (order.every((id) => REPAIR_JOBS.includes(id)) ? 'Repairs' : 'Service');

// Entries from earlier builds were titled after everything in them; show those in today's words.
export function entryTitle(r) {
  if (r.kind === 'Fuel') return 'Fill-up';
  if (r.kind === 'Yearly') return String(r.title).split(' · ')[0];
  if (r.kind === 'Wash') return 'Car wash';
  if (Array.isArray(r.order) || r.fixId) return r.title;
  const v = asVisit(r);
  return v.order.length === 1 && v.order[0] === 'repair' ? r.title : visitTitle(v.order);
}

export const washName = (type) => (type === 'full' ? 'Interior + exterior' : 'Exterior');

// The Costs category of an entry. "Other" payments (fines, parking) have their own.
export const costCat = (r) => (r.kind === 'Yearly' && r.type === 'other' ? 'Other' : r.kind);

const brandName = (b) => (b === 'TotalEnergies' ? 'Total' : b === 'Other' ? '' : b);

// The grey line under an entry in Costs.
export function recordMeta(r, fill, today) {
  const p = [r.date === today ? 'Today' : fdS(r.date)];
  if (r.kind === 'Fuel') {
    if (fill) p.push(`${fmt(fill.l, 1)} L`, brandName(fill.brand));
    else p.push(r.meta);
  } else if (r.kind === 'Yearly') {
    p.push(r.who);
  } else if (r.kind === 'Wash') {
    p.push(washName(r.wash));
  } else {
    const v = asVisit(r);
    if (r.fixId) p.push('From your fix list');
    else {
      if (v?.oil) p.push(typeName(v.oil));
      if (r.km) p.push(`${fmt(r.km)} km`);
      if (v && !v.oil) p.push(v.garage);
    }
  }
  return p.filter(Boolean).join(' · ');
}

// The four amounts used most (the newest wins a tie), low to high; gaps are filled with the usual ones.
function topAmounts(entries, amountOf, fill) {
  const score = {};
  [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((e, i) => {
    const a = amountOf(e);
    if (a > 0) score[a] = (score[a] || 0) + 1 + i / 100000;
  });
  return Object.keys(score)
    .map(Number)
    .sort((a, b) => score[b] - score[a])
    .slice(0, 4)
    .concat(fill.filter((a) => !score[a]))
    .slice(0, 4)
    .sort((a, b) => a - b);
}
export const quickAmounts = (fills) => topAmounts(fills, (f) => Math.round((f.mad || 0) / 10) * 10, [200, 100, 300, 400]);
export const washAmounts = (records) => topAmounts(records.filter((r) => r.kind === 'Wash'), (r) => Math.round(r.cost || 0), WASH_PICKS);

// Where the odometer probably is now: last entry plus the daily average, to the nearest 10 km.
export function kmEstimate(km, perDay, lastDate, today) {
  const age = lastDate ? Math.max(0, daysBetween(lastDate, today)) : 0;
  const est = age > 0 && perDay ? Math.max(km, Math.round((km + perDay * age) / 10) * 10) : km;
  return { age, est, estimated: age > 0 && !!perDay };
}

export const agoText = (days) => (days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);
