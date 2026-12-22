// Reminders (from Settings, or "See all" on Home): due soon, needs info, later.
import { esc } from '../util.js';
import { I } from '../icons.js';

export function remindersView(c) {
  const groups = [
    ['Due soon', c.rows.filter((r) => r.group === 'soon')],
    ['Needs info', c.rows.filter((r) => r.group === 'info')],
    ['Later', c.rows.filter((r) => r.group === 'later')],
  ].filter((g) => g[1].length);
  return `<div data-key="reminders" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    <button class="back" data-act="back">${I.back}${esc(c.backLabel)}</button>
    <h1 class="h1" style="margin-top:-10px">Reminders</h1>
    ${groups.map(([title, rows]) => `<div style="display:flex;flex-direction:column;gap:8px" data-key="rg-${title}">
      <span class="lbl">${title}</span>
      <div class="list">
        ${rows.map((r, i) => `<button class="row" data-key="rr-${esc(r.id)}" data-act="openrow" data-id="${esc(r.id)}" style="border-top:${i ? '1px solid var(--ln)' : '0'};padding-right:12px">
          <span class="dot" style="background:${r.dot}"></span>
          <span class="col grow"><span style="font-weight:500">${esc(r.n)}</span><span class="cap">${esc(r.r)}</span></span>
          <span class="num" style="font-size:15px;font-weight:500;white-space:nowrap;color:${r.vc}">${esc(r.v)}</span>
          ${I.chev()}
        </button>`).join('')}
      </div>
    </div>`).join('')}
    <button class="btn bp" data-key="track" data-act="openpick">${I.plus(16, 2)}Track a part</button>
  </div>`;
}
