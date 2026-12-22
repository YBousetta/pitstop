// Builds everything the views need from stored data. Pure: no DOM, no side effects.
import { store, car as getCar, fixes, fills, records, readings, parts, docs, scans, services } from './store.js';
import { oilState, kmPerDay, fuelStats, monthTotal, buildReminders, needsText, washState } from './predict.js';
import { todayISO } from './util.js';
import { kmEstimate, agoText, quickAmounts, washAmounts } from './visits.js';

export const DOC_DEFS = [
  ['carte-grise', 'Carte grise', 'Registration document'],
  ['assurance', 'Insurance', 'Policy certificate'],
  ['visite', 'Visite technique', 'Inspection report'],
  ['vignette', 'Vignette', 'Payment receipt'],
];

const NAV_CLASS = { tab: 'nav-tab', push: 'nav-push', pop: 'nav-pop', modal: 'nav-modal' };
export const navClassFor = (nav) => NAV_CLASS[nav] || '';

const BACK = { home: 'Home', settings: 'Settings', fix: 'Fixes', costs: 'Costs', reminders: 'Reminders' };

export function derive(ui, today = todayISO()) {
  const car = getCar();
  const dev = store.device;
  const c = { today, car, dev, ui };
  if (!car) return c;

  const allFills = fills();
  const allRecords = records();
  const allReadings = readings();
  const allParts = parts();
  const allFixes = fixes();

  c.fills = allFills;
  c.records = allRecords;
  c.parts = allParts;
  c.fixes = allFixes;
  c.scans = scans();
  c.services = services();

  c.oil = oilState(car, allRecords);
  c.perDay = kmPerDay(allReadings, today);
  c.fuel = fuelStats(allFills);
  c.lastFill = allFills.reduce((a, f) => (!a || f.date > a.date || (f.date === a.date && f.km >= a.km) ? f : a), null);
  c.monthFuel = monthTotal(allFills, today);

  c.rows = buildReminders({ car, parts: allParts, records: allRecords, today, lead: dev.lead, leadKm: dev.leadKm, perDay: c.perDay });
  c.wash = washState(car, allRecords, today);
  c.washQuick = washAmounts(allRecords);
  c.oilRow = c.rows.find((r) => r.id === 'oil');
  c.need = needsText(c.rows);
  // the oil change and the car wash have cards of their own on Home
  c.soonRows = c.rows.filter((r) => r.group === 'soon' && r.id !== 'oil' && r.id !== 'wash');
  c.showOilCard = c.oilRow.tone !== 'ok';
  c.alarm = c.rows.some((r) => r.tone === 'overdue') ? 'dbar' : c.rows.some((r) => r.group === 'soon' || r.group === 'info') ? 'wbar' : '';

  // Fix list, oldest first inside each group
  const byAdded = (a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : (a.updatedAt || 0) - (b.updatedAt || 0));
  c.open = allFixes.filter((f) => !f.done).sort(byAdded);
  c.done = allFixes.filter((f) => f.done).sort((a, b) => (a.fixedOn < b.fixedOn ? 1 : -1));
  c.openSoon = c.open.filter((f) => f.when === 'soon');
  c.openNext = c.open.filter((f) => f.when === 'oil');
  c.openAny = c.open.filter((f) => f.when !== 'soon' && f.when !== 'oil');
  c.openOil = [...c.openSoon, ...c.openNext];

  // Age of the latest odometer entry
  const last = allReadings[allReadings.length - 1];
  c.kmDate = last?.date || '';
  c.km = kmEstimate(car.km, c.perDay, c.kmDate, today);
  c.kmOld = c.km.age >= 14;
  c.kmUpdated = !last ? 'Not updated yet' : `Updated ${agoText(c.km.age)}`;
  c.quick = quickAmounts(allFills);
  c.fillById = Object.fromEntries(allFills.map((f) => [f.id, f]));

  // Costs
  c.year = Number(today.slice(0, 4));
  // Only years with something logged, newest first (always the current year)
  c.years = [...new Set([String(c.year), ...allRecords.map((r) => r.date.slice(0, 4))])].sort().reverse();

  // Papers: the four default ones, then whatever the person added
  const stored = Object.fromEntries(docs().map((d) => [d.id, d]));
  const mk = (id, n, s) => {
    const d = stored[id];
    return { id, n: d?.n || n, s: d?.file ? d.file : s, has: !!d?.file, isImage: !!d?.type && d.type.startsWith('image/'), file: d?.file || '', type: d?.type || '' };
  };
  const defaults = DOC_DEFS.map(([id, n, s]) => mk(id, n, s));
  const custom = docs().filter((d) => !DOC_DEFS.some((x) => x[0] === d.id) && d.file).sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0)).map((d) => mk(d.id, d.n, ''));
  c.docDefs = [...defaults, ...custom];
  c.docCount = c.docDefs.filter((d) => d.has).length;

  c.navClass = ui.screenNav || '';
  c.backLabel = BACK[ui.prev] || (['notifs', 'glovebox', 'scan'].includes(ui.screen) ? 'Settings' : 'Home');
  return c;
}
