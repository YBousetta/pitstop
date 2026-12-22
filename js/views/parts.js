// Reusable pieces of markup: segmented control, switch, sheet frame, form fields.
import { esc } from '../util.js';
import { I, ic } from '../icons.js';

// options: [[value, label], ...]. `act` receives data-v on click.
export function seg(options, cur, act, label, style = '') {
  const n = options.length;
  const i = Math.max(0, options.findIndex((o) => o[0] === cur));
  return `<div class="seg" role="group" aria-label="${esc(label)}" style="grid-template-columns: repeat(${n}, minmax(0, 1fr));${style}">
    <div class="seg-t" aria-hidden="true" style="width: calc((100% - 8px) / ${n}); transform: translateX(${i * 100}%)"></div>
    ${options.map((o) => `<button class="seg-b" data-act="${act}" data-v="${esc(o[0])}" aria-pressed="${o[0] === cur}" style="font-weight:${o[0] === cur ? 600 : 400}">${esc(o[1])}</button>`).join('')}
  </div>`;
}

export const sw = (on, label, act, data = '', live = true) =>
  `<button class="sw" data-act="${act}" ${data} role="switch" aria-checked="${on}" aria-label="${esc(label)}" style="background:${on && live ? 'var(--okd)' : 'var(--tr)'}"><span style="transform:${on ? 'translateX(20px)' : 'none'}"></span></button>`;

export const chk = (on) =>
  `<span class="chk" style="background:${on ? 'var(--ink)' : 'transparent'};border-color:${on ? 'var(--ink)' : 'var(--dash)'}">${I.check(13, 2, on ? 'var(--onink)' : 'transparent')}</span>`;

// A bottom sheet over a scrim. `key` makes its entrance animation play once.
export function sheet(ui, key, title, body, { label, style = '', head, actions = '' } = {}) {
  return `<div class="scrim fade${ui.closing ? ' out' : ''}" data-key="${key}" data-act="scrim">
    <div role="dialog" aria-label="${esc(label || title)}" class="sh sheet" style="${style}">
      <span class="grab"></span>
      <div class="shh">${head || `<span class="sht">${esc(title)}</span>`}${actions}<button class="x" data-act="closesheet" aria-label="Close">${I.close}</button></div>
      ${body}
    </div>
  </div>`;
}

// <label class="fld"> with an input. f = [key, label, placeholder, type, inputmode, span]
export function field(f, value, name) {
  const [key, label, ph, type, im, span] = f;
  return `<label class="fld" style="grid-column:${span}">${esc(label)}<input class="inp" type="${type}" ${im !== 'none' ? `inputmode="${im}"` : ''} value="${esc(value)}" data-in="${name}" data-k="${key}" placeholder="${esc(ph)}"></label>`;
}

// Input with a unit label inside on the right.
export function unitInput({ name, value, unit, ph = '', pad = 56, top = 16, mode = 'decimal', k = '', cls = 'inp num', aria = '' }) {
  return `<span style="position:relative;display:block"><input class="${cls}" ${aria ? `aria-label="${esc(aria)}"` : ''} inputmode="${mode}" value="${esc(value)}" data-in="${name}" data-k="${k}" placeholder="${esc(ph)}" style="padding-right:${pad}px"><span style="position:absolute;right:14px;top:${top}px;font-size:15px;font-weight:500;color:var(--mu)">${esc(unit)}</span></span>`;
}

export const warnBox = (icon, bg, fg) =>
  `<span aria-hidden="true" style="width:40px;height:40px;flex-shrink:0;background:${bg};color:${fg};display:flex;align-items:center;justify-content:center">${icon}</span>`;

export const pageTitle = (t, extra = '') => `<h1 class="h1" style="padding-top:8px;${extra}">${esc(t)}</h1>`;

// Small header buttons, next to close.
export const delBtn = (act, label = 'Delete', data = '') => `<button class="bsm bdel" data-act="${act}" ${data}>${ic('trash', { size: 18, join: true })}${label}</button>`;
export const rcptBtn = (kind, done) =>
  `<label class="bsm bs hbtn" data-key="rcpt-${kind}">${ic('snap', { size: 18, join: true })}${done ? 'Added' : 'Receipt'}<input class="file" type="file" accept="image/*" aria-label="Fill in from a receipt photo" data-file="rcpt" data-kind="${kind}"></label>`;

export const draftLine = () =>
  `<div class="draftline" data-key="draftline"><span style="color:var(--ac);display:flex">${ic('pencil', { size: 18, join: true })}</span><span class="grow">Unfinished</span><button class="bsm bs" data-act="startover" style="background:var(--sf);padding:0 12px;font-size:14px">Start over</button></div>`;
