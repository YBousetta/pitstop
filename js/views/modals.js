// Full-screen modals: Log a service, Add payment, first-run welcome.
import { esc, fmt, fd, intOf } from '../util.js';
import { ic, I } from '../icons.js';
import { JOB, JOB_FIELDS, PAY_TYPES, PAY_FIELDS, PAY_LEADS } from '../catalog.js';
import { payArt } from '../art.js';
import { seg, sw, chk, field } from './parts.js';
import { syncState } from '../sync.js';

const head = (title) => `<div class="mhead"><div class="shh"><span class="sht">${esc(title)}</span><button class="x" data-act="closemodal" aria-label="Close">${I.close}</button></div></div>`;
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

export function logModal(c, ui) {
  const s = ui.svc;
  const total = s.order.reduce((a, id) => a + (parseFloat(String(s.data[id].price).replace(',', '.')) || 0), 0) + (s.where === 'garage' ? parseFloat(String(s.labor).replace(',', '.')) || 0 : 0);
  const ready = s.order.length > 0;
  return frame('log', ui.nav === 'modal' ? 'nav-modal' : '', ui.mclosing, `
    ${head('Log a service')}
    <div class="mbody">
      <span class="lbl">What was done</span>
      ${!ready ? `<button class="card" data-act="openpicker" style="border:1.5px dashed var(--dash);box-shadow:none;background:transparent;padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;width:100%">
        <span style="width:44px;height:44px;background:var(--ink);color:var(--onink);display:flex;align-items:center;justify-content:center">${I.plus(20, 2)}</span>
        <span style="font-size:16px;font-weight:500">Add what was done</span>
        <span class="cap">Oil change, filters, brakes, tires and more</span>
      </button>` : `<div class="list">
        ${s.order.map((id, i) => {
          const d = s.data[id];
          const sm = jobSummary(id, d);
          return `<div class="row rowin" data-key="sj-${id}" style="border-top:${i ? '1px solid var(--ln)' : '0'};padding:8px 12px 8px 16px;gap:10px">
            <button data-act="openjob" data-id="${id}" aria-label="Details for ${esc(JOB[id].n)}" style="flex:1;min-width:0;border:0;background:transparent;padding:8px 0;display:flex;align-items:center;gap:8px;text-align:left">
              <span class="col grow" style="gap:4px">
                <span style="font-size:16px;font-weight:500">${esc(JOB[id].n)}</span>
                <span class="cap" style="color:${sm ? 'var(--mu)' : 'var(--t2)'}">${esc(sm || 'Add details')}</span>
                <span style="font-size:12px;font-weight:500;color:${d.remOn && d.every ? 'var(--of)' : 'var(--mu)'};display:flex;align-items:center;gap:4px">${ic('bellSm', { size: 12 })}${d.remOn && d.every ? `Every ${d.unit === 'km' ? fmt(intOf(d.every)) : esc(d.every)} ${d.unit}` : 'No reminder'}</span>
              </span>
              ${I.chev('style="flex:none;color:var(--mu)"')}
            </button>
            <span style="position:relative;width:108px;flex:none"><input class="inp num" aria-label="Price for ${esc(JOB[id].n)}" inputmode="decimal" value="${esc(d.price || '')}" data-in="jobprice" data-k="${id}" placeholder="0" style="height:44px;text-align:right;padding:0 44px 0 8px"><span class="cap" style="position:absolute;right:10px;top:13px;font-size:12px;font-weight:500">MAD</span></span>
          </div>`;
        }).join('')}
        <button class="row sep" data-act="openpicker" style="font-weight:500;min-height:52px">${I.plus(16, 2)}Add another job</button>
      </div>
      <span class="cap" style="padding:0 4px">Tap a job to add details like the oil type, or to set its reminder</span>`}

      <span class="lbl" style="margin-top:8px">When and where</span>
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <div class="g2">
          <label class="fld">Date<input class="inp" type="date" value="${esc(s.date)}" data-in="svcdate"></label>
          <label class="fld">Mileage<input class="inp num" inputmode="numeric" value="${esc(s.km)}" data-in="svckm"></label>
        </div>
        <div class="fld">Done by ${seg([['garage', 'At a garage'], ['diy', 'I did it']], s.where, 'where', 'Done by')}</div>
        ${s.where === 'garage' ? `<div class="g2" data-key="garage-fields">
          <label class="fld">Garage<input class="inp" value="${esc(s.garage)}" data-in="garage" placeholder="Optional"></label>
          <label class="fld">Labor (MAD)<input class="inp num" inputmode="decimal" value="${esc(s.labor)}" data-in="labor" placeholder="0"></label>
        </div>` : ''}
        <label class="btn bs" style="height:48px;font-size:15px;cursor:pointer">${ic('receipt', { size: 18 })}${s.receipt ? 'Receipt photo added' : 'Add receipt photo'}<input class="file" type="file" accept="image/*" aria-label="Add receipt photo" data-file="receipt"></label>
      </div>

      ${c.openOil.length ? `<span class="lbl" style="margin-top:8px">Also fixed from your list</span>
      <div class="list">
        ${c.openOil.map((x, i) => `<button class="row" data-act="tickfix" data-id="${esc(x.id)}" aria-pressed="${!!s.ticks[x.id]}" style="border-top:${i ? '1px solid var(--ln)' : '0'}">${chk(!!s.ticks[x.id])}<span class="grow">${esc(x.t)}</span></button>`).join('')}
      </div>` : ''}
    </div>
    <div class="mfoot">
      <div style="display:flex;align-items:center;gap:16px">
        <span class="col" style="flex:none;min-width:84px"><span class="cap">Total</span><span class="val" style="font-size:20px">${fmt(total)} <span class="unit">MAD</span></span></span>
        <button class="btn ${ready ? 'bp' : 'bs'}" data-act="savesvc" style="flex:1">Save service</button>
      </div>
    </div>`);
}

export function payModal(c, ui) {
  const p = ui.pay;
  const fields = PAY_FIELDS[p.type];
  const hasRem = p.type !== 'other';
  const until = p.f.until;
  const hint = p.type === 'ins' ? (until ? `Policy ends ${fd(until)}` : 'Add the end date above') : p.type === 'vig' ? 'Next one due by 31 Jan' : until ? `Next one by ${fd(until)}` : 'Add the next date above';
  return frame('pay', ui.nav === 'modal' ? 'nav-modal' : '', ui.mclosing, `
    ${head('Add payment')}
    <div class="mbody" style="gap:16px">
      <div class="g2" style="gap:8px" role="group" aria-label="Payment type">
        ${PAY_TYPES.map(([k, n, sub]) => {
          const on = p.type === k;
          return `<button class="opt glow" data-act="paytype" data-v="${k}" aria-pressed="${on}" style="border-color:${on ? 'var(--ac)' : 'var(--ln)'}">
            <span style="width:48px;height:48px;display:block;margin:-4px 0 -2px -4px" data-key="art-${k}">${payArt[k]}</span>
            <span class="col"><span style="font-size:15px;font-weight:500">${n}</span><span class="cap">${sub}</span></span>
          </button>`;
        }).join('')}
      </div>
      <div class="card" style="padding:16px"><div class="g2">${fields.map((f) => field(f, p.f[f[0]] || '', 'payf')).join('')}</div></div>
      ${hasRem ? `<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <span class="col grow"><span style="font-size:15px;font-weight:500">Remind me before it's due</span><span class="cap">${esc(hint)}</span></span>
          ${sw(p.rem, "Remind me before it's due", 'payrem')}
        </div>
        ${p.rem ? `<div class="rowin" data-key="pay-lead">${seg(PAY_LEADS.map((o) => [o, o]), p.lead, 'paylead', 'How early')}</div>` : ''}
      </div>` : ''}
      ${p.err ? `<span role="alert" class="err">${esc(p.err)}</span>` : ''}
    </div>
    <div class="mfoot"><button class="btn bp" data-act="savepay">Save payment</button></div>`);
}

// Shown once, on a phone with no car yet: three questions, then the app opens.
export function welcomeModal(c, ui) {
  const w = ui.welcome;
  return `<div class="modal" data-key="welcome" style="z-index:25"><div class="mwrap fade">
    <div class="mhead"><div class="shh"><span class="brand">Pitstop<span style="color:var(--ac)">.</span></span></div></div>
    <div class="mbody" style="gap:16px">
      <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px"><h1 class="h1">Set up your car</h1><span class="cap" style="font-size:15px;line-height:1.45">Pitstop tracks oil changes, fill-ups, fixes and yearly papers. This takes a minute.</span></div>
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <label class="fld">Car<input class="inp" value="${esc(w.name)}" data-in="w" data-k="name" placeholder="e.g. Dacia Sandero" autocomplete="off"></label>
        <label class="fld">Details<input class="inp" value="${esc(w.sub)}" data-in="w" data-k="sub" placeholder="Optional, e.g. 2019 · 1.5 dCi" autocomplete="off"></label>
        <label class="fld">Mileage now<span style="position:relative;display:block"><input class="inp num" inputmode="numeric" value="${esc(w.km)}" data-in="w" data-k="km" placeholder="0" style="padding-right:48px"><span style="position:absolute;right:14px;top:16px;font-size:15px;font-weight:500;color:var(--mu)">km</span></span></label>
      </div>
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <div class="g2">
          <label class="fld">Last oil change at<span style="position:relative;display:block"><input class="inp num" inputmode="numeric" value="${esc(w.oilAt)}" data-in="w" data-k="oilAt" placeholder="${esc(w.km || '0')}" style="padding-right:44px"><span style="position:absolute;right:12px;top:16px;font-size:15px;font-weight:500;color:var(--mu)">km</span></span></label>
          <label class="fld">Change every<span style="position:relative;display:block"><input class="inp num" inputmode="numeric" value="${esc(w.oilEvery)}" data-in="w" data-k="oilEvery" placeholder="10,000" style="padding-right:44px"><span style="position:absolute;right:12px;top:16px;font-size:15px;font-weight:500;color:var(--mu)">km</span></span></label>
        </div>
        <span class="cap">Leave the oil change blank if it was just done.</span>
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
