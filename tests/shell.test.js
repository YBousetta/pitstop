import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('every script is in the offline list in sw.js', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js'));
  for (const f of files) assert.ok(sw.includes(`'js/${f}'`), `js/${f} is missing from SHELL`);
});

// A button whose action has no handler does nothing when tapped, without any error.
test('every button action has a handler', () => {
  const read = (f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
  const app = read('app.js');
  const map = app.slice(app.indexOf('const ACT = {'), app.indexOf('function readReport('));
  const handled = new Set([...map.matchAll(/^  (?:'([\w-]+)'|(\w+))\s*[:,(]/gm)].map((m) => m[1] || m[2]));
  const used = new Set();
  for (const f of ['app.js', ...readdirSync(new URL('../js/views/', import.meta.url)).map((v) => 'views/' + v)]) {
    const src = read(f);
    // literal attributes, and the action names handed to the segmented control, switch and delete button
    for (const re of [/data-act="([\w-]+)"/g, /\bdelBtn\('([\w-]+)'/g, /\bseg\(.*?, [\w.]+, '([\w-]+)', /g, /\bsw\([^\n]*?, '([\w-]+)'\)/g]) {
      for (const m of src.matchAll(re)) used.add(m[1]);
    }
  }
  assert.ok(used.has('year') && used.has('cat') && used.size > 60, 'the scan found the actions');
  assert.deepEqual([...used].filter((a) => !handled.has(a)), []);
});
