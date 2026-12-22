import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oilState, kmPerDay, fuelStats, nextVignette, parseEvery, everyLabel, buildReminders, needsText, costTotals, parseReport, parseReadings, whenIn, monthTotal } from '../js/predict.js';

const car = { km: 128800, oilAt: 120000, oilEvery: 10000 };

test('oil: km left, overdue and percentage', () => {
  const o = oilState(car);
  assert.equal(o.due, 130000);
  assert.equal(o.left, 1200);
  assert.equal(o.overdue, false);
  assert.equal(Math.round(o.pct * 100), 12);
  const late = oilState({ ...car, km: 131500 });
  assert.equal(late.overdue, true);
  assert.equal(late.over, 1500);
  assert.equal(late.left, 0);
});

test('oil: the next one is 10,000 km after the last, of the other type', () => {
  assert.deepEqual([oilState(car).type, oilState(car).due], ['complet', 130000]);
  const rec = { id: 'c_1', kind: 'Service', order: ['oil', 'oilf', 'airf', 'fuelf', 'cabf'], oil: 'complet', km: 130000, createdAt: 5 };
  assert.deepEqual([oilState({ ...car, km: 130000 }, [rec]).type, oilState({ ...car, km: 130000 }, [rec]).due], ['normal', 140000]);
});

test('fuel: two fill-ups at the same mileage are added together', () => {
  const s = fuelStats([{ km: 1000, l: 30 }, { km: 1000, l: 10 }, { km: 1500, l: 20 }]);
  assert.equal(s.count, 1);
  assert.equal(Math.round(s.avg * 10) / 10, 6); // (10 + 20) litres over 500 km
});

test('km a day needs a week of readings', () => {
  const r = [{ date: '2026-12-01', km: 1000 }, { date: '2026-12-04', km: 1100 }];
  assert.equal(kmPerDay(r, '2026-12-05'), null);
  r.push({ date: '2026-12-15', km: 1400 });
  assert.equal(kmPerDay(r, '2026-12-15'), 29);
  assert.equal(kmPerDay([], '2026-12-15'), null);
  assert.equal(kmPerDay([{ date: '2026-12-01', km: 5 }], '2026-12-15'), null);
});

test('fuel economy uses the last five gaps', () => {
  const f = [
    { km: 1000, l: 30 }, { km: 1500, l: 30 }, { km: 2000, l: 25 }, { km: 2500, l: 25 }, { km: 3000, l: 25 }, { km: 3500, l: 25 }, { km: 4000, l: 25 },
  ];
  const s = fuelStats(f);
  assert.equal(s.count, 6);
  assert.equal(s.recent.length, 5);
  assert.equal(Math.round(s.avg * 10) / 10, 5);
  assert.equal(fuelStats([{ km: 1, l: 3 }]).avg, 0);
});

test('month total only counts this month', () => {
  const f = [{ date: '2026-12-02', mad: 100 }, { date: '2026-12-15', mad: 50 }, { date: '2026-11-30', mad: 999 }];
  assert.equal(monthTotal(f, '2026-12-18'), 150);
});

test('vignette is due by 31 Jan and rolls over once paid', () => {
  assert.deepEqual(nextVignette('2026-12-18', []), { year: 2027, due: '2027-01-31' });
  assert.deepEqual(nextVignette('2027-01-10', []), { year: 2027, due: '2027-01-31' });
  assert.deepEqual(nextVignette('2027-02-02', []), { year: 2028, due: '2028-01-31' });
  const paid = [{ type: 'vig', date: '2026-12-20' }];
  assert.equal(nextVignette('2026-12-21', paid).year, 2028);
  assert.equal(nextVignette('2026-12-21', [{ type: 'ins', date: '2026-12-20' }]).year, 2027);
});

test('intervals typed by a person', () => {
  assert.deepEqual(parseEvery('40,000 km or 2 years'), { km: 40000, months: 24 });
  assert.deepEqual(parseEvery('12 months'), { km: 0, months: 12 });
  assert.deepEqual(parseEvery('30000'), { km: 30000, months: 0 });
  assert.deepEqual(parseEvery('6'), { km: 0, months: 6 });
  assert.deepEqual(parseEvery('60k km'), { km: 60000, months: 0 });
  assert.deepEqual(parseEvery(''), { km: 0, months: 0 });
  assert.equal(everyLabel({ km: 40000, months: 24 }), '40,000 km or 2 years');
  assert.equal(everyLabel({ km: 0, months: 12 }), '1 year');
});

test('reminders: oil soon, vignette in window, missing info flagged', () => {
  const far = Object.fromEntries(buildReminders({ car, today: '2026-12-18' }).map((r) => [r.id, r]));
  assert.equal(far.vig.group, 'later', '44 days is outside a 30 day window');
  assert.equal(far.vig.v, 'in 44 days');
  const rows = buildReminders({ car: { ...car, km: 129000 }, today: '2027-01-10' });
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(by.oil.group, 'soon');
  assert.equal(by.oil.n, 'Oil change, complet');
  assert.equal(by['oil-next'].r, 'At 140,000 km');
  assert.equal(by.vig.group, 'soon');
  assert.equal(by.vig.v, '21 days');
  assert.equal(by.ins.group, 'info');
  assert.equal(by.vt.group, 'info');
  assert.equal(by.belt.group, 'info');
  const n = needsText(rows);
  assert.equal(n.count, 3);
  assert.equal(n.sub, 'Visite technique, insurance and timing belt kit');
});

test('reminders: papers and belt compute from what was entered', () => {
  const rows = buildReminders({
    car: { km: 150000, oilAt: 149000, oilEvery: 10000, insDate: '2027-12-18', vtDate: '2027-01-02', beltEvery: 60000, beltLast: 118000 },
    parts: [{ id: 'p_coolant', n: 'Coolant', everyMonths: 24, lastDate: '2024-12-10', label: '2 years' }, { id: 'p_pads', n: 'Brake pads', everyKm: 30000, lastKm: 120000 }],
    today: '2026-12-18',
  });
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(by.ins.group, 'later');
  assert.equal(by.vt.group, 'soon');
  assert.equal(by.vt.v, '15 days');
  assert.equal(by.belt.group, 'later');
  assert.equal(by.belt.v, 'At 178,000 km');
  assert.equal(by.p_coolant.group, 'soon');
  assert.equal(by.p_coolant.tone, 'overdue');
  assert.equal(by.p_pads.tone, 'overdue');
  assert.equal(by.oil.group, 'later');
  assert.equal(needsText(rows).count, 0);
});

test('costs add up per year and category', () => {
  const recs = [
    { date: '2026-12-15', kind: 'Fuel', cost: 499 }, { date: '2026-10-01', kind: 'Repairs', cost: 1190 },
    { date: '2025-12-31', kind: 'Fuel', cost: 100 }, { date: '2026-01-01', kind: 'Yearly', cost: 0 },
  ];
  const t = costTotals(recs, 2026);
  assert.equal(t.total, 1689);
  assert.equal(t.by.Fuel, 499);
  assert.equal(t.count, 3);
});

test('scan report: codes, descriptions and status', () => {
  const txt = 'Fault codes\nP0401\nOBDII: EGR flow too low\nStatus: Confirmed\n\nU0100\nDescription: Lost communication with ECM\n';
  const c = parseReport(txt);
  assert.equal(c.length, 2);
  assert.deepEqual(c[0], { code: 'P0401', desc: 'EGR flow too low', status: 'Confirmed' });
  assert.equal(c[1].desc, 'Lost communication with ECM');
  assert.equal(parseReport('all good').length, 0);
  assert.equal(parseReport('P0401 P0401').length, 1);
  assert.deepEqual(parseReadings('Battery voltage: 12.6 V\nCoolant temp 88 °C\nEngine load: 21 %'), [
    { n: 'Battery', v: '12.6 V' }, { n: 'Coolant', v: '88 °C' }, { n: 'Engine load', v: '21%' },
  ]);
});

test('how long until a km goal', () => {
  assert.equal(whenIn(1200, 28), '6 weeks');
  assert.equal(whenIn(50, 28), '2 days');
  assert.equal(whenIn(100, 0), '');
});
