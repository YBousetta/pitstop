// Upcoming tab: every reminder, grouped into due soon / needs info / later.
import { esc } from '../util.js';
import { ic, I } from '../icons.js';
import { pageTitle } from './parts.js';
import { needsBanner } from './home.js';

export function upcomingView(c) {
  const groups = [
    ['Due soon', c.rows.filter((r) => r.group === 'soon')],
    ['Needs info', c.rows.filter((r) => r.group === 'info')],
    ['Later', c.rows.filter((r) => r.group === 'later')],
  ].filter((g) => g[1].length);
  return `<div data-key="reminders" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    ${pageTitle('Upcoming')}
    ${needsBanner(c)}
    ${groups.map(([title, rows]) => `<div style="display:flex;flex-direction:column;gap:8px">
      <span class="lbl">${title}</span>
      <div class="list">
        ${rows.map((r, i) => `<button class="row" data-act="openrow" data-id="${esc(r.id)}" style="border-top:${i ? '1px solid var(--ln)' : '0'};padding-right:12px">
          <span class="dot" style="border-radius:99px;background:${r.dot}"></span>
          <span class="col grow"><span style="font-weight:500">${esc(r.n)}</span><span class="cap">${esc(r.r)}</span></span>
          <span class="num" style="font-size:15px;font-weight:500;color:${r.vc}">${esc(r.v)}</span>
          ${I.chev()}
        </button>`).join('')}
      </div>
    </div>`).join('')}
    <button class="btn bdash" data-act="openpick">${I.plus(16, 2)}Track a part</button>
  </div>`;
}
