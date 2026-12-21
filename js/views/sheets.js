// Bottom sheets. Exactly one is open at a time (ui.sheet.type).
import { esc, fmt, fdS, fd, num, intOf } from '../util.js';
import { ic, I } from '../icons.js';
import { JOBS, JOB, JOB_FIELDS, FUEL_BRANDS, QUICK_AMOUNTS, KM_STEPS, UNTRACKED } from '../catalog.js';
import { sheet, seg, sw, chk, field, unitInput } from './parts.js';
import { dieselFor } from '../fuelprices.js';
import { whenCards } from './fixes.js';
import { syncState, inviteCode } from '../sync.js';
import { urlFor, typeFor } from '../files.js';

const stackBtn = (act, icon, title, sub, data = '') => `<button class="row sep" data-act="${act}" ${data}><span class="tile" style="background:var(--sf);color:var(--t2)">${ic(icon, { join: true })}</span><span class="col"><span style="font-weight:500">${title}</span><span class="cap">${sub}</span></span></button>`;

function addSheet(c, ui) {
  const rows = [
    ['openfuel', 'fuel', 'Fill-up', 'Amount paid and station'],
    ['openlog', 'wrench', 'Service', 'Oil change, filters, brakes, repairs'],
    ['openpay', 'shield', 'Payment', 'Insurance, vignette, visite technique'],
    ['go-glovebox', 'doc', 'Document', 'Scan of your carte grise or insurance'],
  ];
  return sheet(ui, 'sh-add', 'Add', `<div style="background:var(--sf2);overflow:hidden">
    ${rows.map((r, i) => stackBtn(r[0], r[1], r[2], r[3]).replace('row sep', i ? 'row sep' : 'row')).join('')}
  </div>`, { label: 'Add' });
}

function fuelSheet(c, ui) {
  const f = ui.fuel;
  const mad = num(f.mad);
  const auto = dieselFor(f.date, f.brand, c.car.prices);
  const price = num(f.price) > 0 ? num(f.price) : auto.v;
  const litres = mad > 0 && price > 0 ? mad / price : 0;
  const summary = `${litres ? `≈ ${fmt(litres, 1)} L · ` : ''}${fmt(price, 2)} MAD/L · ${f.date === c.today ? 'Today' : fdS(f.date)}`;
  const why = num(f.price) > 0 ? 'Your own price, used for this fill-up.' : auto.own ? 'The price you last entered at this station, still current.' : auto.approx ? `Earliest price we have, from ${fdS(auto.since)}. Pump prices change on the 1st and 16th.` : auto.stale ? `Last published price, from ${fdS(auto.since)}. It may have changed since.` : `National average since ${fdS(auto.since)}. Stations differ by a few cents.`;
  const on = (b) => (b ? 'background:var(--ink);color:var(--onink)' : 'background:var(--sf2);color:var(--tx)');
  return sheet(ui, 'sh-fuel', 'Add fill-up', `
    <label style="position:relative;display:block"><span class="sr">Amount paid</span><input class="inp num" value="${esc(f.mad)}" data-in="fuel" data-k="mad" inputmode="decimal" placeholder="0" style="height:68px;font-size:32px;font-weight:500;padding-right:70px"><span style="position:absolute;right:16px;top:23px;font-size:17px;font-weight:500;color:var(--mu)">MAD</span></label>
    <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">
      ${QUICK_AMOUNTS.map((v) => `<button class="bsm" data-act="fuelquick" data-v="${v}" aria-pressed="${mad === v}" style="${on(mad === v)}">${v}</button>`).join('')}
    </div>
    <div class="fld" role="group" aria-label="Station">Station
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">
        ${FUEL_BRANDS.map(([k, label]) => `<button class="bsm" data-act="fuelbrand" data-v="${k}" aria-pressed="${f.brand === k}" style="padding:0 8px;font-size:14px;${on(f.brand === k)}">${label}</button>`).join('')}
      </div>
    </div>
    <button data-act="fuelmore" aria-expanded="${f.more}" style="background:transparent;border:0;padding:0;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left">
      <span class="cap" style="font-size:14px">${summary}</span>
      <span style="display:inline-flex;align-items:center;gap:4px;font-size:14px;font-weight:500;color:var(--tx);flex-shrink:0">${f.more ? 'Less' : 'Details'}${ic('chevD', { size: 14, sw: 2, extra: `style="transform:${f.more ? 'rotate(180deg)' : 'none'};transition:transform .25s var(--ease)"` })}</span>
    </button>
    ${f.more ? `<div class="g2 rowin" data-key="fuel-more" style="margin-top:-8px">
      <label class="fld">Date<input class="inp" type="date" value="${esc(f.date)}" data-in="fuel" data-k="date"></label>
      <label class="fld">Diesel price<span style="position:relative;display:block"><input class="inp num" value="${esc(f.price)}" data-in="fuel" data-k="price" inputmode="decimal" placeholder="${fmt(auto.v, 2)}" style="padding-right:60px;font-weight:500"><span style="position:absolute;right:12px;top:16px;font-size:13px;font-weight:500;color:var(--mu)">MAD/L</span></span></label>
      <span class="cap" style="grid-column:1/-1;margin-top:-4px">${esc(why)} Leave the price empty to use it, or type what the pump showed.</span>
    </div>` : ''}
    ${f.err ? `<span role="alert" class="err">${esc(f.err)}</span>` : ''}
    <button class="btn bp" data-act="savefuel">Save fill-up</button>`, { label: 'Add fill-up' });
}

function kmSheet(c, ui) {
  const k = ui.km;
  return sheet(ui, 'sh-km', 'Current mileage', `
    <label style="position:relative;display:block"><span class="sr">Kilometers</span><input class="inp num" value="${esc(k.draft)}" data-in="kmdraft" inputmode="numeric" style="height:68px;font-size:32px;font-weight:500;padding-right:60px"><span style="position:absolute;right:16px;top:23px;font-size:17px;font-weight:500;color:var(--mu)">km</span></label>
    <div style="display:flex;gap:8px">${KM_STEPS.map((v) => `<button class="bsm bs" data-act="kmstep" data-v="${v}" style="flex:1">+${v}</button>`).join('')}</div>
    ${k.err ? `<span role="alert" class="err">${esc(k.err)}</span>` : ''}
    <button class="btn bp" data-act="savekm">Save mileage</button>`, { label: 'Current mileage' });
}

function fixSheet(c, ui) {
  const fx = c.fixes.find((f) => f.id === ui.sheet.id);
  if (!fx) return '';
  const done = !!fx.done;
  const photoUrl = urlFor('fix:' + fx.id);
  return sheet(ui, 'sh-fix', fx.t, `
    ${!done ? whenCards(fx.when, c.oil.due, 'fixwhensheet') : ''}
    ${done ? `<div style="background:var(--ob);color:var(--of);padding:12px 16px;font-size:15px;font-weight:500;display:flex;align-items:center;gap:8px">${ic('check2', { size: 16, sw: 2 })}Fixed ${fx.fixedOn === c.today ? 'today' : fx.fixedOn ? esc(fdS(fx.fixedOn)) : 'earlier'}${fx.cost ? ` · ${fmt(fx.cost)} MAD` : ''}</div>` : ''}
    ${fx.photo
      ? `<div style="height:140px;background:var(--sf2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;overflow:hidden" class="cap">${photoUrl ? `<img src="${photoUrl}" alt="Your photo" style="width:100%;height:100%;object-fit:cover">` : `${ic('image', { size: 28 })}Photo is on your other phone`}</div>`
      : `<label class="btn bs" style="cursor:pointer">${ic('camera', { size: 18 })}Add a photo<input class="file" type="file" accept="image/*" aria-label="Add a photo" data-file="fixphoto" data-id="${esc(fx.id)}"></label>`}
    <label class="fld">Note<textarea class="inp" data-in="fxnote" data-id="${esc(fx.id)}" placeholder="What happens, when it started">${esc(fx.note)}</textarea></label>
    ${!done ? `<label class="fld">Cost when fixed${unitInput({ name: 'fxcost', value: ui.fxCost, unit: 'MAD', ph: 'Optional' })}<span class="cap" style="font-weight:400">Added to Costs as a repair</span></label>
    <div class="g2"><button class="btn bd" data-act="fxdelete">${ui.fxDel ? 'Tap again to delete' : 'Delete'}</button><button class="btn bp" data-act="fxdone">Mark as fixed</button></div>`
    : `<div class="g2"><button class="btn bd" data-act="fxdelete">${ui.fxDel ? 'Tap again to delete' : 'Delete'}</button><button class="btn bs" data-act="fxreopen">Not fixed yet</button></div>`}`);
}

function docSheet(c, ui) {
  const d = c.docDefs.find((x) => x.id === ui.sheet.id);
  if (!d) return '';
  const key = 'doc:' + d.id;
  const url = urlFor(key);
  const img = url && typeFor(key).startsWith('image/');
  const widths = ['96%', '88%', '100%', '72%', '94%', '60%', '100%', '84%', '90%', '48%', '76%', '66%'];
  const paper = `<div role="img" aria-label="Scan of the ${esc(d.n)}" style="width:216px;height:304px;background:#FFFFFF;box-shadow:0 0 0 1px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.14);padding:${img ? 0 : '24px 20px'};display:flex;flex-direction:column;gap:8px;position:relative;overflow:hidden">
    ${img ? `<img src="${url}" alt="" style="width:100%;height:100%;object-fit:cover">` : `<span style="height:8px;width:52%;background:#2A2A2E"></span><span style="height:4px;width:32%;background:#9A9AA0;margin-bottom:8px"></span>${widths.map((w) => `<span style="height:3px;width:${w};background:#D4D4D8"></span>`).join('')}<span style="position:absolute;right:20px;bottom:24px;width:48px;height:48px;box-shadow:inset 0 0 2px 2px #9A9AA0"></span>`}
  </div>`;
  return sheet(ui, 'sh-doc', d.n, `
    <div style="background:var(--sf2);padding:24px 0;display:flex;justify-content:center">${url ? `<a href="${url}" target="_blank" rel="noopener" aria-label="Open the ${esc(d.n)} scan" style="display:block">${paper}</a>` : paper}</div>
    ${!url ? '<span class="cap" style="margin-top:-8px">The file itself is on the phone that saved it.</span>' : ''}
    <div class="g2"><button class="btn bd" data-act="docremove">${ui.docDel ? 'Tap again to remove' : 'Remove'}</button><label class="btn bs" style="cursor:pointer">Replace scan<input class="file" type="file" accept="application/pdf,image/*" aria-label="Replace this scan" data-file="docreplace" data-id="${esc(d.id)}"></label></div>`,
  { label: d.n, head: `<span class="col" style="gap:2px;min-width:0"><span class="sht">${esc(d.n)}</span><span class="cap mono ell">${esc(d.file)}</span></span>` });
}

function setupSheet(c, ui) {
  const s = ui.setup;
  const { car } = c;
  return sheet(ui, 'sh-setup', 'Finish reminders', `
    ${!car.insDate ? `<label class="fld">Insurance renews on<input class="inp" type="date" value="${esc(s.ins)}" data-in="setup" data-k="ins"></label>` : ''}
    ${!car.vtDate ? `<label class="fld">Visite technique next due<input class="inp" type="date" value="${esc(s.vt)}" data-in="setup" data-k="vt"></label>` : ''}
    ${!car.beltEvery ? `<label class="fld">Timing belt kit every${unitInput({ name: 'setup', k: 'belt', value: s.belt, unit: 'km', ph: 'e.g. 60,000', pad: 48, mode: 'numeric' })}</label>
    <label class="fld">Last done at${unitInput({ name: 'setup', k: 'beltLast', value: s.beltLast, unit: 'km', ph: 'Optional', pad: 48, mode: 'numeric' })}<span class="cap" style="font-weight:400">Leave blank to count from today's mileage</span></label>` : ''}
    <button class="btn bp" data-act="savesetup">Save reminders</button>`, { label: 'Finish reminders' });
}

function remSheet(c, ui) {
  const r = ui.rem;
  const km = (name, label, value, ph) => `<label class="fld">${label}${unitInput({ name: 'rem', k: name, value, unit: 'km', ph, pad: 48, mode: 'numeric' })}</label>`;
  let body;
  if (r.kind === 'oil' || r.kind === 'belt') {
    body = km('every', 'Every', r.every, '10,000') + km('lastKm', 'Last done at', r.lastKm, '') + `<button class="btn bp" data-act="saverem">Save</button>`;
  } else if (r.kind === 'vt' || r.kind === 'ins') {
    body = `<label class="fld">${r.kind === 'ins' ? 'Renews on' : 'Next one by'}<input class="inp" type="date" value="${esc(r.date)}" data-in="rem" data-k="date"></label><button class="btn bp" data-act="saverem">Save</button>`;
  } else if (r.kind === 'vig') {
    body = `<span class="cap" style="font-size:15px;line-height:1.45">The vignette is due by 31 January each year. Add the payment and the next one is set for you.</span><button class="btn bp" data-act="openpay" data-v="vig">Add vignette payment</button>`;
  } else {
    body = `<label class="fld">Every<input class="inp" value="${esc(r.every)}" data-in="rem" data-k="every" placeholder="e.g. 40,000 km or 2 years"></label>
      <div class="g2"><label class="fld">Last done<input class="inp" type="date" value="${esc(r.date)}" data-in="rem" data-k="date"></label>
      <label class="fld">Mileage then${unitInput({ name: 'rem', k: 'lastKm', value: r.lastKm, unit: 'km', ph: fmt(c.car.km), pad: 40, mode: 'numeric' })}</label></div>
      ${r.err ? `<span role="alert" class="err">${esc(r.err)}</span>` : ''}
      ${r.isNew ? `<button class="btn bp" data-act="saverem">Start tracking</button>` : `<div class="g2"><button class="btn bd" data-act="stoprem">Stop tracking</button><button class="btn bp" data-act="saverem">Save</button></div>`}`;
  }
  const title = r.isNew ? `Track ${r.n.toLowerCase()}` : r.n;
  return sheet(ui, 'sh-rem', title, body, { label: title });
}

function pickSheet(c, ui) {
  const untracked = UNTRACKED.filter((n) => !c.parts.some((p) => p.n === n));
  return sheet(ui, 'sh-pick', 'Track a part', `<div class="g2" style="gap:8px">
    ${untracked.map((n) => `<button class="chip" data-act="trackpart" data-v="${esc(n)}" style="border:1px solid var(--ln);background:var(--sf);font-weight:500">${esc(n)}</button>`).join('')}
  </div>${!untracked.length ? '<span class="cap" style="font-size:15px">You are tracking everything</span>' : ''}`, { label: 'Track a part' });
}

function jobsSheet(c, ui) {
  const q = ui.jobQuery.trim().toLowerCase();
  const groups = JOBS.map(([title, rows]) => ({ title, rows: rows.filter((j) => !q || j[1].toLowerCase().includes(q)) })).filter((g) => g.rows.length);
  const n = Object.values(ui.pickSel).filter(Boolean).length;
  return sheet(ui, 'sh-jobs', 'What was done?', `
    <span style="position:relative;display:block;flex:none">${ic('search', { size: 18, extra: 'style="position:absolute;left:14px;top:16px;color:var(--mu)"' })}<input class="inp" aria-label="Search jobs" value="${esc(ui.jobQuery)}" data-in="jobquery" placeholder="Search, e.g. brake pads" style="padding-left:42px"></span>
    <div style="flex:1;overflow-y:auto;margin:0 -20px;padding:0 20px;display:flex;flex-direction:column;gap:16px;scrollbar-width:none">
      ${groups.map((g) => `<div style="display:flex;flex-direction:column;gap:8px"><span class="lbl">${esc(g.title)}</span><div style="background:var(--sf2)">
        ${g.rows.map((j, i) => {
          const added = !!ui.svc.data[j[0]];
          const on = added || !!ui.pickSel[j[0]];
          return `<button class="row" data-act="picktoggle" data-id="${j[0]}" aria-pressed="${on}" style="border-top:${i ? '1px solid var(--ln)' : '0'};min-height:48px">${chk(on)}<span class="grow" style="font-weight:${on ? 600 : 400}">${esc(j[1])}</span>${added ? '<span class="cap">Added</span>' : ''}</button>`;
        }).join('')}
      </div></div>`).join('')}
      ${!groups.length ? '<p class="cap" style="margin:8px 4px;font-size:15px">No match, pick “Other repair” and describe it</p>' : ''}
    </div>
    <button class="btn ${n ? 'bp' : 'bs'}" data-act="addpicked" style="flex:none">${n ? `Add ${n}${n > 1 ? ' jobs' : ' job'}` : 'Select what was done'}</button>`,
  { label: 'What was done', style: 'overflow:hidden;height:min(760px,calc(var(--app-h,100svh) - 24px))' });
}

function jobSheet(c, ui) {
  const id = ui.sheet.id;
  const d = ui.svc.data[id];
  if (!d) return '';
  const j = JOB[id];
  return sheet(ui, 'sh-job', j.n, `
    ${j.t === 'axle' ? `<div class="fld">Which side ${seg([['Front', 'Front'], ['Rear', 'Rear'], ['Both', 'Both']], d.axle, 'jobaxle', 'Which side')}</div>` : ''}
    <div class="g2">${JOB_FIELDS[j.t].map((f) => field(f, d[f[0]] || '', 'jobf')).join('')}</div>
    <div style="border-top:1px solid var(--ln);padding-top:16px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;align-items:center;gap:12px">
        <span class="col grow"><span style="font-size:16px;font-weight:500">Remind me next time</span><span class="cap">${d.remOn ? (j.every ? 'Suggested interval, change it to match your booklet' : 'Set how often you want a reminder') : 'Off for this job'}</span></span>
        ${sw(!!d.remOn, 'Remind me next time', 'jobrem')}
      </div>
      ${d.remOn ? `<div class="rowin" data-key="job-every" style="display:flex;gap:8px;align-items:center">
        <span style="font-size:15px;font-weight:500">Every</span>
        <input class="inp num" aria-label="Interval" inputmode="numeric" value="${esc(d.every)}" data-in="jobevery" placeholder="0" style="flex:1;min-width:0">
        ${seg([['km', 'km'], ['months', 'months']], d.unit, 'jobunit', 'Unit', 'width:150px;flex:none')}
      </div>` : ''}
    </div>
    <div class="g2" style="margin-top:4px"><button class="btn bd" data-act="jobremove">Remove</button><button class="btn bp" data-act="closejob">Done</button></div>`, { label: j.n });
}

function carSheet(c, ui) {
  const k = ui.carForm;
  return sheet(ui, 'sh-car', 'Your car', `
    <label class="fld">Car<input class="inp" value="${esc(k.name)}" data-in="carform" data-k="name" placeholder="e.g. Dacia Sandero"></label>
    <label class="fld">Details<input class="inp" value="${esc(k.sub)}" data-in="carform" data-k="sub" placeholder="Optional, e.g. 2019 · 1.5 dCi"></label>
    <label class="fld">Mileage now${unitInput({ name: 'carform', k: 'km', value: k.km, unit: 'km', pad: 48, mode: 'numeric' })}</label>
    <div class="g2">
      <label class="fld">Last oil change at${unitInput({ name: 'carform', k: 'oilAt', value: k.oilAt, unit: 'km', pad: 44, mode: 'numeric' })}</label>
      <label class="fld">Change every${unitInput({ name: 'carform', k: 'oilEvery', value: k.oilEvery, unit: 'km', pad: 44, mode: 'numeric' })}</label>
    </div>
    ${k.err ? `<span role="alert" class="err">${esc(k.err)}</span>` : ''}
    <button class="btn bp" data-act="savecar">Save</button>`, { label: 'Your car' });
}

function syncSheet(c, ui) {
  const f = ui.syncForm;
  const cfg = c.dev.sync;
  const label = { ok: 'Up to date', syncing: 'Syncing…', error: syncState.error || 'Problem', offline: 'Offline, will sync later', off: 'Off' }[syncState.status];
  let body;
  if (cfg) {
    body = `<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:6px;background:var(--sf2)">
      <span style="display:flex;align-items:center;gap:8px;font-weight:500"><span class="sync-dot ${syncState.status}"></span>${esc(label)}</span>
      <span class="cap">${esc(cfg.owner)}/${esc(cfg.repo)}${syncState.lastSync ? ` · last sync ${new Date(syncState.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
    </div>
    <button class="btn bs" data-act="syncnow">${ic('sync', { size: 18 })}Sync now</button>
    ${f.invite ? `<label class="fld rowin" data-key="invite">Code for your other phone<textarea class="inp mono" readonly style="height:96px;font-size:13px;word-break:break-all" aria-label="Sync code">${esc(inviteCode())}</textarea><span class="cap" style="font-weight:400">It contains your token. Send it privately.</span></label><button class="btn bs" data-act="copyinvite">Copy code</button>` : `<button class="btn bs" data-act="showinvite">Invite another phone</button>`}
    <button class="btn bd" data-act="syncoff">Turn sync off</button>`;
  } else {
    body = `<span class="cap" style="font-size:14px;line-height:1.5">Keep your data in a private GitHub repo so two phones share one car. Create a private repo, then a fine-grained token with <b>Contents: Read and write</b> on that repo only.</span>
    <label class="fld">GitHub user<input class="inp" value="${esc(f.owner)}" data-in="syncf" data-k="owner" placeholder="your-username" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
    <label class="fld">Repository<input class="inp" value="${esc(f.repo)}" data-in="syncf" data-k="repo" placeholder="pitstop-data" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
    <label class="fld">Token<input class="inp" type="password" value="${esc(f.token)}" data-in="syncf" data-k="token" placeholder="github_pat_…" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
    ${f.err ? `<span role="alert" class="err">${esc(f.err)}</span>` : ''}
    <button class="btn bp" data-act="syncconnect">${f.busy ? 'Connecting…' : 'Connect'}</button>
    <div style="border-top:1px solid var(--ln);padding-top:16px;display:flex;flex-direction:column;gap:12px">
      <label class="fld">Or paste a code from your other phone<input class="inp" value="${esc(f.code)}" data-in="syncf" data-k="code" placeholder="PS1.…" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
      <button class="btn bs" data-act="syncjoin">Join with code</button>
    </div>`;
  }
  return sheet(ui, 'sh-sync', 'Sync between phones', body, { label: 'Sync between phones' });
}

export function sheetsView(c, ui) {
  const t = ui.sheet?.type;
  if (!t) return '';
  return { add: addSheet, fuel: fuelSheet, km: kmSheet, fix: fixSheet, doc: docSheet, setup: setupSheet, rem: remSheet, pick: pickSheet, jobs: jobsSheet, job: jobSheet, car: carSheet, sync: syncSheet }[t](c, ui);
}
