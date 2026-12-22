import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const store = await import('../js/store.js');
const forms = await import('../js/forms.js');
const { asVisit, lastOil, quickAmounts, kmEstimate, visitTitle, recordMeta } = await import('../js/visits.js');
const { oilState, fuelStats } = await import('../js/predict.js');
const { todayISO } = await import('../js/util.js');
const today = todayISO();
const car = () => store.car();
const oil = () => oilState(car(), store.records());

beforeEach(() => {
  store.resetData();
  store.saveCar({ name: 'Car', km: 129000, oilAt: 120000, oilType: 'normal', oilSetAt: 1, prices: {}, insDate: '', vtDate: '' });
});

test('log a complet, the next one is a normal; delete it and undo', () => {
  assert.deepEqual([oil().type, oil().due], ['complet', 130000]);
  const s = forms.oilForm(oil().type);
  assert.deepEqual(s.order, ['oil', 'oilf', 'airf', 'fuelf', 'cabf']);
  Object.assign(s, { paid: '1450', km: '130,000', garage: 'Test garage' });
  const r = forms.saveVisit(s);
  assert.equal(r.oil, 'complet');
  assert.equal(car().km, 130000);
  assert.deepEqual([oil().type, oil().due], ['normal', 140000]);
  assert.equal(store.records()[0].title, 'Oil change');

  const undo = forms.deleteEntry(r.id);
  assert.equal(store.records().length, 0);
  assert.equal(car().km, 129000, 'the odometer the entry raised goes back');
  assert.deepEqual([oil().type, oil().due], ['complet', 130000]);
  undo();
  assert.equal(store.records().length, 1);
  assert.equal(car().km, 130000);
  assert.deepEqual([oil().type, oil().due], ['normal', 140000]);
});

test('edit an oil change and undo it', () => {
  const s = forms.oilForm('complet');
  Object.assign(s, { paid: '1450', km: '130000' });
  const { id } = forms.saveVisit(s);
  const e = forms.editSvcForm(id);
  forms.setOilType(e, 'normal');
  Object.assign(e, { paid: '900', km: '129500' });
  const r = forms.saveVisit(e);
  assert.equal(store.records().length, 1);
  assert.equal(store.records()[0].cost, 900);
  assert.equal(car().km, 129500, 'a mistyped mileage can be corrected downwards');
  assert.deepEqual([oil().type, oil().due], ['complet', 139500]);
  r.undo();
  assert.equal(store.records()[0].cost, 1450);
  assert.equal(car().km, 130000);
  assert.deepEqual([oil().type, oil().due], ['normal', 140000]);
});

test('same as last time uses the last oil change of that type', () => {
  for (const [type, km, paid] of [['complet', '110000', '1400'], ['normal', '120000', '800']]) {
    const s = forms.oilForm(type);
    Object.assign(s, { km, paid, garage: type + ' garage' });
    forms.saveVisit(s);
  }
  assert.deepEqual(forms.lastSame(forms.oilForm('complet')), { cost: 1400, garage: 'complet garage' });
  assert.deepEqual(forms.lastSame(forms.oilForm('normal')), { cost: 800, garage: 'normal garage' });
});

test('fill-up: save, edit, delete and undo keep the totals and the average right', () => {
  const add = (mad) => {
    const f = forms.fuelForm();
    Object.assign(f, { mad, price: '10', typed: true });
    return forms.saveFill(f);
  };
  add('100');
  store.saveCar({ km: 129500 });
  const second = add('300');
  assert.equal(fuelStats(store.fills()).avg, 6); // 30 L over 500 km
  const e = forms.editFuelForm(second.id);
  e.mad = '250';
  const edited = forms.saveFill(e);
  assert.equal(fuelStats(store.fills()).avg, 5);
  assert.equal(store.records().reduce((a, r) => a + r.cost, 0), 350);
  edited.undo();
  assert.equal(fuelStats(store.fills()).avg, 6);
  const undo = forms.deleteEntry(second.id);
  assert.equal(store.fills().length, 1);
  assert.equal(store.records().length, 1);
  undo();
  assert.equal(store.fills().length, 2);
  assert.equal(store.records().length, 2);
});

test('deleting a payment takes its date back off the car', () => {
  const p = forms.payForm('ins');
  p.f = { ...p.f, amt: '3000', who: 'Insurer', until: '2027-12-01' };
  const r = forms.savePayment(p);
  assert.equal(car().insDate, '2027-12-01');
  const e = forms.editPayForm(r.id);
  e.f.until = '2027-11-01';
  forms.savePayment(e);
  assert.equal(car().insDate, '2027-11-01');
  const undo = forms.deleteEntry(r.id);
  assert.equal(car().insDate, '');
  undo();
  assert.equal(car().insDate, '2027-11-01');
  assert.equal(store.records().length, 1);
});

test('entries saved by earlier builds still open, edit and count', () => {
  const legacy = { id: 'c_old', kind: 'Service', date: '2026-10-01', km: 124000, cost: 900, title: 'Oil change, Oil filter, Fuel filter, Cabin filter', meta: '124,000 km · Atlas garage' };
  const v = asVisit(legacy);
  assert.deepEqual(v.order, ['oil', 'oilf', 'fuelf', 'cabf']);
  assert.equal(v.oil, 'complet');
  assert.equal(v.garage, 'Atlas garage');
  assert.equal(recordMeta(legacy, null, today), '1 Oct · Complet · 124,000 km');
  assert.deepEqual(asVisit({ kind: 'Repairs', title: 'Fixed the left mirror', meta: '1,000 km · From your fix list', fixId: 'x' }).jobs.repair, { what: 'Fixed the left mirror' });
  assert.deepEqual(asVisit({ kind: 'Repairs', title: 'EGR valve', meta: '124,000 km · Did it myself' }).jobs.repair, { what: 'EGR valve' });
  // the earlier build moved the saved "last oil change" when this was logged
  store.saveCar({ oilAt: 124000, oilType: undefined, oilSetAt: undefined });
  store.addRecord(legacy);
  assert.deepEqual([oil().type, oil().due], ['normal', 134000], 'the entry says it was a complet');
  const e = forms.editSvcForm('c_old');
  assert.equal(e.paid, '900');
  e.paid = '950';
  forms.saveVisit(e);
  assert.equal(store.records()[0].cost, 950);
  assert.equal(store.records()[0].garage, 'Atlas garage');
  assert.equal(car().km, 129000);
  assert.deepEqual([oil().type, oil().due], ['normal', 134000]);
});

test('deleting an earlier build\'s latest oil change steps back to the one before', () => {
  const rec = (id, km) => ({ id, kind: 'Service', date: '2026-10-01', km, cost: 1, title: 'Oil change, Oil filter', meta: '' });
  store.saveCar({ oilAt: 124000, oilType: undefined, oilSetAt: undefined });
  store.addRecord(rec('c_1', 114000));
  store.addRecord(rec('c_2', 124000));
  const undo = forms.deleteEntry('c_2');
  assert.equal(oil().due, 124000);
  undo();
  assert.equal(oil().due, 134000);
});

test('correcting the last oil change by hand beats older entries', () => {
  store.addRecord({ id: 'c_a', kind: 'Service', date: '2026-10-01', km: 124000, cost: 1, title: 'Oil change', order: ['oil'], oil: 'normal', createdAt: 100 });
  store.saveCar({ oilAt: 120000, oilType: 'normal', oilSetAt: 200 });
  assert.equal(lastOil(car(), store.records()).km, 120000);
});

test('quick amounts, estimate and titles', () => {
  assert.deepEqual(quickAmounts([]), [100, 200, 300, 400]);
  assert.deepEqual(quickAmounts([{ mad: 500, date: '2026-01-01' }, { mad: 498, date: '2026-01-02' }, { mad: 150, date: '2026-01-03' }]), [100, 150, 200, 500]);
  assert.deepEqual(kmEstimate(128600, 50, '2026-12-02', '2026-12-18'), { age: 16, est: 129400, estimated: true });
  assert.deepEqual(kmEstimate(128600, null, '2026-12-02', '2026-12-18'), { age: 16, est: 128600, estimated: false });
  assert.equal(kmEstimate(128603, 50, '2026-12-18', '2026-12-18').est, 128603);
  assert.equal(visitTitle(['oil', 'oilf', 'pads'], 'complet'), 'Oil change, complet + 1 more');
  assert.equal(visitTitle(['pads', 'bfluid']).split(' + ').length, 2);
});
