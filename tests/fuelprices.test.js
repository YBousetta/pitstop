import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dieselOn, dieselFor, nextRevision, DIESEL } from '../js/fuelprices.js';

test('revision days: 1st goes to 16th, 16th to next 1st (year wraps)', () => {
  assert.equal(nextRevision('2026-12-01'), '2026-12-16');
  assert.equal(nextRevision('2026-12-16'), '2027-01-01');
  assert.equal(nextRevision('2026-11-16'), '2026-12-01');
});

test('price in force on a date', () => {
  assert.equal(dieselOn('2026-12-21').v, 14.98);
  assert.equal(dieselOn('2026-12-15').v, 15.5);
  assert.equal(dieselOn('2026-12-16').since, '2026-12-16');
  assert.equal(dieselOn('2026-11-20').v, 16.2);
});

test('flags: approximate before the table, stale after the next revision day', () => {
  assert.equal(dieselOn('2026-01-05').approx, true);
  assert.equal(dieselOn('2026-12-31').stale, false);
  assert.equal(dieselOn('2027-01-01').stale, true);
  assert.equal(dieselOn('2026-12-20').stale, false);
});

test('own price counts only if entered after the current official price took effect', () => {
  const prices = { Afriquia: { v: 15.12, date: '2026-12-18' }, Winxo: { v: 15.0, date: '2026-12-10' }, Total: 14.5 };
  assert.deepEqual([dieselFor('2026-12-21', 'Afriquia', prices).v, dieselFor('2026-12-21', 'Afriquia', prices).own], [15.12, true]);
  assert.equal(dieselFor('2026-12-21', 'Winxo', prices).v, 14.98); // older than the 16 Dec revision
  assert.equal(dieselFor('2026-12-21', 'Total', prices).v, 14.98); // legacy numeric value ignored
  assert.equal(dieselFor('2026-12-17', 'Afriquia', prices).v, 14.98); // entered after that date
});

test('table is newest first', () => {
  for (let i = 1; i < DIESEL.length; i++) assert.ok(DIESEL[i - 1][0] > DIESEL[i][0]);
});
