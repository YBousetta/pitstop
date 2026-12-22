// Bottom sheets. Exactly one is open at a time (ui.sheet.type).
import { esc, fmt, fdS, intOf, slug } from '../util.js';
import { ic, I } from '../icons.js';
import { JOBS, JOB, JOB_FIELDS, FUEL_BRANDS, KM_STEPS, UNTRACKED, PAY_TYPES, GROUP_HINTS, WASH_TYPES, WASH_EVERY } from '../catalog.js';
import { sheet, seg, sw, chk, field, unitInput, delBtn, rcptBtn } from './parts.js';
import { isOil, money } from '../forms.js';
import { visitTitle, typeName, agoText, asVisit } from '../visits.js';
import { dieselFor } from '../fuelprices.js';
import { whenCards } from './fixes.js';
import { syncState, inviteCode } from '../sync.js';
import { urlFor, typeFor } from '../files.js';

// An unfinished form shows under its Add row, in orange.
function draftCaption(c, kind) {
  const d = c.dev.drafts?.[kind];
  if (!d) return '';
  if (kind === 'fuel') return d.mad ? `Unfinished: ${d.mad} MAD` : 'Unfinished: fill-up';
  if (kind === 'log') return `Unfinished: ${d.order.length ? visitTitle(d.order, d.data.oil ? d.type : '') : 'Service'}`;
  return `Unfinished: ${PAY_TYPES.find((t) => t[0] === d.type)?.[1] || 'Payment'}`;
}

function addSheet(c, ui) {
  const rows = [
    ['openfuel', 'fuel', 'Fill-up', 'Amount paid and station', 'fuel'],
    ['openwash', 'drop', 'Car wash', 'Exterior, or interior too', ''],
    ['openlog', 'wrench', 'Service', 'Oil change, filters, brakes, repairs', 'log'],
    ['openpay', 'shield', 'Payment', 'Insurance, vignette, visite technique', 'pay'],
    ['go-glovebox', 'doc', 'Document', 'Scan of your carte grise or insurance', ''],
  ];
  return sheet(ui, 'sh-add', 'Add', `<div style="background:var(--sf2);overflow:hidden">
    ${rows.map(([act, icon, title, sub, kind], i) => {
      const draft = kind ? draftCaption(c, kind) : '';
      return `<button class="row${i ? ' sep' : ''}" data-act="${act}"><span class="tile" style="background:var(--sf);color:var(--t2)">${ic(icon, { join: true })}</span><span class="col"><span style="font-weight:500">${title}</span><span class="cap"${draft ? ' style="color:var(--ac)"' : ''}>${esc(draft || sub)}</span></span></button>`;
    }).join('')}
  </div>`, { label: 'Add' });
}

function fuelSheet(c, ui) {
  const f = ui.fuel;
  const edit = !!f.editId;
  const mad = money(f.mad);
  const auto = dieselFor(f.date, f.brand, c.car.prices);
  const typed = f.typed ? money(f.price) : 0;
  const price = typed > 0 ? typed : auto.v;
  const litres = mad > 0 && price > 0 ? mad / price : 0;
  const summary = `${litres ? `≈ ${fmt(litres, 1)} L · ` : ''}${fmt(price, 2)} MAD/L${!typed && !auto.own && auto.stale ? ' (last known)' : ''} · ${f.date === c.today ? 'Today' : fdS(f.date)}`;
  const on = (b) => (b ? 'background:var(--ink);color:var(--onink)' : 'background:var(--sf2);color:var(--tx)');
  const title = edit ? 'Edit fill-up' : 'Add fill-up';
  return sheet(ui, 'sh-fuel', title, `
    <label style="position:relative;display:block"><span class="sr">Amount paid</span><input class="inp num" value="${esc(f.mad)}" data-in="fuel" data-k="mad" inputmode="decimal" placeholder="0" style="height:68px;font-size:32px !important;font-weight:500;padding-right:70px"><span style="position:absolute;right:16px;top:23px;font-size:17px;font-weight:500;color:var(--mu)">MAD</span></label>
    <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">
      ${c.quick.map((v) => `<button class="bsm" data-act="fuelquick" data-v="${v}" aria-pressed="${mad === v}" style="${on(mad === v)}">${v}</button>`).join('')}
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
      <label class="fld">Diesel price<span style="position:relative;display:block"><input class="inp num" value="${esc(f.typed ? f.price : auto.v.toFixed(2))}" data-in="fuelprice" inputmode="decimal" placeholder="${auto.v.toFixed(2)}" style="padding-right:60px;font-weight:500"><span style="position:absolute;right:12px;top:16px;font-size:13px;font-weight:500;color:var(--mu)">MAD/L</span></span></label>
    </div>` : ''}
    ${f.err ? `<span role="alert" class="err" data-key="fuelerr">${esc(f.err)}</span>` : ''}
    <button class="btn bp" data-key="fuelsave" data-act="savefuel">${edit ? 'Save changes' : 'Save fill-up'}</button>`,
  { label: title, actions: edit ? delBtn('delfuel') : rcptBtn('fuel', f.rcptDone) });
}

const pick = (on) => (on ? 'background:var(--ink);color:var(--onink)' : 'background:var(--sf2);color:var(--tx)');

function washSheet(c, ui) {
  const w = ui.wash;
  const edit = !!w.editId;
  const mad = money(w.mad);
  const title = edit ? 'Edit car wash' : 'Car wash';
  return sheet(ui, 'sh-wash', title, `
    <div class="g2" style="gap:8px">
      ${WASH_TYPES.map(([k, label]) => `<button class="opt glow" data-act="washtype" data-v="${k}" aria-pressed="${w.type === k}" style="border-color:${w.type === k ? 'var(--ac)' : 'var(--ln)'};min-height:56px;padding:12px 14px;justify-content:center"><span style="font-size:16px;font-weight:500;white-space:nowrap">${label}</span></button>`).join('')}
    </div>
    <label style="position:relative;display:block"><span class="sr">Amount paid</span><input class="inp num" value="${esc(w.mad)}" data-in="wash" data-k="mad" inputmode="decimal" placeholder="0" style="height:68px;font-size:32px !important;font-weight:500;padding-right:70px"><span style="position:absolute;right:16px;top:23px;font-size:17px;font-weight:500;color:var(--mu)">MAD</span></label>
    <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">
      ${c.washQuick.map((v) => `<button class="bsm" data-act="washquick" data-v="${v}" aria-pressed="${mad === v}" style="${pick(mad === v)}">${v}</button>`).join('')}
    </div>
    <label class="fld">Date<input class="inp" type="date" value="${esc(w.date)}" data-in="wash" data-k="date"></label>
    ${w.err ? `<span role="alert" class="err" data-key="washerr">${esc(w.err)}</span>` : ''}
    <button class="btn bp" data-key="washsave" data-act="savewash">${edit ? 'Save changes' : 'Save car wash'}</button>`,
  { label: title, actions: edit ? delBtn('delwash') : '' });
}

function kmSheet(c, ui) {
  const k = ui.km;
  const estimate = c.km.estimated && intOf(k.draft) === c.km.est;
  const dayShort = c.kmDate ? `, ${agoText(c.km.age)}` : '';
  return sheet(ui, 'sh-km', 'Current mileage', `
    <label style="position:relative;display:block"><span class="sr">Kilometers</span><input class="inp num" value="${esc(k.draft)}" data-in="kmdraft" inputmode="numeric" style="height:68px;font-size:32px !important;font-weight:500;padding-right:60px"><span style="position:absolute;right:16px;top:23px;font-size:17px;font-weight:500;color:var(--mu)">km</span></label>
    <div class="col" style="gap:4px;margin-top:-4px">${estimate ? `<span style="font-size:15px;font-weight:500">Estimated from your ${c.perDay} km a day</span>` : ''}<span class="cap">Last entry ${fmt(c.car.km)} km${dayShort}</span></div>
    <div style="display:flex;gap:8px">${KM_STEPS.map((v) => `<button class="bsm bs" data-act="kmstep" data-v="${v}" aria-label="${v < 0 ? 'Remove' : 'Add'} ${Math.abs(v)} km" style="flex:1;height:44px;padding:0 8px">${v < 0 ? '−' : '+'}${Math.abs(v)}</button>`).join('')}</div>
    ${k.err ? `<span role="alert" class="err">${esc(k.err)}</span>` : ''}
    <button class="btn bp" data-act="savekm">Save mileage</button>`, { label: 'Current mileage' });
}

function fixSheet(c, ui) {
  const fx = c.fixes.find((f) => f.id === ui.sheet.id);
  if (!fx) return '';
  const done = !!fx.done;
  const photoUrl = urlFor('fix:' + fx.id);
  return sheet(ui, 'sh-fix', fx.t, `
    ${!done ? whenCards(fx.when, 'fixwhensheet') : ''}
    ${done ? `<div style="background:var(--ob);color:var(--of);padding:12px 16px;font-size:15px;font-weight:500;display:flex;align-items:center;gap:8px">${ic('check2', { size: 16, sw: 2 })}Fixed ${fx.fixedOn === c.today ? 'today' : fx.fixedOn ? esc(fdS(fx.fixedOn)) : 'earlier'}${fx.cost ? ` · ${fmt(fx.cost)} MAD` : ''}</div>` : ''}
    ${fx.photo
      ? `<div style="height:140px;background:var(--sf2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;overflow:hidden" class="cap">${photoUrl ? `<img src="${photoUrl}" alt="Your photo" style="width:100%;height:100%;object-fit:cover">` : `${ic('image', { size: 28 })}Photo is on your other phone`}</div>`
      : `<label class="btn bs" style="cursor:pointer">${ic('camera', { size: 18 })}Add a photo<input class="file" type="file" accept="image/*" aria-label="Add a photo" data-file="fixphoto" data-id="${esc(fx.id)}"></label>`}
    <label class="fld">Note<textarea class="inp" data-in="fxnote" data-id="${esc(fx.id)}" placeholder="What happens, when it started">${esc(fx.note)}</textarea></label>
    ${!done ? `<label class="fld">Cost when fixed${unitInput({ name: 'fxcost', value: ui.fxCost, unit: 'MAD', ph: 'Optional' })}<span class="cap" style="font-weight:400">Added to Costs as a repair</span></label>
    <button class="btn bp" data-act="fxdone">Mark as fixed</button>`
    : `<button class="btn bs" data-act="fxreopen">Not fixed yet</button>`}`, { actions: delBtn('fxdelete') });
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
    <label class="btn bs" style="cursor:pointer">Replace scan<input class="file" type="file" accept="application/pdf,image/*" aria-label="Replace this scan" data-file="docreplace" data-id="${esc(d.id)}"></label>`,
  { label: d.n, actions: delBtn('docremove', 'Remove'), head: `<span class="col" style="gap:2px;min-width:0"><span class="sht">${esc(d.n)}</span><span class="cap mono ell">${esc(d.file)}</span></span>` });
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
  let actions = '';
  if (r.kind === 'oil') {
    body = `<span class="cap" style="font-size:15px">Every 10,000 km, normal and complet in turn</span>` + km('lastKm', 'Last done at', r.lastKm, '') + `<div class="fld">Which type was it ${seg([['normal', 'Normal'], ['complet', 'Complet']], r.type, 'remtype', 'Type of the last oil change')}</div><button class="btn bp" data-act="saverem">Save</button>`;
  } else if (r.kind === 'belt') {
    body = km('every', 'Every', r.every, '60,000') + km('lastKm', 'Last done at', r.lastKm, '') + `<button class="btn bp" data-act="saverem">Save</button>`;
  } else if (r.kind === 'vt' || r.kind === 'ins') {
    body = `<label class="fld">${r.kind === 'ins' ? 'Renews on' : 'Next one by'}<input class="inp" type="date" value="${esc(r.date)}" data-in="rem" data-k="date"></label><button class="btn bp" data-act="saverem">Save</button>`;
  } else if (r.kind === 'wash') {
    const last = c.wash.last;
    body = `<span class="cap" style="font-size:15px;margin-top:-8px">${last ? `Last wash ${c.wash.age === 0 ? 'today' : esc(fdS(last.date))}` : 'No wash logged yet'}</span>
      <div style="display:flex;align-items:center;gap:12px;min-height:44px"><span class="grow" style="font-size:16px;font-weight:500">Remind me</span>${sw(r.on, 'Remind me to wash the car', 'washon')}</div>
      ${r.on ? `<div class="fld rowin" data-key="wash-every">Every ${seg(WASH_EVERY.map(([k, label]) => [k, label]), r.every, 'washevery', 'How often')}</div>` : ''}
      <button class="btn bp" data-act="saverem">Save reminder</button>`;
  } else if (r.kind === 'vig') {
    body = `<span class="cap" style="font-size:15px;line-height:1.45">The vignette is due by 31 January each year. Add the payment and the next one is set for you.</span><button class="btn bp" data-act="openpay" data-v="vig">Add vignette payment</button>`;
  } else {
    body = `<label class="fld">Every<input class="inp" value="${esc(r.every)}" data-in="rem" data-k="every" placeholder="e.g. 40,000 km or 2 years"></label>
      <div class="g2"><label class="fld">Last done<input class="inp" type="date" value="${esc(r.date)}" data-in="rem" data-k="date"></label>
      <label class="fld">Mileage then${unitInput({ name: 'rem', k: 'lastKm', value: r.lastKm, unit: 'km', ph: fmt(c.car.km), pad: 40, mode: 'numeric' })}</label></div>
      ${r.err ? `<span role="alert" class="err">${esc(r.err)}</span>` : ''}
      <button class="btn bp" data-act="saverem">${r.isNew ? 'Start tracking' : 'Save'}</button>`;
    if (!r.isNew) actions = delBtn('stoprem', 'Remove');
  }
  const title = r.isNew ? `Track ${r.n.toLowerCase()}` : r.n;
  return sheet(ui, 'sh-rem', title, body, { label: title, actions });
}

function pickSheet(c, ui) {
  const untracked = UNTRACKED.filter((n) => !c.parts.some((p) => p.n === n));
  return sheet(ui, 'sh-pick', 'Track a part', `<div class="g2" style="gap:8px">
    ${untracked.map((n) => `<button class="chip" data-act="trackpart" data-v="${esc(n)}" style="border:1px solid var(--ln);background:var(--sf);font-weight:500">${esc(n)}</button>`).join('')}
  </div>${!untracked.length ? '<span class="cap" style="font-size:15px">You are tracking everything</span>' : ''}`, { label: 'Track a part' });
}

// Services logged twice or more count as usual ones, next to the person's own.
function oftenLogged(records) {
  const count = {};
  for (const r of records) {
    const v = asVisit(r);
    if (!v || v.oil) continue;
    for (const id of v.order) if (JOB[id] && !JOB[id].custom && id !== 'repair') count[id] = (count[id] || 0) + 1;
  }
  return Object.entries(count).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
}

// "In 40 days", when the job has a reminder running.
function dueText(c, id) {
  const pid = JOB[id].custom ? id : id === 'belt' ? 'belt' : slug(id === 'tires' ? 'Tires' : JOB[id].n);
  const row = c.rows.find((r) => r.id === pid);
  if (!row || row.group === 'info' || !row.v || row.v === 'On') return '';
  return row.v.charAt(0).toUpperCase() + row.v.slice(1);
}

function usualTile(u) {
  return `<button class="ut" data-key="u-${esc(u.id)}" data-act="${u.act}" data-id="${esc(u.id)}" data-v="${esc(u.v || '')}" ${u.off ? 'disabled style="opacity:.4"' : ''}><span style="font-size:16px;font-weight:500">${esc(u.n)}</span><span class="cap" style="color:${u.color || 'var(--mu)'}">${esc(u.c)}</span></button>`;
}

function jobsSheet(c, ui) {
  const q = ui.jobQuery.trim().toLowerCase();
  const hit = (words) => !q || words.toLowerCase().includes(q);
  const editing = ui.usualEdit && !q;
  const inVisit = (id) => !!ui.svc.data[id];
  const usual = [];
  if (!isOil(ui.svc) && hit('oil change vidange huile normal complet')) {
    const { type, overdue, left } = c.oil;
    usual.push({ id: 'oil', act: 'usualoil', v: type, n: 'Oil change', c: `${typeName(type)}${overdue ? ', overdue' : `, in ${fmt(left)} km`}`, off: editing });
  }
  for (const [id, n] of oftenLogged(c.records)) {
    if (!inVisit(id) && hit(JOB[id].n)) usual.push({ id, act: 'usualadd', n: JOB[id].n, c: dueText(c, id) || `Logged ${n} times`, off: editing });
  }
  for (const s of c.services) {
    if (inVisit(s.id) || !hit(s.n)) continue;
    const every = s.every === 1 && s.unit === 'months' ? 'month' : `${fmt(s.every)} ${s.unit}`;
    usual.push(editing
      ? { id: s.id, act: 'editsvcown', n: s.n, c: 'Edit', color: 'var(--ac)' }
      : { id: s.id, act: 'usualadd', n: s.n, c: dueText(c, s.id) || (s.remOn ? `Every ${every}` : 'No reminder') });
  }
  const groups = JOBS.map(([title, rows]) => ({ title, rows: rows.filter((j) => !['oil', 'oilf'].includes(j[0]) && hit(j[1])) })).filter((g) => g.rows.length);
  const n = Object.values(ui.pickSel).filter(Boolean).length;
  const canEdit = !q && c.services.length > 0;

  return sheet(ui, 'sh-jobs', 'What was done?', `
    <span style="position:relative;display:block;flex:none">${ic('search', { size: 18, extra: 'style="position:absolute;left:14px;top:16px;color:var(--mu)"' })}<input class="inp" aria-label="Search jobs" value="${esc(ui.jobQuery)}" data-in="jobquery" placeholder="Search" style="padding-left:42px"></span>
    <div style="flex:1;overflow-y:auto;margin:0 -20px;padding:0 20px;display:flex;flex-direction:column;gap:16px;scrollbar-width:none">
      ${usual.length || !q ? `<div style="display:flex;flex-direction:column;gap:8px;flex:none" data-key="usual">
        <div style="display:flex;align-items:center;justify-content:space-between;min-height:20px"><span class="lbl">Your usual</span>${canEdit ? `<button class="link" data-act="usualedit" style="margin:-12px 0;font-size:14px">${editing ? 'Done' : 'Edit'}</button>` : ''}</div>
        <div class="g2" style="gap:8px">
          ${usual.map(usualTile).join('')}
          ${!q && !editing ? `<button class="ut newsvc" data-key="newsvc" data-act="newsvc">${I.plus(18, 2)}<span style="font-size:16px;font-weight:500">New service</span></button>` : ''}
        </div>
      </div>` : ''}
      ${groups.length ? `<div style="display:flex;flex-direction:column;gap:8px;flex:none" data-key="allsvc">
        <span class="lbl">${q ? 'Results' : 'All services'}</span>
        <div style="background:var(--sf2)">
          ${groups.map((g, gi) => {
            const open = !!q || ui.grpOpen === g.title;
            const sel = g.rows.filter((j) => ui.pickSel[j[0]] && !inVisit(j[0])).length;
            return `<div data-key="grp-${esc(g.title)}" style="border-top:${gi ? '1px solid var(--ln)' : '0'}">
              <button class="row" data-act="grp" data-v="${esc(g.title)}" aria-expanded="${open}" style="min-height:60px">
                <span class="col grow"><span style="font-weight:500">${esc(g.title)}</span><span class="cap" style="color:${sel ? 'var(--ac)' : 'var(--mu)'}">${sel ? `${sel} selected` : esc(GROUP_HINTS[g.title])}</span></span>
                ${ic('chevD', { size: 16, extra: `style="color:var(--mu);flex-shrink:0;transform:${open ? 'rotate(180deg)' : 'none'};transition:transform .25s var(--ease)"` })}
              </button>
              ${open ? `<div class="rowin" data-key="rows" style="padding-bottom:8px">
                ${g.rows.map((j) => {
                  const added = inVisit(j[0]);
                  const on = added || !!ui.pickSel[j[0]];
                  return `<button class="row" data-key="j-${j[0]}" data-act="picktoggle" data-id="${j[0]}" aria-pressed="${on}" style="min-height:48px;padding-top:8px;padding-bottom:8px">${chk(on)}<span class="grow" style="font-weight:${on ? 500 : 400}">${esc(j[1])}</span>${added ? '<span class="cap">Added</span>' : ''}</button>`;
                }).join('')}
              </div>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>` : ''}
      ${q && !groups.length && !usual.length ? `<button class="btn bp" data-key="addq" data-act="newsvc" style="flex:none">${I.plus(18, 2)}Add “${esc(ui.jobQuery.trim())}”</button>` : ''}
    </div>
    ${n ? `<button class="btn bp" data-key="addpicked" data-act="addpicked" style="flex:none">Add ${n}${n > 1 ? ' jobs' : ' job'}</button>` : ''}`,
  { label: 'What was done', style: 'overflow:hidden;height:min(760px,calc(var(--app-h,100svh) - 24px))' });
}

// New or edited own service, on top of the job list.
function serviceSheet(ui) {
  const f = ui.ns;
  if (!f) return '';
  const title = f.id ? 'Edit service' : 'New service';
  return sheet({ closing: ui.nsClosing }, 'sh-ns', title, `
    <label class="fld">Name<input class="inp" value="${esc(f.n)}" data-in="nsname" placeholder="e.g. Interior cleaning" maxlength="40"></label>
    <div style="display:flex;align-items:center;gap:12px;min-height:44px"><span class="grow" style="font-size:16px;font-weight:500">Remind me</span>${sw(f.remOn, 'Remind me', 'nsrem')}</div>
    ${f.remOn ? `<div class="rowin" data-key="ns-every" style="display:flex;gap:8px;align-items:center">
      <span style="font-size:15px;font-weight:500">Every</span>
      <input class="inp num" aria-label="Interval" inputmode="numeric" value="${esc(f.every)}" data-in="nsevery" placeholder="0" style="flex:1;min-width:0">
      ${seg([['months', 'months'], ['km', 'km']], f.unit, 'nsunit', 'Unit', 'width:168px;flex:none')}
    </div>` : ''}
    ${f.err ? `<span role="alert" class="err" data-key="nserr">${esc(f.err)}</span>` : ''}
    <button class="btn bp" data-key="nssave" data-act="savens">${f.id ? 'Save changes' : 'Add service'}</button>`,
  { label: title, actions: f.id ? delBtn('nsdelete') : '' }).replace('class="scrim fade', 'style="z-index:22" class="scrim fade');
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
        <span class="col grow"><span style="font-size:16px;font-weight:500">Remind me next time</span>${d.remOn ? '' : '<span class="cap">Off</span>'}</span>
        ${sw(!!d.remOn, 'Remind me next time', 'jobrem')}
      </div>
      ${d.remOn ? `<div class="rowin" data-key="job-every" style="display:flex;gap:8px;align-items:center">
        <span style="font-size:15px;font-weight:500">Every</span>
        <input class="inp num" aria-label="Interval" inputmode="numeric" value="${esc(d.every)}" data-in="jobevery" placeholder="0" style="flex:1;min-width:0">
        ${seg([['km', 'km'], ['months', 'months']], d.unit, 'jobunit', 'Unit', 'width:150px;flex:none')}
      </div>` : ''}
    </div>
    <button class="btn bp" style="margin-top:4px" data-act="closejob">Done</button>`, { label: j.n, actions: delBtn('jobremove', 'Remove') });
}

function carSheet(c, ui) {
  const k = ui.carForm;
  return sheet(ui, 'sh-car', 'Your car', `
    <label class="fld">Car<input class="inp" value="${esc(k.name)}" data-in="carform" data-k="name" placeholder="e.g. Dacia Sandero"></label>
    <label class="fld">Details<input class="inp" value="${esc(k.sub)}" data-in="carform" data-k="sub" placeholder="Optional, e.g. 2019 · 1.5 dCi"></label>
    <label class="fld">Mileage now${unitInput({ name: 'carform', k: 'km', value: k.km, unit: 'km', pad: 48, mode: 'numeric' })}</label>
    <label class="fld">Last oil change at${unitInput({ name: 'carform', k: 'oilAt', value: k.oilAt, unit: 'km', pad: 44, mode: 'numeric' })}</label>
    <div class="fld">Which type was it ${seg([['normal', 'Normal'], ['complet', 'Complet']], k.oilType, 'cartype', 'Type of the last oil change')}</div>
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
    <button class="btn bs" style="color:#FF7A90" data-act="syncoff">Turn sync off</button>`;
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
  return { add: addSheet, fuel: fuelSheet, km: kmSheet, fix: fixSheet, doc: docSheet, setup: setupSheet, rem: remSheet, pick: pickSheet, jobs: jobsSheet, job: jobSheet, car: carSheet, sync: syncSheet, wash: washSheet }[t](c, ui) + (t === 'jobs' ? serviceSheet(ui) : '');
}
