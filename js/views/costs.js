// Costs tab: yearly total, category split, history grouped by month.
import { esc, fmt, MONTHS_LONG, parseISO } from '../util.js';
import { ic, I } from '../icons.js';
import { recordMeta, entryTitle } from '../visits.js';
import { COST_CATS } from '../catalog.js';
import { costTotals } from '../predict.js';
import { seg } from './parts.js';

const KIND_ICON = { Fuel: 'fuel', Yearly: 'shield', Service: 'wrench', Repairs: 'alert' };

export function costsView(c, ui) {
  const years = c.years;
  const t = c.costs;
  const shown = c.records.filter((r) => r.date.slice(0, 4) === ui.year && (ui.hf === 'All' || r.kind === ui.hf));
  const groups = [];
  for (const r of shown) {
    const title = MONTHS_LONG[parseISO(r.date).getMonth()];
    let g = groups.find((x) => x.title === title);
    if (!g) groups.push((g = { title, rows: [] }));
    g.rows.push(r);
  }
  const { total: yearTotal, by } = costTotals(c.records, ui.year);

  return `<div data-key="spending" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;align-items:center;justify-content:space-between;padding-top:8px">
      <h1 class="h1">Costs</h1>
      ${years.length > 1 ? seg(years.map((y) => [y, y]), ui.year, 'year', 'Year', `width:${66 * years.length}px`) : ''}
    </div>
    <div class="card" style="padding:20px;display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
        <span class="val" style="font-size:40px;letter-spacing:-1.2px;line-height:1">${fmt(yearTotal)}<span class="unit" style="font-size:17px"> MAD</span></span>
      </div>
      <div style="display:flex;gap:4px;height:12px;overflow:hidden;background:var(--sf2)">
        ${COST_CATS.map(([k, , col]) => `<div style="width:${yearTotal ? ((by[k] || 0) / yearTotal * 100).toFixed(1) : 0}%;background:${col};opacity:${ui.hf === 'All' || ui.hf === k ? 1 : 0.25};transition:opacity .25s var(--ease),width .6s var(--ease)"></div>`).join('')}
      </div>
      <div class="g2" style="gap:8px">
        ${COST_CATS.map(([k, label, col]) => {
          const on = ui.hf === k;
          return `<button class="catbtn" data-act="cat" data-v="${k}" aria-pressed="${on}" style="border-color:${on ? col : 'var(--ln)'};background:${on ? 'var(--sf2)' : 'transparent'}">
            <span class="cap" style="display:flex;align-items:center;gap:8px"><span style="width:8px;height:8px;background:${col}"></span>${esc(label)}</span>
            <span class="num" style="font-size:17px;font-weight:500">${fmt(by[k] || 0)}</span>
          </button>`;
        }).join('')}
      </div>
    </div>

    ${groups.map((g) => `<div style="display:flex;flex-direction:column;gap:8px" data-key="cg-${esc(g.title)}-${esc(ui.hf)}-${ui.year}">
      <span class="lbl">${esc(g.title)}</span>
      <div class="list">
        ${g.rows.map((r, i) => {
          const title = entryTitle(r);
          const meta = recordMeta(r, c.fillById[r.fillId], c.today);
          return `<button class="row" data-key="cr-${esc(r.id)}" data-act="openrec" data-id="${esc(r.id)}" aria-label="Edit ${esc(title)}, ${esc(meta)}" style="padding:12px 10px 12px 12px;border-top:${i ? '1px solid var(--ln)' : '0'}">
          <span class="tile" style="color:var(--t2)">${ic(KIND_ICON[r.kind] || 'alert', { join: true })}</span>
          <span class="col grow"><span style="font-weight:500">${esc(title)}</span><span class="cap">${esc(meta)}</span></span>
          ${r.cost ? `<span class="num" style="font-weight:500;white-space:nowrap;flex-shrink:0">${fmt(r.cost)} MAD</span>` : '<span class="cap">No cost</span>'}
          ${I.chev()}
        </button>`;
        }).join('')}
      </div>
    </div>`).join('')}

    ${!shown.length ? `<div class="card cap" style="padding:28px 16px;text-align:center;font-size:15px">Nothing logged in ${esc(ui.year)}</div>` : ''}
  </div>`;
}
