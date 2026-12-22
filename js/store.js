// App state: shared data (synced between phones) + device settings (this phone only).
import { emptyData, mergeState, COLLECTIONS } from './merge.js';
import { uid, todayISO } from './util.js';
import { setCustomJobs } from './catalog.js';

const DATA_KEY = 'pitstop.data.v1';
const DEVICE_KEY = 'pitstop.device.v1';

const listeners = new Set();

function safeGet(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function safeSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.warn('save failed', e);
  }
}

function normalize(data) {
  const d = data && typeof data === 'object' ? data : emptyData();
  d.schema = 1;
  for (const c of COLLECTIONS) d[c] = d[c] || {};
  return d;
}

// One untouched copy of whatever was saved before edit and delete existed, in case anything goes wrong.
try {
  const raw = localStorage.getItem(DATA_KEY);
  if (raw && !localStorage.getItem(DATA_KEY + '.before-v13')) localStorage.setItem(DATA_KEY + '.before-v13', raw);
} catch {}

export const DEFAULT_DEVICE = {
  name: '',
  drafts: {}, // unfinished forms
  sync: null, // { owner, repo, path, token }
  notif: { all: false, oil: true, papers: true, fixes: true, wash: true, km: true },
  lead: '30 days',
  leadKm: '1,500 km',
  notifTime: '09:00',
  lastNotified: {},
  lastBackup: null,
};

export const store = {
  data: normalize(safeGet(DATA_KEY)),
  device: { ...DEFAULT_DEVICE, ...(safeGet(DEVICE_KEY) || {}) },
};
store.device.notif = { ...DEFAULT_DEVICE.notif, ...(store.device.notif || {}) };

const learnServices = () => setCustomJobs(Object.values(store.data.services));
learnServices();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let localChangeHook = null;
export function onLocalChange(fn) {
  localChangeHook = fn;
}

function emit(local) {
  safeSet(DATA_KEY, store.data);
  learnServices();
  listeners.forEach((fn) => fn());
  if (local && localChangeHook) localChangeHook();
}

export function saveDevice(patch) {
  Object.assign(store.device, patch);
  safeSet(DEVICE_KEY, store.device);
  listeners.forEach((fn) => fn());
}

// Called by sync with the merged result.
export function replaceData(data) {
  store.data = normalize(data);
  emit(false);
}

export function importData(data) {
  store.data = normalize(mergeState(store.data, normalize(data)));
  emit(true);
}

export function resetData() {
  store.data = emptyData();
  emit(true);
}

// ---------- low-level record helpers ----------

function touch(rec) {
  rec.updatedAt = Date.now();
  rec.updatedBy = store.device.name || undefined;
  return rec;
}

function put(coll, id, patch) {
  const cur = store.data[coll][id];
  store.data[coll][id] = touch({ ...cur, ...patch, id });
  emit(true);
  return store.data[coll][id];
}

function drop(coll, id) {
  const cur = store.data[coll][id];
  if (!cur) return;
  store.data[coll][id] = touch({ ...cur, deleted: true });
  emit(true);
}

// Run a change and get back a function that undoes exactly what it touched.
export function transaction(fn) {
  const before = JSON.parse(JSON.stringify(store.data));
  fn();
  const changed = [];
  for (const c of COLLECTIONS) {
    for (const [id, now] of Object.entries(store.data[c])) {
      if (JSON.stringify(before[c][id]) !== JSON.stringify(now)) changed.push([c, id, before[c][id]]);
    }
  }
  return () => {
    for (const [c, id, was] of changed) store.data[c][id] = touch(was ? { ...was } : { ...store.data[c][id], deleted: true });
    emit(true);
  };
}

// Write a whole record, dropping fields the new version no longer has.
export function replaceRecord(rec) {
  store.data.records[rec.id] = touch({ ...rec });
  emit(true);
}
export const removeReading = (id) => drop('readings', id);

export const live = (map) => Object.values(map || {}).filter((r) => !r.deleted);

// ---------- queries ----------

export const car = () => {
  const c = store.data.meta.car;
  return c && !c.deleted ? c : null;
};
export const fixes = () => live(store.data.fixes);
export const fills = () => live(store.data.fills).sort((a, b) => a.km - b.km || (a.date < b.date ? -1 : 1));
export const records = () => live(store.data.records).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.updatedAt || 0) - (a.updatedAt || 0)));
export const readings = () => live(store.data.readings).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.km - b.km));
export const parts = () => live(store.data.parts);
export const docs = () => live(store.data.docs);
export const scans = () => live(store.data.scans).sort((a, b) => b.at - a.at);
// the person's own services, in the order they were added
export const services = () => live(store.data.services).sort((a, b) => (a.at || 0) - (b.at || 0));

// ---------- mutations ----------

export function saveCar(patch) {
  return put('meta', 'car', patch);
}

export function addReading(km, date = todayISO()) {
  const dup = live(store.data.readings).some((r) => r.date === date && r.km === km);
  if (!dup) put('readings', uid('r_'), { date, km });
}

// Raise the odometer (never lowers it) and keep a dated reading for the km-a-day estimate.
export function setKm(km, date = todayISO()) {
  const c = car();
  if (!c) return;
  if (km > c.km) saveCar({ km });
  addReading(km, date);
}

// Fix a wrong odometer entry: unlike setKm this may lower it. Readings above the new value are dropped
// so the km-a-day estimate is not built on the wrong number.
export function correctKm(km, date = todayISO()) {
  const c = car();
  if (!c) return;
  for (const r of live(store.data.readings)) if (r.km > km) drop('readings', r.id);
  saveCar({ km });
  addReading(km, date);
}

export function addFix(fix) {
  return put('fixes', fix.id || uid('x_'), { done: false, fixedOn: '', cost: 0, note: '', photo: false, added: todayISO(), ...fix });
}
export const patchFix = (id, patch) => put('fixes', id, patch);
export const removeFix = (id) => drop('fixes', id);
export const restoreFix = (id) => {
  const cur = store.data.fixes[id];
  if (cur) put('fixes', id, { deleted: false });
};

export function addFill(fill) {
  return put('fills', fill.id || uid('f_'), fill);
}
export const removeFill = (id) => drop('fills', id);

export function addRecord(rec) {
  return put('records', rec.id || uid('c_'), rec);
}
export const removeRecord = (id) => drop('records', id);

export const savePart = (part) => put('parts', part.id, { ...part, deleted: false });
export const removePart = (id) => drop('parts', id);

export const saveDoc = (id, patch) => put('docs', id, patch);
export const removeDoc = (id) => drop('docs', id);

export const saveService = (s) => put('services', s.id, s);
export const removeService = (id) => drop('services', id);

export function addScan(scan) {
  return put('scans', uid('s_'), { at: Date.now(), ...scan });
}
