// Full-screen modals: Log a service, Add payment, first-run welcome.
import { esc, fmt, fd, intOf } from '../util.js';
import { ic, I } from '../icons.js';
import { JOB, PAY_TYPES, PAY_FIELDS, PAY_LEADS } from '../catalog.js';
import { payArt } from '../art.js';
import { seg, sw, chk, field, delBtn, rcptBtn, draftLine } from './parts.js';
import { isOil, lastSame } from '../forms.js';
import { OIL_PARTS, typeName } from '../visits.js';
import { syncState } from '../sync.js';

const head = (title, actions) => `<div class="mhead"><div class="shh"><span class="sht">${esc(title)}</span>${actions}<button class="x" data-act="closemodal" aria-label="Close">${I.close}</button></div></div>`;
const frame = (key, nav, closing, body) => `<div class="modal" data-key="${key}"><div class="${nav}${closing ? ' out' : ''}" style="position:absolute;inset:0"><div class="mwrap">${body}</div></div></div>`;

export const jobSummary = (id, d) => {
  const t = JOB[id].t;
  const p = [];
  ['spec', 'brand', 'size', 'what'].forEach((k) => {
    if (d[k]) p.push(d[k]);
  });
  if (d.qty) p.push(d.qty + (t === 'oil' ? ' L' : ' pcs'));
  if (p.length && t === 'axle' && d.axle) p.unshift(d.axle);
  return p.join(' · ');
};

const TYPE_HINT = { normal: 'Every 10,000 km', complet: 'Every 20,000 km' };
const OIL_FILTERS = [['oilf', 'Oil filter'], ['airf', 'Air filter'], ['fuelf', 'Fuel filter'], ['cabf', 'Cabin filter']];

function oilBlock(s) {
  return `<div class="g2" data-key="oil-types" style="gap:8px" role="group" aria-label="Type of oil change">
      ${['normal', 'complet'].map((t) => `<button class="opt glow" data-act="oiltype" data-v="${t}" aria-pressed="${s.type === t}" style="border-color:${s.type === t ? 'var(--ac)' : 'var(--ln)'};min-height:72px;padding:14px 16px;gap:2px;justify-content:center"><span style="font-size:17px;font-weight:500">${typeName(t)}</span><span class="cap">${TYPE_HINT[t]}</span></button>`).join('')}
    </div>
    <div class="list filters" data-key="oil-filters" role="group" aria-label="Filters changed">
      ${OIL_FILTERS.map(([id, n], i) => {
        const on = !!s.data[id];
        return `<button data-act="filter" data-id="${id}" aria-pressed="${on}" style="border-top:${i > 1 ? '1px solid var(--ln)' : '0'};border-left:${i % 2 ? '1px solid var(--ln)' : '0'};color:${on ? 'var(--tx)' : 'var(--mu)'}">${chk(on)}${n}</button>`;
      }).join('')}
    </div>`;
}

export function logModal(c, ui) {
  const s = ui.svc;
  const oil = isOil(s);
  const edit = !!s.editId;
  const others = s.order.filter((id) => !oil || !OIL_PARTS.includes(id));
  const ready = s.order.length > 0;
  const same = lastSame(s);
  const title = edit ? (oil ? 'Edit oil change' : 'Edit service') : oil ? 'Oil change' : 'Service';
  return frame('log', ui.nav === 'modal' ? 'nav-modal' : '', ui.mclosing, `
    ${head(title, edit ? delBtn('delsvc') : rcptBtn('svc', s.rcptDone))}
    <div class="mbody">
      ${s.fromDraft ? draftLine() : ''}
      ${!ready ? `<button class="btn bp" data-key="what" data-act="openpicker" style="min-height:88px;height:88px">${I.plus(18, 2)}What was done</button>` : ''}
      ${oil ? oilBlock(s) : ''}
      ${ready ? `<div class="list" data-key="jobs">
        ${others.map((id) => {
          const d = s.data[id];
          const sm = jobSummary(id, d);
          return `<button class="row rowin" data-key="sj-${id}" data-act="openjob" data-id="${id}" aria-label="Details for ${esc(JOB[id].n)}" style="border-bottom:1px solid var(--ln);padding-right:12px">
            <span class="col grow"><span style="font-weight:500">${esc(JOB[id].n)}</span>${sm ? `<span class="cap">${esc(sm)}</span>` : ''}</span>
            ${d.remOn && d.every ? `<span class="cap" style="display:flex;align-items:center;gap:4px;white-space:nowrap">${ic('bell', { size: 14, join: true })}${d.unit === 'km' ? fmt(intOf(d.every)) : esc(d.every)} ${d.unit}</span>` : ''}
            ${I.chev()}
          </button>`;
        }).join('')}
        <button class="row" data-key="addjob" data-act="openpicker" style="font-weight:500;min-height:52px">${I.plus(20, 2)}Add another job</button>
      </div>
      <div class="card" data-key="details" style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <label style="position:relative;display:block"><span class="sr">Total paid</span><input class="inp num" value="${esc(s.paid)}" data-in="svcpaid" inputmode="decimal" placeholder="Total" style="height:64px;font-size:28px !important;font-weight:500;padding-right:70px"><span style="position:absolute;right:16px;top:21px;font-size:17px;font-weight:500;color:var(--mu)">MAD</span></label>
        ${same ? `<button class="bsm" data-key="same" data-act="samelast" aria-pressed="${s.repeated}" style="align-self:flex-start;font-size:14px;background:${s.repeated ? 'var(--ink)' : 'var(--sf2)'};color:${s.repeated ? 'var(--onink)' : 'var(--tx)'}">Same as last time · ${fmt(same.cost)}</button>` : ''}
        <div class="g2">
          <label class="fld">Date<input class="inp" type="date" value="${esc(s.date)}" data-in="svcdate"></label>
          <label class="fld">Mileage<input class="inp num" inputmode="numeric" value="${esc(s.km)}" data-in="svckm"></label>
        </div>
        <label class="fld">Garage<input class="inp" value="${esc(s.garage)}" data-in="garage" placeholder="Optional"></label>
      </div>` : ''}
      ${c.openOil.length && !edit && ready ? `<span class="lbl" data-key="alsolbl" style="margin-top:4px">Also fixed</span>
      <div class="list" data-key="also">
        ${c.openOil.map((x, i) => `<button class="row" data-act="tickfix" data-id="${esc(x.id)}" aria-pressed="${!!s.ticks[x.id]}" style="border-top:${i ? '1px solid var(--ln)' : '0'};min-height:52px">${chk(!!s.ticks[x.id])}<span class="grow">${esc(x.t)}</span></button>`).join('')}
      </div>` : ''}
    </div>
    <div class="mfoot"><button class="btn ${ready ? 'bp' : 'bs'}" data-act="savesvc">${edit ? 'Save changes' : oil ? 'Save oil change' : 'Save service'}</button></div>`);
}

export function payModal(c, ui) {
  const p = ui.pay;
  const edit = !!p.editId;
  const fields = PAY_FIELDS[p.type];
  const hasRem = p.type !== 'other';
  const until = p.f.until;
  const hint = p.type === 'ins' ? (until ? `Policy ends ${fd(until)}` : 'Add the end date above') : p.type === 'vig' ? 'Next one due by 31 Jan' : until ? `Next one by ${fd(until)}` : 'Add the next date above';
  return frame('pay', ui.nav === 'modal' ? 'nav-modal' : '', ui.mclosing, `
    ${head(edit ? 'Edit payment' : 'Add payment', edit ? delBtn('delpay') : rcptBtn('pay', p.rcptDone))}
    <div class="mbody" style="gap:16px">
      ${p.fromDraft ? draftLine() : ''}
      <div class="g2" data-key="paytypes" style="gap:8px" role="group" aria-label="Payment type">
        ${PAY_TYPES.map(([k, n, sub]) => {
          const on = p.type === k;
          return `<button class="opt glow" data-act="paytype" data-v="${k}" aria-pressed="${on}" style="border-color:${on ? 'var(--ac)' : 'var(--ln)'}">
            <span style="width:48px;height:48px;display:block;margin:-4px 0 -2px -4px" data-key="art-${k}">${payArt[k]}</span>
            <span class="col"><span style="font-size:15px;font-weight:500">${n}</span><span class="cap">${sub}</span></span>
          </button>`;
        }).join('')}
      </div>
      <div class="card" data-key="payfields" style="padding:16px"><div class="g2">${fields.map((f) => field(f, p.f[f[0]] || '', 'payf')).join('')}</div></div>
      ${hasRem ? `<div class="card" data-key="payrem" style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <span class="col grow"><span style="font-size:15px;font-weight:500">Remind me before it's due</span><span class="cap">${esc(hint)}</span></span>
          ${sw(p.rem, "Remind me before it's due", 'payrem')}
        </div>
        ${p.rem ? `<div class="rowin" data-key="pay-lead">${seg(PAY_LEADS.map((o) => [o, o]), p.lead, 'paylead', 'How early')}</div>` : ''}
      </div>` : ''}
      ${p.err ? `<span role="alert" class="err" data-key="payerr">${esc(p.err)}</span>` : ''}
    </div>
    <div class="mfoot"><button class="btn bp" data-act="savepay">${edit ? 'Save changes' : 'Save payment'}</button></div>`);
}

// Shown once, on a phone with no car yet: three questions, then the app opens.
export function welcomeModal(c, ui) {
  const w = ui.welcome;
  return `<div class="modal" data-key="welcome" style="z-index:25"><div class="mwrap fade">
    <div class="mhead"><div class="shh"><span class="brand">Pitstop<span style="color:var(--ac)">.</span></span></div></div>
    <div class="mbody" style="gap:16px">
      <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px"><h1 class="h1">Set up your car</h1><span class="cap" style="font-size:15px;line-height:1.45">Pitstop tracks oil changes, fill-ups, fixes and yearly payments. This takes a minute.</span></div>
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <label class="fld">Car<input class="inp" value="${esc(w.name)}" data-in="w" data-k="name" placeholder="e.g. Dacia Sandero" autocomplete="off"></label>
        <label class="fld">Details<input class="inp" value="${esc(w.sub)}" data-in="w" data-k="sub" placeholder="Optional, e.g. 2019 · 1.5 dCi" autocomplete="off"></label>
        <label class="fld">Mileage now<span style="position:relative;display:block"><input class="inp num" inputmode="numeric" value="${esc(w.km)}" data-in="w" data-k="km" placeholder="0" style="padding-right:48px"><span style="position:absolute;right:14px;top:16px;font-size:15px;font-weight:500;color:var(--mu)">km</span></span></label>
      </div>
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <label class="fld">Last oil change at<span style="position:relative;display:block"><input class="inp num" inputmode="numeric" value="${esc(w.oilAt)}" data-in="w" data-k="oilAt" placeholder="${esc(w.km || '0')}" style="padding-right:44px"><span style="position:absolute;right:12px;top:16px;font-size:15px;font-weight:500;color:var(--mu)">km</span></span></label>
        <div class="fld">Which type was it ${seg([['normal', 'Normal'], ['complet', 'Complet']], w.oilType, 'welcometype', 'Type of the last oil change')}</div>
        <span class="cap">Leave the mileage blank if it was just done.</span>
      </div>
      ${w.err ? `<span role="alert" class="err">${esc(w.err)}</span>` : ''}
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <span style="font-size:15px;font-weight:500">Already use Pitstop on another phone?</span>
        <input class="inp" value="${esc(w.code)}" data-in="w" data-k="code" placeholder="Paste the sync code" aria-label="Sync code" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button class="btn bs" data-act="welcomejoin" style="height:48px;font-size:15px">${syncState.status === 'syncing' ? 'Connecting…' : 'Join with code'}</button>
      </div>
    </div>
    <div class="mfoot"><button class="btn bp" data-act="welcomego">Start</button></div>
  </div></div>`;
}
