// Costs tab: the year as a gauge split by category, then history grouped by month.
import { esc, fmt, MONTHS_LONG, parseISO } from '../util.js';
import { ic, I } from '../icons.js';
import { recordMeta, entryTitle, costCat } from '../visits.js';
import { COST_CATS } from '../catalog.js';
import { costTotals } from '../predict.js';
import { seg } from './parts.js';

const KIND_ICON = { Fuel: 'fuel', Yearly: 'shield', Other: 'shield', Service: 'wrench', Repairs: 'alert', Wash: 'drop' };

// The dial runs 240 degrees, from -120 to 120, with 0 at the top.
const at = (deg, r) => {
  const t = (deg * Math.PI) / 180;
  return `${(156.5 + r * Math.sin(t)).toFixed(1)} ${(138 - r * Math.cos(t)).toFixed(1)}`;
};
const TICKS = Array.from({ length: 31 }, (_, i) => -120 + i * 8)
  .map((q) => `M${at(q, 106)} L${at(q, q % 40 === 0 ? 97 : 102)}`)
  .join(' ');

function gauge(c, ui, total, by) {
  const picked = COST_CATS.find((k) => k[0] === ui.hf);
  const live = COST_CATS.filter(([k]) => by[k] > 0);
  const gap = 1.6;
  const span = 240 - gap * Math.max(0, live.length - 1);
  let from = -120;
  const arcs = live.map(([k, , col]) => {
    const size = (span * by[k]) / total;
    const d = `M${at(from, 122)} A122 122 0 ${size > 180 ? 1 : 0} 1 ${at(from + size, 122)}`;
    from += size + gap;
    return `<path data-key="arc-${k}" d="${d}" stroke="${col}" stroke-width="16" opacity="${!picked || picked[0] === k ? 1 : 0.22}" style="transition:opacity .25s var(--ease)"></path>`;
  });
  const shown = picked ? by[picked[0]] || 0 : total;
  const caption = picked ? `${picked[1]}, ${ui.year}` : `MAD in ${ui.year}`;
  const label = `Costs in ${ui.year}: ${COST_CATS.map(([k, name]) => `${name} ${fmt(by[k])}`).join(', ')} MAD`;

  return `<div class="card glow" data-key="gauge" style="padding:20px 20px 12px;display:flex;flex-direction:column;gap:16px">
    <div style="position:relative;height:180px">
      <svg width="262" height="180" viewBox="0 0 313 215" fill="none" role="img" aria-label="${esc(label)}" style="display:block;margin:0 auto">
        <path d="${TICKS}" stroke="var(--dash)" stroke-width="1.5"></path>
        ${arcs.join('')}
      </svg>
      <div style="position:absolute;left:0;right:0;top:76px;display:flex;flex-direction:column;align-items:center;gap:4px"><span class="val" style="font-size:32px;letter-spacing:-1px;line-height:1">${fmt(shown)}</span><span class="cap">${esc(caption)}</span></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,40px);grid-auto-flow:column;column-gap:24px">
      ${COST_CATS.map(([k, name, col]) => `<button data-act="cat" data-v="${k}" aria-pressed="${ui.hf === k}" style="border:0;background:transparent;padding:0;display:flex;align-items:center;gap:8px;text-align:left;opacity:${!picked || ui.hf === k ? 1 : 0.4}">
        <span style="width:8px;height:8px;background:${col};flex-shrink:0"></span><span class="grow" style="font-size:14px;color:var(--t2);white-space:nowrap">${name}</span><span class="num" style="font-size:14px;font-weight:500">${fmt(by[k])}</span>
      </button>`).join('')}
    </div>
  </div>`;
}

export function costsView(c, ui) {
  const years = c.years;
  const shown = c.records.filter((r) => r.date.slice(0, 4) === ui.year && (ui.hf === 'All' || costCat(r) === ui.hf));
  const groups = [];
  for (const r of shown) {
    const title = MONTHS_LONG[parseISO(r.date).getMonth()];
    let g = groups.find((x) => x.title === title);
    if (!g) groups.push((g = { title, rows: [] }));
    g.rows.push(r);
  }
  const { total, by } = costTotals(c.records, ui.year);

  return `<div data-key="spending" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;align-items:center;justify-content:space-between;padding-top:8px">
      <h1 class="h1">Costs</h1>
      ${years.length > 1 ? seg(years.map((y) => [y, y]), ui.year, 'year', 'Year', `width:${66 * years.length}px`) : ''}
    </div>
    ${gauge(c, ui, total, by)}

    ${groups.map((g) => `<div style="display:flex;flex-direction:column;gap:8px" data-key="cg-${esc(g.title)}-${esc(ui.hf)}-${ui.year}">
      <span class="lbl">${esc(g.title)}</span>
      <div class="list">
        ${g.rows.map((r, i) => {
          const title = entryTitle(r);
          const meta = recordMeta(r, c.fillById[r.fillId], c.today);
          return `<button class="row" data-key="cr-${esc(r.id)}" data-act="openrec" data-id="${esc(r.id)}" aria-label="Edit ${esc(title)}, ${esc(meta)}" style="padding:12px 10px 12px 12px;border-top:${i ? '1px solid var(--ln)' : '0'}">
          <span class="tile" style="color:var(--t2)">${ic(KIND_ICON[costCat(r)] || 'alert', { join: true })}</span>
          <span class="col grow"><span style="font-weight:500">${esc(title)}</span><span class="cap">${esc(meta)}</span></span>
          ${r.cost ? `<span class="num" style="font-weight:500;white-space:nowrap;flex-shrink:0">${fmt(r.cost)} MAD</span>` : '<span class="cap">No cost</span>'}
          ${I.chev()}
        </button>`;
        }).join('')}
      </div>
    </div>`).join('')}

    ${!shown.length ? `<div class="card cap" data-key="nocost" style="padding:28px 16px;text-align:center;font-size:15px">Nothing ${ui.hf === 'All' ? '' : `under ${esc(COST_CATS.find((k) => k[0] === ui.hf)[1])} `}logged in ${esc(ui.year)}</div>` : ''}
  </div>`;
}
