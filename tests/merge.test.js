import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyData, mergeState, sameState, stableStringify } from '../js/merge.js';
import { addDays, addMonths, daysBetween, fd, fdS, fmt, intOf, num, fdRel } from '../js/util.js';

test('two empty phones agree', () => {
  assert.ok(sameState(mergeState(emptyData(), emptyData()), emptyData()));
});

test('concurrent edits on different records both survive, order does not matter', () => {
  const a = emptyData();
  const b = emptyData();
  a.fixes.f1 = { id: 'f1', t: 'Wiper', updatedAt: 1000 };
  b.fixes.f2 = { id: 'f2', t: 'Trunk lock', updatedAt: 1001 };
  b.meta.car = { id: 'car', km: 5, updatedAt: 1002 };
  const m = mergeState(a, b);
  assert.ok(m.fixes.f1 && m.fixes.f2 && m.meta.car);
  assert.ok(sameState(m, mergeState(b, a)));
});

test('newer edit wins and deletes propagate as tombstones', () => {
  const a = emptyData();
  const b = emptyData();
  a.fixes.f1 = { id: 'f1', t: 'old', updatedAt: 1000 };
  b.fixes.f1 = { id: 'f1', t: 'new', updatedAt: 2000 };
  assert.equal(mergeState(a, b).fixes.f1.t, 'new');
  b.fixes.f1 = { id: 'f1', t: 'new', deleted: true, updatedAt: 3000 };
  assert.equal(mergeState(a, b).fixes.f1.deleted, true);
});

test('unknown remote collections are dropped and missing ones tolerated', () => {
  const m = mergeState(emptyData(), { schema: 1, fixes: { x: { id: 'x', updatedAt: 1 } }, junk: { a: 1 } });
  assert.ok(m.fixes.x);
  assert.equal(m.junk, undefined);
  assert.deepEqual(m.fills, {});
});

test('stableStringify sorts keys and skips undefined', () => {
  assert.equal(stableStringify({ b: 1, a: { d: undefined, c: 2 } }), '{"a":{"c":2},"b":1}');
});

test('formatting helpers', () => {
  assert.equal(fmt(128800), '128,800');
  assert.equal(fmt(32.84, 1), '32.8');
  assert.equal(num('15,20 MAD'), 15.2);
  assert.ok(isNaN(num('')));
  assert.equal(intOf('128,800 km'), 128800);
  assert.equal(fdS('2026-12-18'), '18 Dec');
  assert.equal(fd('2026-12-18'), '18 Dec 2026');
  assert.equal(fdRel('2026-12-18', '2026-12-18'), 'Today');
  assert.equal(fdRel('2026-12-17', '2026-12-18'), 'Yesterday');
});

test('date arithmetic', () => {
  assert.equal(daysBetween('2026-12-18', '2027-01-31'), 44);
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-12-18', 12), '2027-12-18');
});
