// Fixes tab: things to mention at the garage, grouped by urgency.
import { esc, fdS } from '../util.js';
import { ic, I, pathIcon, FIX_ICON } from '../icons.js';
import { FIX_WHENS } from '../catalog.js';
import { pageTitle } from './parts.js';

// The three "when should it be fixed?" cards. `act` gets data-v with the key.
export function whenCards(cur, oilDue, act) {
  const colors = { soon: 'var(--dbar)', oil: 'var(--wbar)', any: 'transparent' };
  return `<div role="radiogroup" aria-label="When to fix it" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
    ${FIX_WHENS.map(([k, label, hint]) => {
      const on = cur === k;
      const col = k === 'any' ? 'var(--mu)' : colors[k];
      return `<button class="wopt" role="radio" aria-checked="${on}" data-act="${act}" data-v="${k}" style="border-color:${on ? 'var(--tx)' : 'var(--ln)'};background:${on ? 'var(--sf2)' : 'var(--sf)'}">
        <span style="margin-bottom:4px;display:flex">${pathIcon(FIX_ICON[k], col)}</span>
        <span style="font-size:14px;font-weight:500">${label}</span>
        <span class="cap" style="font-size:12px">${k === 'oil' ? `At ${oilDue.toLocaleString('en-US')} km` : hint}</span>
      </button>`;
    }).join('')}
  </div>`;
}

function group(c, key, title, sub, color, list, share) {
  const quiet = key === 'any';
  return `<section aria-label="${esc(title)}" style="display:flex;flex-direction:column;gap:8px" data-key="g-${key}" class="rowin">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:32px;padding:0 4px">
      <span class="col" style="gap:2px;min-width:0">
        <span style="display:flex;align-items:center;gap:8px">${pathIcon(FIX_ICON[key], quiet ? 'var(--mu)' : color)}<span style="font-size:15px;font-weight:500">${esc(title)}</span><span class="cap num" style="font-weight:500">${list.length}</span></span>
        <span class="cap">${esc(sub)}</span>
      </span>
      ${share ? `<button data-act="sharefixes" style="height:36px;padding:0 12px;border:0;background:var(--ib);color:var(--if);font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px;flex-shrink:0">${ic('share', { size: 15 })}Share list</button>` : ''}
    </div>
    <div class="list" style="background:${quiet ? 'transparent' : 'var(--sf)'};box-shadow:${quiet ? 'inset 0 0 0 1px var(--ln)' : 'var(--sh)'}">
      ${list.map((f, i) => `<div class="row rowin" data-key="fx-${esc(f.id)}" style="padding:4px 12px 4px 8px;gap:4px;border-top:${i ? '1px solid var(--ln)' : '0'}">
        <button class="hit44" data-act="togglefix" data-id="${esc(f.id)}" aria-label="Mark ${esc(f.t)} as fixed"><span class="chk"></span></button>
        <button data-act="openfix" data-id="${esc(f.id)}" style="flex-grow:1;min-width:0;min-height:56px;border:0;background:transparent;display:flex;align-items:center;gap:10px;text-align:left;padding:0">
          <span class="col grow" style="gap:2px;min-width:0">
            <span style="font-size:16px;font-weight:500">${esc(f.t)}</span>
            <span class="cap" style="display:flex;align-items:center;gap:8px;min-width:0">${f.photo ? ic('camera', { size: 13, extra: 'role="img" aria-label="Has a photo" style="flex-shrink:0"' }) : ''}<span class="ell">${esc(f.note || 'Added ' + (f.added === c.today ? 'today' : fdS(f.added)))}</span></span>
          </span>
          ${I.chev()}
        </button>
      </div>`).join('')}
    </div>
  </section>`;
}

export function fixesView(c, ui) {
  const open = ui.fixOpen || ui.fixText.trim().length > 0;
  const groups = [
    ['soon', 'Fix soon', 'Affects driving or safety', 'var(--dbar)', c.openSoon],
    ['oil', 'Next garage visit', c.oil.overdue ? 'Oil change is overdue' : `Oil change in ${c.oil.left.toLocaleString('en-US')} km`, 'var(--wbar)', c.openNext],
    ['any', 'Whenever', 'No rush', 'var(--dash)', c.openAny],
  ].filter((g) => g[4].length);
  const shareIdx = c.openOil.length ? Math.max(0, groups.findIndex((g) => g[0] === 'oil')) : -1;

  return `<div data-key="fix" class="${c.navClass}" style="display:flex;flex-direction:column;gap:20px">
    ${pageTitle('Fixes')}
    <div class="card fixadd" data-fixadd style="padding:4px 4px 4px 0">
      <div style="display:flex;align-items:center">
        <span aria-hidden="true" style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--mu);flex-shrink:0">${ic('plus')}</span>
        <input class="inp" aria-label="Something that needs fixing" value="${esc(ui.fixText)}" data-in="fixtext" data-enter="addfix" placeholder="Add something to fix" style="flex-grow:1;min-width:0;background:transparent;padding-left:4px;height:48px;outline:none">
      </div>
      ${open ? `<div class="rowin" data-key="fix-when" style="display:flex;flex-direction:column;gap:10px;padding:8px 12px 12px;border-top:1px solid var(--ln)">
        <span class="lbl" style="padding:8px 0 0">When should it be fixed?</span>
        ${whenCards(ui.fixWhen, c.oil.due, 'fixwhen')}
        <button class="btn bp" data-act="addfix">Add to list</button>
      </div>` : ''}
    </div>

    ${!c.open.length ? `<div class="card rowin" data-key="nofix" style="padding:32px 20px;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center">
      <span aria-hidden="true" style="width:52px;height:52px;background:var(--ob);color:var(--of);display:flex;align-items:center;justify-content:center">${ic('check2', { size: 24, sw: 2 })}</span>
      <span style="font-size:17px;font-weight:500">Nothing to fix</span>
      <span class="cap" style="font-size:14px;max-width:270px;line-height:1.45">Add a rattle or a broken part above, so you remember to mention it at the garage</span>
    </div>` : ''}

    ${groups.map((g, i) => group(c, g[0], g[1], g[2], g[3], g[4], i === (shareIdx >= 0 ? shareIdx : -1))).join('')}

    ${c.done.length ? `<div style="display:flex;flex-direction:column;gap:8px" data-key="donewrap">
      <button data-act="toggledone" aria-expanded="${ui.showDone}" style="display:flex;align-items:center;justify-content:space-between;min-height:44px;padding:0 4px;border:0;background:transparent;width:100%">
        <span style="display:flex;align-items:center;gap:8px"><span style="font-size:15px;font-weight:500;color:var(--mu)">Fixed</span><span class="cap num" style="font-weight:500">${c.done.length}</span></span>
        ${ic('chevD', { size: 16, extra: `style="color:var(--mu);transform:${ui.showDone ? 'rotate(180deg)' : 'none'};transition:transform .25s var(--ease)"` })}
      </button>
      ${ui.showDone ? `<div class="list rowin" data-key="donelist">
        ${c.done.map((f, i) => `<div class="row" style="padding:4px 12px 4px 4px;gap:4px;border-top:${i ? '1px solid var(--ln)' : '0'}">
          <button class="hit44" data-act="reopenfix" data-id="${esc(f.id)}" aria-label="Move ${esc(f.t)} back to the list"><span style="width:22px;height:22px;background:var(--okd);display:flex;align-items:center;justify-content:center">${ic('check2', { size: 13, sw: 2, extra: 'style="color:var(--onink)"' })}</span></button>
          <button data-act="openfix" data-id="${esc(f.id)}" style="flex-grow:1;min-width:0;min-height:52px;border:0;background:transparent;display:flex;align-items:center;gap:10px;text-align:left;padding:0">
            <span class="col grow" style="gap:2px;min-width:0"><span style="font-size:16px;color:var(--mu);text-decoration:line-through;text-decoration-color:var(--dash)">${esc(f.t)}</span><span class="cap">Fixed ${f.fixedOn === c.today ? 'today' : f.fixedOn ? esc(fdS(f.fixedOn)) : 'earlier'}${f.cost ? ` · ${f.cost.toLocaleString('en-US')} MAD` : ''}</span></span>
          </button>
        </div>`).join('')}
      </div>` : ''}
    </div>` : ''}
  </div>`;
}
