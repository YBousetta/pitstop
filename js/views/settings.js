// Settings, Notifications, Documents and Car scan.
import { esc, fmt, fdRel } from '../util.js';
import { ic, I } from '../icons.js';
import { LEADS, LEAD_KMS } from '../catalog.js';
import { seg, sw } from './parts.js';
import { syncState } from '../sync.js';
import { urlFor } from '../files.js';

const back = (c) => `<button class="back" data-act="back">${I.back}${esc(c.backLabel)}</button>`;
const chev = I.chev('style="flex-shrink:0;color:var(--mu)"');

export function settingsView(c) {
  const { car, dev } = c;
  const sync = dev.sync ? (syncState.status === 'error' ? 'Problem' : syncState.status === 'syncing' ? 'Syncing' : syncState.status === 'offline' ? 'Offline' : 'On') : 'Off';
  const row = (act, icon, label, val, sep = true) => `<button class="row${sep ? ' sep' : ''}" data-act="${act}">
      <span class="tile" style="width:32px;height:32px;background:var(--sf2);color:var(--t2)">${ic(icon, { size: 16, join: true })}</span>
      <span class="grow">${label}</span>${val ? `<span class="cap" style="font-size:15px">${esc(val)}</span>` : ''}${chev}
    </button>`;
  return `<div data-key="settings" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    ${back(c)}
    <h1 class="h1" style="margin-top:-10px">Settings</h1>
    <button class="card row" data-act="opencar" style="padding:16px">
      <span class="tile" style="width:48px;height:48px;background:var(--ink);color:var(--onink)">${ic('car', { size: 24, join: true })}</span>
      <span class="col grow"><span style="font-size:17px;font-weight:500">${esc(car.name)}</span><span class="cap">${esc([car.sub, fmt(car.km) + ' km'].filter(Boolean).join(' · '))}</span></span>
      ${chev}
    </button>
    <div class="list">
      ${row('go-reminders', 'calendarSharp', 'Reminders', c.need.count ? `${c.need.count} need${c.need.count === 1 ? 's' : ''} info` : '', false)}
      ${row('go-notifs', 'bellFull', 'Notifications', dev.notif.all ? 'On' : 'Off')}
      ${row('go-glovebox', 'doc', 'Documents', `${c.docCount} of ${c.docDefs.length}`)}
      ${row('go-scan', 'pulse', 'Car scan', '')}
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <span class="lbl">Your data</span>
      <div class="list">
        <button class="row" data-act="exportcsv">Export as CSV</button>
        <button class="row sep" data-act="backup">Back up now</button>
        <button class="row sep" data-act="opensync"><span class="grow">Sync between phones</span><span class="cap" style="font-size:15px;display:flex;align-items:center;gap:8px"><span class="sync-dot ${dev.sync ? syncState.status : ''}"></span>${sync}</span>${chev}</button>
      </div>
      <span class="cap" style="padding:0 4px">${dev.lastBackup ? `Last backup: ${esc(fdRel(dev.lastBackup, c.today).toLowerCase())}` : 'No backup downloaded yet'}</span>
    </div>
  </div>`;
}

export function notifsView(c) {
  const n = c.dev.notif;
  const toggles = [
    ['all', 'Allow notifications', true],
    ['oil', 'Oil change and service', false],
    ['papers', 'Yearly payments', false],
    ['fixes', 'Fix list', false],
    ['wash', 'Car wash', false],
    ['km', 'Mileage', false, 'Only when your last entry is 2 weeks old'],
  ];
  return `<div data-key="notifs" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    ${back(c)}
    <h1 class="h1" style="margin-top:-10px">Notifications</h1>
    <div class="list">
      ${toggles.map(([k, label, bold, sub], i) => `<div class="row" style="border-top:${i ? '1px solid var(--ln)' : '0'}">
        <span class="col grow"><span style="font-weight:${bold ? 500 : 400}">${label}</span>${sub ? `<span class="cap">${sub}</span>` : ''}</span>
        ${sw(!!n[k], label, 'notif', `data-v="${k}"`, k === 'all' || n.all)}
      </div>`).join('')}
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <span class="lbl">Remind me before</span>
      ${seg(LEADS.map((o) => [o, o]), c.dev.lead, 'lead', 'Days before')}
      ${seg(LEAD_KMS.map((o) => [o, o]), c.dev.leadKm, 'leadkm', 'Km before')}
    </div>
    <div class="list"><label class="row" style="justify-content:space-between">Time of day<input type="time" value="${esc(c.dev.notifTime)}" data-in="notiftime" style="height:36px;border:0;background:var(--sf2);padding:0 12px;font-size:15px;font-weight:500;font-family:inherit;color:var(--tx);-webkit-appearance:none;appearance:none"></label></div>
  </div>`;
}

export function papersView(c) {
  const doc = (d, i) => {
    const has = d.has;
    const thumb = urlFor('doc:' + d.id) && d.isImage
      ? `<img src="${urlFor('doc:' + d.id)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`
      : `<span style="height:3px;width:64%;background:#2A2A2E"></span><span style="height:2px;width:100%;background:#CFCFD4"></span><span style="height:2px;width:88%;background:#CFCFD4"></span><span style="height:2px;width:100%;background:#CFCFD4"></span><span style="height:2px;width:70%;background:#CFCFD4"></span><span style="position:absolute;right:5px;bottom:5px;width:9px;height:9px;box-shadow:inset 0 0 0 1.5px #9A9AA0"></span>`;
    return `<div class="row" style="padding:12px 16px 12px 12px;gap:12px;border-top:${i ? '1px solid var(--ln)' : '0'}">
      ${has
        ? `<button data-act="viewdoc" data-id="${esc(d.id)}" aria-label="View the ${esc(d.n)} scan" style="width:36px;height:48px;flex-shrink:0;border:0;padding:${d.isImage && urlFor('doc:' + d.id) ? 0 : '7px 6px'};background:#FFFFFF;box-shadow:0 0 0 1px var(--ln),0 1px 3px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:3px;position:relative;overflow:hidden">${thumb}</button>`
        : `<span aria-hidden="true" style="width:36px;height:48px;flex-shrink:0;background:var(--sf2);display:flex;align-items:center;justify-content:center;color:var(--mu)">${ic('upload', { size: 16 })}</span>`}
      <span class="col grow"><span style="font-weight:500">${esc(d.n)}</span><span class="cap ell">${esc(d.s)}</span></span>
      ${has
        ? `<button class="bsm bs" data-act="viewdoc" data-id="${esc(d.id)}" aria-label="View the ${esc(d.n)} scan">View</button>`
        : `<label class="bsm bs" style="cursor:pointer">${ic('upload', { size: 14 })}Upload<input class="file" type="file" accept="application/pdf,image/*" aria-label="Upload a scan of ${esc(d.n)}" data-file="upload" data-id="${esc(d.id)}"></label>`}
    </div>`;
  };
  return `<div data-key="glovebox" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    ${back(c)}
    <h1 class="h1" style="margin-top:-10px">Documents</h1>
    <div style="display:flex;flex-direction:column;gap:8px">
      <div class="list">${c.docDefs.map(doc).join('')}</div>
      <span class="cap" style="padding:0 4px">PDF or image, from your scanner app or Files. Scans stay on this phone.</span>
    </div>
    <label class="btn bp" style="cursor:pointer">${ic('plus', { size: 16 })}Add another document<input class="file" type="file" accept="application/pdf,image/*" aria-label="Upload another document" data-file="uploadother"></label>
  </div>`;
}

export function scanView(c, ui) {
  const sc = ui.scan;
  const idle = sc.mode === 'idle';
  return `<div data-key="scan" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    ${back(c)}
    <h1 class="h1" style="margin-top:-10px">Car scan</h1>
    ${idle ? `<div style="display:flex;flex-direction:column;gap:16px" data-key="scan-idle" class="fade">
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">
        <span style="font-size:16px;font-weight:500">Import from Car Scanner</span>
        <div class="g2">
          <button class="btn bs" data-act="scanpaste">Paste report</button>
          <label class="btn bp" style="cursor:pointer">Choose file<input class="file" type="file" accept=".txt,.csv,.log,.json,text/*" aria-label="Choose a report file" data-file="scanfile"></label>
        </div>
        ${sc.err ? `<span role="alert" class="err">${esc(sc.err)}</span>` : ''}
      </div>
      <span class="lbl" style="margin-bottom:-8px">Past scans</span>
      <div class="list">
        ${c.scans.map((x, i) => `<div class="row" style="border-top:${i ? '1px solid var(--ln)' : '0'};justify-content:space-between"><span style="font-weight:500">${esc(fdRel(new Date(x.at).toLocaleDateString('en-CA'), c.today))}</span><span class="cap" style="font-size:15px">${esc(x.n)}</span></div>`).join('')}
        ${!c.scans.length ? '<p class="cap" style="margin:0;padding:20px 16px;font-size:15px">No scans yet</p>' : ''}
      </div>
    </div>` : ''}
    ${sc.mode === 'paste' ? `<div class="card fade" data-key="scan-paste" style="padding:16px;display:flex;flex-direction:column;gap:16px">
      <label class="fld">Report<textarea class="inp" data-in="scantext" placeholder="Paste the report here" style="height:180px;font-size:16px;font-family:ui-monospace,Menlo,monospace">${esc(sc.text)}</textarea></label>
      ${sc.err ? `<span role="alert" class="err">${esc(sc.err)}</span>` : ''}
      <div class="g2"><button class="btn bs" data-act="scancancel">Cancel</button><button class="btn bp" data-act="scanread">Read report</button></div>
    </div>` : ''}
    ${sc.mode === 'done' ? `<div class="fade" data-key="scan-done" style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:-8px"><span class="lbl">${sc.codes.length ? `${sc.codes.length} fault ${sc.codes.length > 1 ? 'codes' : 'code'} · imported today` : 'Imported today'}</span></div>
      ${sc.codes.map((k, i) => `<div class="card rowin" style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="cap num" style="font-weight:500">${esc(k.code)}</span>${k.status ? `<span class="pill" style="background:${/confirm/i.test(k.status) ? 'var(--wb)' : 'var(--sf2)'};color:${/confirm/i.test(k.status) ? 'var(--wf)' : 'var(--mu)'}">${esc(k.status)}</span>` : ''}</div>
        <span style="font-size:17px;font-weight:500">${esc(k.desc)}</span>
        ${k.added ? `<span class="btn" style="background:var(--ob);color:var(--of)">${ic('check2', { size: 16, sw: 2 })}On your fix list</span>` : `<button class="btn bp" data-act="scanadd" data-i="${i}">Add to fix list</button>`}
      </div>`).join('')}
      ${!sc.codes.length ? '<div class="banner" style="background:var(--ob);color:var(--of);min-height:56px">No fault codes in this report</div>' : ''}
      ${sc.readings.length ? `<div style="display:flex;flex-direction:column;gap:8px"><span class="lbl">Readings</span><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${sc.readings.map((lv) => `<div class="card col" style="padding:12px"><span class="cap">${esc(lv.n)}</span><span class="num" style="font-size:17px;font-weight:500">${esc(lv.v)}</span></div>`).join('')}</div></div>` : ''}
      <button class="btn bs" data-act="scanreset">Import another</button>
    </div>` : ''}
  </div>`;
}
