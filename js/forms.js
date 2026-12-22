// The three entry forms (service, payment, fill-up): fresh values, unfinished copies, saving and deleting.
// No DOM here, so every save can be tested on its own.
import {
  store, car as getCar, records, parts as allParts, readings, saveCar, setKm, patchFix, addFill, removeFill, addRecord,
  replaceRecord, removeRecord, removeReading, savePart, removePart, services, saveService, removeService, transaction,
} from './store.js';
import { JOB, JOBS, PAY_FIELDS } from './catalog.js';
import { asVisit, oilOrder, visitTitle, visitKind, entryTitle, OIL_PARTS } from './visits.js';
import { dieselFor } from './fuelprices.js';
import { num, intOf, isISO, todayISO, uid, slug, fmt } from './util.js';

const text = (v) => String(v ?? '').trim();
export const money = (v) => {
  const n = num(v);
  return isNaN(n) ? 0 : n;
};
const find = (id) => store.data.records[id];
const fail = (err, field) => ({ err, field });

// ---------------------------------------------------------------- service

export function jobData(id) {
  const c = getCar();
  const j = JOB[id];
  const every = id === 'belt' ? c.beltEvery || 0 : id === 'oil' ? 0 : j.every;
  return { spec: '', qty: '', brand: '', size: '', what: '', warranty: '', axle: 'Front', remOn: every > 0, every: every ? fmt(every) : '', unit: j.unit };
}

const svcBase = () => ({ editId: null, order: [], data: {}, type: '', garage: '', paid: '', date: todayISO(), km: fmt(getCar().km), ticks: {}, receipt: null, fromDraft: false, repeated: false, rcptDone: false, initial: '' });

export const snapSvc = (s) => JSON.stringify([s.order, s.data, s.type, s.garage, s.paid, s.date, s.km, Object.keys(s.ticks).filter((k) => s.ticks[k])]);

export function oilForm(type) {
  const s = svcBase();
  s.type = type;
  s.order = oilOrder(type);
  s.order.forEach((id) => (s.data[id] = jobData(id)));
  s.initial = snapSvc(s);
  return s;
}
export function emptyForm() {
  const s = svcBase();
  s.initial = snapSvc(s);
  return s;
}
export function editSvcForm(id) {
  const r = find(id);
  const v = asVisit(r);
  if (!v) return null;
  const s = svcBase();
  Object.assign(s, { editId: id, order: [...v.order], type: v.oil, garage: v.garage, paid: r.cost ? String(r.cost) : '', date: r.date, km: r.km ? fmt(r.km) : '' });
  v.order.forEach((j) => (s.data[j] = { ...jobData(j), remOn: false, ...v.jobs[j] }));
  return s;
}
export const isOil = (s) => !!s.data.oil;

// Switch between normal and complet, keeping any other work on the same visit.
export function setOilType(s, type) {
  const others = s.order.filter((id) => !OIL_PARTS.includes(id));
  const data = {};
  const order = [...oilOrder(type), ...others];
  order.forEach((id) => (data[id] = s.data[id] || jobData(id)));
  Object.assign(s, { type, order, data, paid: s.repeated ? '' : s.paid, repeated: false });
}
export function toggleJob(s, id) {
  if (s.data[id]) {
    s.order = s.order.filter((x) => x !== id);
    delete s.data[id];
    return;
  }
  s.data[id] = jobData(id);
  s.order.push(id);
  if (OIL_PARTS.includes(id)) s.order.sort((a, b) => (OIL_PARTS.indexOf(a) + 1 || 99) - (OIL_PARTS.indexOf(b) + 1 || 99));
}

// The last priced visit of the same kind: same oil type, or for other services the same first job.
export function lastSame(s) {
  if (!s.order.length || s.editId) return null;
  for (const r of records()) {
    const v = asVisit(r);
    if (!v || !r.cost || r.fixId) continue;
    if (isOil(s) ? v.oil === s.type : !v.oil && v.order.includes(s.order[0])) return { cost: r.cost, garage: v.garage };
  }
  return null;
}

// Lower the odometer again when the entry that raised it is corrected or deleted.
function unraise(old, to) {
  if (!old?.km || old.raisedFrom == null || getCar().km !== old.km) return false;
  if (records().some((r) => r.id !== old.id && r.km >= old.km)) return false;
  for (const r of readings()) if (r.km === old.km && r.date === old.date) removeReading(r.id);
  saveCar({ km: Math.max(old.raisedFrom, to || 0) });
  return true;
}

function setReminders(s, km, old) {
  let count = 0;
  const c = getCar();
  const newer = (lastKm) => lastKm == null || km >= lastKm || (old && lastKm === old.km);
  for (const id of s.order) {
    if (id === 'oil') continue;
    const d = s.data[id];
    const every = intOf(d.every);
    if (id === 'belt') {
      if (newer(c.beltLast || null)) {
        const patch = { beltLast: km };
        if (d.remOn && every && d.unit === 'km') patch.beltEvery = every;
        saveCar(patch);
      }
      if (d.remOn && every) count++;
      continue;
    }
    const name = id === 'tires' ? 'Tires' : JOB[id].n;
    // own services are keyed by their id: a name in Arabic or with accents has no usable slug
    const pid = JOB[id].custom ? id : slug(name);
    const cur = allParts().find((p) => p.id === pid);
    const inOil = isOil(s) && OIL_PARTS.includes(id); // the oil change has its own reminder
    if (!inOil && d.remOn && every) {
      if (!cur || newer(cur.lastKm)) savePart({ id: pid, n: name, everyKm: d.unit === 'km' ? every : 0, everyMonths: d.unit === 'months' ? every : 0, lastKm: km, lastDate: s.date });
      count++;
    } else if (cur && newer(cur.lastKm)) {
      savePart({ ...cur, lastKm: km, lastDate: s.date });
    }
  }
  return count;
}

export function saveVisit(s) {
  const c = getCar();
  if (!s.order.length) return fail('Add what was done first');
  if (!isISO(s.date)) return fail('Pick a valid date');
  const km = intOf(s.km) || c.km;
  const old = s.editId ? find(s.editId) : null;
  const id = s.editId || uid('c_');
  const oil = isOil(s) ? s.type : '';
  const what = s.order.length === 1 && s.order[0] === 'repair' ? text(s.data.repair.what) : '';
  let reminders = 0;
  const undo = transaction(() => {
    // An entry from an earlier build that set the saved "last oil change" keeps that value in step.
    if (old && !old.order && asVisit(old)?.oil && oil && c.oilAt === old.km) saveCar({ oilAt: km, oilType: oil });
    const lowered = old && km < old.km && unraise(old, km);
    const before = getCar().km;
    const raisedFrom = km > before ? before : km === before && !lowered ? old?.raisedFrom : undefined;
    replaceRecord({
      id, kind: visitKind(s.order), date: s.date, km, cost: money(s.paid), title: what || visitTitle(s.order),
      order: [...s.order], jobs: s.data, oil, garage: text(s.garage), fixId: old?.fixId,
      createdAt: old ? old.createdAt : Date.now(), receipt: !!s.receipt || !!old?.receipt, raisedFrom,
    });
    reminders = setReminders(s, km, old);
    setKm(km, s.date);
    Object.keys(s.ticks).filter((k) => s.ticks[k]).forEach((fid) => patchFix(fid, { done: true, fixedOn: s.date }));
  });
  return { id, undo, oil, reminders };
}

// ---------------------------------------------------------------- payment

export const payDirty = (p) => !!p.receipt || !!(text(p.f.amt) || text(p.f.who) || text(p.f.what) || p.f.until);
// Anything filled in that would be lost. A fresh form compares against how it opened.
export const svcDirty = (s) => !!s.receipt || (s.fromDraft ? !!(s.order.length || text(s.paid) || text(s.garage)) : snapSvc(s) !== s.initial);
export const blankPayFields = () => ({ paid: todayISO(), amt: '', who: '', until: '', what: '' });

export function payForm(type = 'ins') {
  return { editId: null, type, f: blankPayFields(), rem: true, lead: '2 weeks', err: '', receipt: null, fromDraft: false, rcptDone: false };
}
export function editPayForm(id) {
  const r = find(id);
  if (!r || r.kind !== 'Yearly') return null;
  const named = String(r.title || '').split(' · ').slice(1).join(' · ');
  const p = payForm(r.type || 'other');
  p.editId = id;
  p.f = { paid: r.date, amt: r.cost ? String(r.cost) : '', who: r.who ?? named, until: r.until || '', what: r.what ?? (r.type === 'other' ? r.title : '') };
  return p;
}

const PAPER_DATE = { ins: 'insDate', vt: 'vtDate' };

// Take back the date a payment put on the car, using the newest other payment of that kind.
function dropPaperDate(old) {
  const key = PAPER_DATE[old?.type];
  if (!key || !old.until || getCar()[key] !== old.until) return;
  const other = records().find((r) => r.id !== old.id && r.type === old.type && r.until);
  saveCar({ [key]: other?.until || old.prevUntil || '' });
}

export function savePayment(p) {
  const f = p.f;
  const amt = money(f.amt);
  if (!(amt > 0)) return fail('Add the amount you paid');
  if (!isISO(f.paid)) return fail('Pick the date you paid');
  if ((p.type === 'ins' || p.type === 'vt') && !isISO(f.until)) return fail(p.type === 'ins' ? 'Add the date the policy ends' : 'Add the date of the next one');
  if (p.type === 'other' && !text(f.what)) return fail('Add what it was for');
  const old = p.editId ? find(p.editId) : null;
  const id = p.editId || uid('c_');
  const title = { ins: 'Insurance', vig: 'Vignette', vt: 'Visite technique', other: text(f.what) }[p.type];
  const uses = PAY_FIELDS[p.type].map((x) => x[0]);
  const until = uses.includes('until') ? f.until : '';
  const key = PAPER_DATE[p.type];
  const undo = transaction(() => {
    let prevUntil = old?.prevUntil || '';
    if (old && old.type !== p.type) {
      dropPaperDate(old);
      prevUntil = '';
    }
    const current = key ? getCar()[key] : '';
    if (key && (!old || old.type !== p.type)) prevUntil = current || '';
    replaceRecord({
      id, kind: 'Yearly', type: p.type, date: f.paid, cost: amt, title, who: p.type === 'ins' ? text(f.who) : '', what: p.type === 'other' ? text(f.what) : '',
      until, prevUntil, createdAt: old?.createdAt || Date.now(), receipt: !!p.receipt || !!old?.receipt,
    });
    if (key && (!old || old.type !== p.type || current === old.until || until > current)) saveCar({ [key]: until });
  });
  return { id, undo };
}

// ---------------------------------------------------------------- fill-up

export const fuelDirty = (f) => !!text(f.mad) || !!f.receipt;

export function fuelForm() {
  return { editId: null, mad: '', brand: getCar().lastBrand || 'Afriquia', date: todayISO(), price: '', typed: false, more: false, err: '', receipt: null, fromDraft: false, rcptDone: false };
}
export function editFuelForm(id) {
  const r = find(id);
  if (!r || r.kind !== 'Fuel') return null;
  const fill = store.data.fills[r.fillId];
  return { ...fuelForm(), editId: id, mad: String(r.cost), brand: fill?.brand || 'Other', date: r.date, price: fill?.price ? fill.price.toFixed(2) : '', typed: true, more: true };
}

export function saveFill(f) {
  const c = getCar();
  const mad = money(f.mad);
  if (!(mad > 0)) return fail('Add the amount you paid');
  if (!isISO(f.date)) return fail('Pick a valid date');
  const typed = f.typed && text(f.price) ? money(f.price) : 0;
  if (f.typed && text(f.price) && !(typed > 0)) return fail('That price does not look right', 'price');
  const price = typed || dieselFor(f.date, f.brand, c.prices).v;
  const l = Math.round((mad / price) * 100) / 100;
  const title = 'Fill-up';
  if (f.editId) {
    const old = find(f.editId);
    const undo = transaction(() => {
      const fill = store.data.fills[old.fillId];
      addFill({ km: old.km ?? c.km, ...fill, id: old.fillId || 'f_' + old.id, date: f.date, mad, l, price, brand: f.brand });
      replaceRecord({ ...old, date: f.date, cost: mad, title, meta: '', fillId: old.fillId || 'f_' + old.id });
    });
    return { id: old.id, undo, l, brand: f.brand };
  }
  const id = uid('f_');
  const undo = transaction(() => {
    // no odometer question here: the fill-up is stamped with the mileage the app has now
    addFill({ id, date: f.date, mad, l, price, brand: f.brand, km: c.km });
    addRecord({ id: 'c_' + id, kind: 'Fuel', date: f.date, cost: mad, title, km: c.km, fillId: id, createdAt: Date.now() });
    saveCar({ prices: typed ? { ...(c.prices || {}), [f.brand]: { v: typed, date: f.date } } : c.prices || {}, lastBrand: f.brand });
  });
  return { id: 'c_' + id, undo, l, brand: f.brand };
}

// ---------------------------------------------------------------- car wash

export function washForm() {
  const last = records().find((r) => r.kind === 'Wash');
  return { editId: null, type: last?.wash || 'ext', mad: '', date: todayISO(), err: '' };
}
export function editWashForm(id) {
  const r = find(id);
  if (!r || r.kind !== 'Wash') return null;
  return { editId: id, type: r.wash || 'ext', mad: r.cost ? String(r.cost) : '', date: r.date, err: '' };
}
export function saveWash(w) {
  if (!isISO(w.date)) return fail('Pick a valid date');
  const old = w.editId ? find(w.editId) : null;
  const id = w.editId || uid('c_');
  const undo = transaction(() =>
    replaceRecord({ id, kind: 'Wash', date: w.date, cost: money(w.mad), title: 'Car wash', wash: w.type, createdAt: old?.createdAt || Date.now() }),
  );
  return { id, undo };
}

// ---------------------------------------------------------------- own services

export function serviceForm(id, name = '') {
  const s = id ? store.data.services[id] : null;
  if (!s) return { id: null, n: name.trim(), remOn: false, every: '', unit: 'months', err: '' };
  return { id, n: s.n, remOn: !!s.remOn, every: s.every ? String(s.every) : '', unit: s.unit || 'months', err: '' };
}

const BUILT_IN = () => [...JOBS.flatMap((g) => g[1].map((j) => j[1])), 'Tires', 'Timing belt'];

// Adds or changes one of the person's services. Its reminder, if one is running, follows the change.
export function saveOwnService(f) {
  const n = text(f.n);
  const every = intOf(f.every);
  if (!n) return fail('Add a name');
  const low = n.toLowerCase();
  if (low === 'car wash') return fail('Car wash is in the Add menu');
  if ([...BUILT_IN(), ...services().filter((s) => s.id !== f.id).map((s) => s.n)].some((x) => x.toLowerCase() === low)) return fail(`You already have ${n}`);
  if (f.remOn && !every) return fail('Add how often');
  const id = f.id || uid('m_');
  const undo = transaction(() => {
    saveService({ id, n, remOn: f.remOn, every, unit: f.unit, at: store.data.services[id]?.at || Date.now() });
    const part = allParts().find((p) => p.id === id);
    if (!part) return;
    if (!f.remOn) removePart(id);
    else savePart({ ...part, n, everyKm: f.unit === 'km' ? every : 0, everyMonths: f.unit === 'months' ? every : 0 });
  });
  return { id, undo };
}

export function deleteOwnService(id) {
  return transaction(() => {
    removeService(id);
    if (allParts().some((p) => p.id === id)) removePart(id);
  });
}

// ---------------------------------------------------------------- delete

// An entry from an earlier build that set the saved "last oil change": fall back to the one before it.
function stepBackOil(old) {
  if (old.createdAt || !asVisit(old)?.oil || getCar().oilAt !== old.km) return;
  let prev = null;
  for (const r of records()) if (asVisit(r)?.oil && r.km && r.km < old.km && (!prev || r.km > prev.km)) prev = r;
  if (prev) saveCar({ oilAt: prev.km, oilType: asVisit(prev).oil });
}

export function deleteEntry(id) {
  const old = find(id);
  if (!old || old.deleted) return null;
  return transaction(() => {
    removeRecord(id);
    if (old.kind === 'Fuel' && old.fillId) removeFill(old.fillId);
    if (old.kind === 'Yearly') dropPaperDate(old);
    if (old.kind === 'Service' || old.kind === 'Repairs') {
      unraise(old);
      stepBackOil(old);
    }
  });
}

// What the delete question says about an entry.
export function deleteText(r) {
  const oil = !!asVisit(r)?.oil;
  const what = r.kind === 'Fuel' ? 'fill-up' : r.kind === 'Yearly' ? 'payment' : r.kind === 'Wash' ? 'car wash' : oil ? 'oil change' : 'service';
  const title = entryTitle(r);
  return { what, title, lead: r.kind === 'Fuel' || r.kind === 'Wash' || oil ? '' : title };
}
