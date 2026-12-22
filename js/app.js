// The app: state, navigation, event handling and every save flow.
import {
  store, saveDevice, subscribe, car as getCar, saveCar, setKm, addReading, correctKm, addFix, patchFix, removeFix,
  addRecord, savePart, removePart, saveDoc, removeDoc, addScan, removeRecord, records as allRecords, fixes as allFixes,
  parts as allParts, transaction,
} from './store.js';
import { COST_CATS } from './catalog.js';
import { derive, navClassFor, DOC_DEFS } from './context.js';
import { morph } from './morph.js';
import { esc, fmt, intOf, isISO, todayISO, fd, fdS, uid, slug } from './util.js';
import { ic, I } from './icons.js';
import { JOB } from './catalog.js';
import { dieselFor } from './fuelprices.js';
import { parseEvery, everyLabel, parseReport, parseReadings, leadDays, oilState, washState } from './predict.js';
import {
  money, oilForm, emptyForm, editSvcForm, isOil, setOilType, toggleJob, lastSame, saveVisit, svcDirty,
  payForm, editPayForm, blankPayFields, payDirty, savePayment, fuelForm, editFuelForm, fuelDirty, saveFill, deleteEntry, deleteText,
  washForm, editWashForm, saveWash, serviceForm, saveOwnService, deleteOwnService,
} from './forms.js';
import { receiptReader } from './receipt.js';
import { startSync, syncNow, syncState, onSyncChange, connect, disconnect, parseInvite } from './sync.js';
import { putFile, getFile, delFile, load, forget, shrinkImage, urlFor } from './files.js';
import { homeView } from './views/home.js';
import { fixesView } from './views/fixes.js';
import { costsView } from './views/costs.js';
import { remindersView } from './views/reminders.js';
import { settingsView, notifsView, papersView, scanView } from './views/settings.js';
import { logModal, payModal, welcomeModal } from './views/modals.js';
import { sheetsView } from './views/sheets.js';
import { confirmView, receiptView } from './views/overlays.js';
import { recordMeta, entryTitle, costCat } from './visits.js';

const root = document.getElementById('app');
const TAB_SCREENS = ['home', 'fix', 'costs'];
const SCREENS = {
  home: (c) => homeView(c),
  fix: (c, u) => fixesView(c, u),
  costs: (c, u) => costsView(c, u),
  reminders: (c) => remindersView(c),
  settings: (c) => settingsView(c),
  notifs: (c) => notifsView(c),
  glovebox: (c) => papersView(c),
  scan: (c, u) => scanView(c, u),
};

// ---------------------------------------------------------------- state

const blankScan = () => ({ mode: 'idle', text: '', err: '', codes: [], readings: [] });

const ui = {
  screen: 'home', prev: null, nav: 'tab', screenNav: '',
  sheet: null, closing: false, modal: null, mclosing: false,
  fixText: '', fixWhen: 'any', fixOpen: false, showDone: true,
  year: String(new Date().getFullYear()), hf: 'All',
  svc: null, pay: null, fuel: null, wash: null, km: null, setup: null, rem: null, carForm: null,
  jobQuery: '', pickSel: {}, grpOpen: '', usualEdit: false, ns: null, nsClosing: false, fxCost: '', confirm: null, rcpt: null, tabDir: 1,
  syncForm: { owner: '', repo: '', token: '', code: '', err: '', busy: false, invite: false },
  welcome: { name: '', sub: '', km: '', oilAt: '', oilType: 'normal', code: '', err: '' },
  scan: blankScan(), toast: null, debug: false,
};


// ---------------------------------------------------------------- viewport

const BUILD = '15';
const LAYOUT_KEY = 'pitstop.layout';
const savedLayout = () => { try { return localStorage.getItem(LAYOUT_KEY) || ''; } catch { return ''; } };

// Installed iPhone apps can report a layout height shorter than the screen (by the status bar), which
// leaves a strip under the tab bar and sheets. Measure, and in standalone mode never go below the screen.
const docEl = document.documentElement;
const isStandalone = () => navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
function fitViewport() {
  const vv = window.visualViewport;
  if (kbOn || (vv && keyboardShown(vv.height))) return;
  let h = Math.max(window.innerHeight, docEl.clientHeight, vv ? Math.round(vv.height + vv.offsetTop) : 0);
  const portrait = window.innerHeight >= window.innerWidth;
  if (isStandalone() && portrait) h = Math.max(h, screen.height, screen.width);
  // Decided only by whether this is an installed app, never by the measured height: the measured height
  // changes when the layout changes, and deciding from it made the two layouts flip back and forth.
  const mode = savedLayout() || (isStandalone() && portrait ? 'tall' : 'fixed');
  docEl.classList.toggle('standalone', isStandalone());
  docEl.classList.toggle('tall', mode === 'tall');
  docEl.style.setProperty('--app-h', h + 'px');
  if (ui.debug) render();
}
['resize', 'orientationchange', 'pageshow'].forEach((ev) => window.addEventListener(ev, () => setTimeout(fitViewport, ev === 'orientationchange' ? 300 : 0)));
window.visualViewport?.addEventListener('resize', fitViewport);
root.addEventListener('focusout', () => setTimeout(fitViewport, 120));

// ---- on-screen keyboard
// iOS keeps the layout viewport the same size when the keyboard opens and pans the visible part instead.
// So while a field has focus and the visible viewport is much shorter than usual, the app is fitted to
// the visible part (above the keyboard), and the focused field is scrolled into view inside it.
const isField = (el) => !!el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !['checkbox', 'radio', 'button', 'submit', 'file', 'range'].includes(el.type);
let kbOn = false;
let vvBase = window.visualViewport ? window.visualViewport.height : window.innerHeight;
let scrollTimer = 0;
function keyboardShown(vvH) {
  return isField(document.activeElement) && vvH < vvBase - 100;
}
function kbApply(vvH, vvTop = 0) {
  if (keyboardShown(vvH)) {
    kbOn = true;
    docEl.classList.add('kb');
    docEl.style.setProperty('--kb-top', Math.round(vvTop) + 'px');
    docEl.style.setProperty('--kb-h', Math.round(vvH) + 'px');
    docEl.style.setProperty('--app-h', Math.round(vvH) + 'px');
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const el = document.activeElement;
      if (isField(el)) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    }, 80);
  } else if (kbOn) {
    kbOn = false;
    docEl.classList.remove('kb');
    docEl.style.removeProperty('--kb-top');
    docEl.style.removeProperty('--kb-h');
    fitViewport();
    setTimeout(() => {
      if (!isField(document.activeElement) && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
    }, 60);
  } else if (!isField(document.activeElement)) {
    vvBase = Math.max(vvBase, vvH);
  }
}
const kbSync = () => {
  const vv = window.visualViewport;
  if (vv) kbApply(vv.height, vv.offsetTop);
};
window.visualViewport?.addEventListener('resize', kbSync);
window.visualViewport?.addEventListener('scroll', kbSync);
// the keyboard animates in, so look again a couple of times after focus
root.addEventListener('focusin', () => [60, 250, 500].forEach((ms) => setTimeout(kbSync, ms)));
root.addEventListener('focusout', () => [80, 300].forEach((ms) => setTimeout(kbSync, ms)));
window.addEventListener('orientationchange', () => { vvBase = 0; setTimeout(() => { vvBase = window.visualViewport?.height || window.innerHeight; }, 400); });
fitViewport();

function measure() {
  const probe = (css) => {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;${css}`;
    document.body.appendChild(d);
    const v = Math.round(d.getBoundingClientRect().height);
    d.remove();
    return v;
  };
  const vv = window.visualViewport;
  const r = root.getBoundingClientRect();
  return [
    `standalone ${isStandalone()} (nav ${navigator.standalone}) ios ${/iPhone|iPad/.test(navigator.userAgent)}`,
    `screen ${screen.width}x${screen.height}  window ${innerWidth}x${innerHeight}`,
    `visual ${vv ? Math.round(vv.width) + 'x' + Math.round(vv.height) + ' +' + Math.round(vv.offsetTop) : 'n/a'}  html ${docEl.clientWidth}x${docEl.clientHeight}`,
    `vh ${probe('height:100vh')}  svh ${probe('height:100svh')}  lvh ${probe('height:100lvh')}  dvh ${probe('height:100dvh')}`,
    `safe top ${probe('height:env(safe-area-inset-top)')}  bottom ${probe('height:env(safe-area-inset-bottom)')}`,
    `--app-h ${docEl.style.getPropertyValue('--app-h')}  app ${Math.round(r.top)}..${Math.round(r.bottom)} (${Math.round(r.height)})`,
    `layout ${docEl.classList.contains('tall') ? 'tall' : 'fixed'} (${savedLayout() || 'auto'})  doc ${docEl.scrollHeight}  build ${BUILD}`,
  ].join('\n');
}

// ---------------------------------------------------------------- render

// Floating glass bar: the three screens with a highlight that slides to the chosen one, then Add.
const TABS = [['home', 'Home', 'home'], ['fix', 'Fixes', 'wrench'], ['costs', 'Costs', 'bars']];
function tabsHtml(c, screen = ui.screen) {
  const i = Math.max(0, TAB_SCREENS.indexOf(screen));
  // the front edge of the pane leads, the back edge follows
  const move = (ui.tabDir < 0 ? ['--nl .28s', '--nr .5s'] : ['--nr .28s', '--nl .5s']).map((x) => `${x} cubic-bezier(.4,0,.1,1)`).join(', ');
  const open = c.open.length;
  return `<div class="navfade" data-key="navfade" aria-hidden="true"></div>
  <nav class="tabs glass" data-key="tabs" aria-label="Main">
    ${TABS.map(([id, label, icon]) => `<button class="tab" data-act="tab" data-to="${id}" aria-label="${id === 'fix' && open ? `${label}, ${open} open` : label}" ${screen === id ? 'aria-current="page"' : ''}>${ic(icon, { size: 24 })}</button>`).join('')}
    <span class="tab-hl" aria-hidden="true" style="--nl:${5 + 56 * i}px;--nr:${183 - 56 * i}px;transition:${move}">${TABS.map(([, , icon]) => `<span>${ic(icon, { size: 24 })}</span>`).join('')}</span>
    <span class="tab-div" aria-hidden="true"></span>
    <button class="tab tab-add" data-act="openadd" aria-label="Add">${I.plus(24, 2)}</button>
    ${open ? `<span class="tab-n num" aria-hidden="true">${open}</span>` : ''}
  </nav>`;
}

function render() {
  if (busy) {
    pendingRender = true;
    return;
  }
  const c = derive(ui);
  if (c.years && !c.years.includes(ui.year)) ui.year = String(c.year);
  let html = '<div class="status"></div>';
  if (!c.car) {
    html += welcomeModal(c, ui);
  } else {
    const plain = !TAB_SCREENS.includes(ui.screen);
    html += `<div class="scroll" data-key="scroll"><div class="page${plain ? ' plain' : ''}" data-key="page">${SCREENS[ui.screen](c, ui)}</div></div>`;
    if (!plain) html += tabsHtml(c);
    if (ui.modal === 'log' && ui.svc) html += logModal(c, ui);
    if (ui.modal === 'pay' && ui.pay) html += payModal(c, ui);
    html += sheetsView(c, ui);
    html += receiptView(ui) + confirmView(ui);
  }
  if (ui.debug) {
    html += `<div class="dbg" data-key="dbg"><pre>${esc(measure())}</pre><div class="g2"><button class="bsm bs" data-act="dbgtick">Test haptic</button><button class="bsm bs" data-act="dbglayout">Layout: ${savedLayout() || 'auto'}</button></div><button class="bsm bs" data-act="dbgclose">Close</button></div>`;
  }
  if (ui.toast) {
    const bare = !c.car || !TAB_SCREENS.includes(ui.screen) || ui.modal;
    html += `<div class="toast pop${bare ? ' bare' : ''}${ui.modal && !ui.sheet ? ' lift' : ''}" data-key="toast-${ui.toast.id}" role="status"><span style="padding:0 16px">${esc(ui.toast.msg)}</span>${ui.toast.undo ? '<button data-act="undo">Undo</button>' : ''}</div>`;
  }
  morph(root, html);
  loadFiles(c);
}

// Photos and scans live in IndexedDB; load what the open screen needs, then draw again once.
let loadingKey = '';
function loadFiles(c) {
  if (!c.car) return;
  const keys = [];
  if (ui.sheet?.type === 'fix') keys.push('fix:' + ui.sheet.id);
  if (ui.screen === 'glovebox' || ui.sheet?.type === 'doc') c.docDefs.filter((d) => d.has).forEach((d) => keys.push('doc:' + d.id));
  const need = keys.filter((k) => !urlFor(k));
  const sig = need.join('|');
  if (!need.length || sig === loadingKey) return;
  loadingKey = sig;
  Promise.all(need.map(load)).then((r) => {
    loadingKey = '';
    if (r.some(Boolean)) render();
  });
}

let toastTimer = null;
let undoFn = null;
function toast(msg, undo) {
  clearTimeout(toastTimer);
  undoFn = undo || null;
  ui.toast = { id: Date.now(), msg, undo: !!undo };
  render();
  toastTimer = setTimeout(() => {
    ui.toast = null;
    undoFn = null;
    render();
  }, undo ? 5000 : 3500);
}

// ---------------------------------------------------------------- navigation

const PUSH_SCREENS = ['reminders', 'settings', 'notifs', 'glovebox', 'scan'];
const CHILD_SCREENS = ['notifs', 'glovebox', 'scan'];
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const easeOut = (k) => 1 - Math.pow(1 - k, 4);
const PARALLAX = 28; // % the screen underneath travels while the top one slides

// While a slide or a drag runs, `busy` holds back renders so the morph cannot reset the transforms.
let busy = false;
let pendingRender = false;
let peek = null;
let hist = 0;
let ignorePop = 0;

const topEl = () => root.querySelector('.scroll');
const backTarget = () => ui.prev || (CHILD_SCREENS.includes(ui.screen) ? 'settings' : 'home');
const canBack = () => PUSH_SCREENS.includes(ui.screen) && !ui.sheet && !ui.modal && !ui.confirm && !ui.closing && !ui.mclosing;

function release() {
  busy = false;
  if (pendingRender) {
    pendingRender = false;
    render();
  }
}

// A static copy of another screen, drawn underneath the one that is sliding.
function mountPeek(screen) {
  const c = derive(ui);
  const view = { ...c, navClass: '', backLabel: CHILD_SCREENS.includes(screen) ? 'Settings' : 'Home' };
  const plain = !TAB_SCREENS.includes(screen);
  peek = document.createElement('div');
  peek.className = 'app peek-layer';
  peek.setAttribute('aria-hidden', 'true');
  peek.inert = true;
  peek.innerHTML = `<div class="status"></div><div class="scroll"><div class="page${plain ? ' plain' : ''}">${SCREENS[screen](view, ui)}</div></div>${plain ? '' : tabsHtml(c, screen)}<div class="peek-dim"></div>`;
  document.body.insertBefore(peek, root);
  document.body.classList.add('swiping');
}
function unmountPeek() {
  peek?.remove();
  peek = null;
  document.body.classList.remove('swiping');
}
// p = 0: top screen in place. p = 1: top screen fully off to the right.
function setP(p) {
  const t = topEl();
  if (t) t.style.transform = p > 0 ? `translate3d(${(p * root.clientWidth).toFixed(1)}px,0,0)` : '';
  peek?.style.setProperty('--p', p.toFixed(4));
}
function tween(from, to, ms, onUpdate) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      onUpdate(from + (to - from) * easeOut(k));
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function go(to, nav = 'tab') {
  if (to === ui.screen && !ui.sheet && !ui.modal) return;
  const from = ui.screen;
  const slide = nav === 'push' && !reduced() && !busy;
  if (slide) mountPeek(from);
  if (TAB_SCREENS.includes(from) && TAB_SCREENS.includes(to)) ui.tabDir = TAB_SCREENS.indexOf(to) < TAB_SCREENS.indexOf(from) ? -1 : 1;
  ui.prev = nav === 'push' ? from : null;
  ui.screen = to;
  ui.nav = nav;
  ui.screenNav = nav === 'push' || nav === 'pop' ? '' : navClassFor(nav);
  ui.sheet = null;
  ui.closing = false;
  ui.fixOpen = false;
  if (nav === 'push') {
    try {
      history.pushState({ pitstop: 1 }, '');
      hist++;
    } catch {}
  }
  render();
  topEl()?.scrollTo(0, 0);
  if (slide) {
    busy = true;
    setP(1);
    tween(1, 0, 380, setP).then(() => {
      setP(0);
      unmountPeek();
      release();
    });
  }
}

// Leave a pushed screen without any animation (the animation already happened, or the browser did it).
function finishBack() {
  ui.screen = backTarget();
  ui.prev = null;
  ui.nav = 'pop';
  ui.screenNav = '';
  ui.sheet = null;
  ui.closing = false;
  busy = false;
  pendingRender = false;
  render();
  const t = topEl();
  if (t) {
    t.style.transform = '';
    t.scrollTo(0, 0);
  }
  unmountPeek();
  if (hist > 0) {
    hist--;
    ignorePop++;
    try {
      history.back();
    } catch {
      ignorePop--;
    }
  }
}

function back() {
  if (!canBack() || busy) return;
  if (reduced()) return finishBack();
  busy = true;
  mountPeek(backTarget());
  setP(0);
  tween(0, 1, 340, setP).then(finishBack);
}

// Swipe from the left edge to go back, with the previous screen following underneath.
const EDGE = 26;
let drag = null;
document.addEventListener('touchstart', (e) => {
  if (drag || busy || e.touches.length !== 1 || !canBack()) return;
  const t = e.touches[0];
  if (t.clientX > EDGE) return;
  drag = { x0: t.clientX, y0: t.clientY, dx: 0, vx: 0, lastX: t.clientX, lastT: performance.now(), locked: false };
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (!drag) return;
  const t = e.touches[0];
  const dx = t.clientX - drag.x0;
  const dy = t.clientY - drag.y0;
  if (!drag.locked) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return void (drag = null);
    if (dx < 10 || dx < Math.abs(dy) * 1.2) return;
    drag.locked = true;
    busy = true;
    mountPeek(backTarget());
    document.activeElement?.blur?.();
  }
  e.preventDefault();
  const now = performance.now();
  if (now > drag.lastT) drag.vx = 0.8 * drag.vx + 0.2 * ((t.clientX - drag.lastX) / (now - drag.lastT));
  drag.lastX = t.clientX;
  drag.lastT = now;
  drag.dx = Math.max(0, dx);
  setP(Math.min(1, drag.dx / root.clientWidth));
}, { passive: false });

async function endDrag() {
  const d = drag;
  drag = null;
  if (!d?.locked) return;
  const p = Math.min(1, d.dx / root.clientWidth);
  if (p > 0.33 || (d.vx > 0.5 && d.dx > 40)) {
    haptic();
    await tween(p, 1, Math.max(150, 320 * (1 - p)), setP);
    finishBack();
  } else {
    await tween(p, 0, Math.max(150, 120 + 220 * p), setP);
    setP(0);
    unmountPeek();
    release();
  }
}
document.addEventListener('touchend', endDrag);
document.addEventListener('touchcancel', endDrag);

// The browser's own back (Android button, Safari edge swipe) does the same thing.
window.addEventListener('popstate', () => {
  if (ignorePop > 0) return void ignorePop--;
  if (hist > 0) hist--;
  if (canBack() && !busy) {
    hist = Math.max(0, hist);
    const keep = hist;
    finishBack();
    hist = keep;
  }
});

// A small tick under the finger. Android vibrates. iPhones have no vibrate API: toggling a hidden
// <input type="checkbox" switch> from a tap makes Safari play its switch haptic (iOS 17.4+, unofficial).
let lastTick = 0;
function iosTick() {
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.display = 'none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  document.head.removeChild(label);
}
function haptic(ms = 8) {
  const now = performance.now();
  if (now - lastTick < 40) return;
  lastTick = now;
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
    else iosTick();
  } catch {}
}

// A sheet or form opening covers where the toast sits; only an Undo is worth keeping on top of it.
function clearNotice() {
  if (ui.toast && !ui.toast.undo) {
    clearTimeout(toastTimer);
    ui.toast = null;
  }
}
function openSheet(type, extra = {}) {
  clearNotice();
  ui.ns = null;
  ui.nsClosing = false;
  ui.sheet = { type, ...extra };
  ui.closing = false;
  render();
}
function closeSheet(after) {
  if (!ui.sheet || ui.closing) return;
  ui.closing = true;
  render();
  setTimeout(() => {
    ui.sheet = null;
    ui.closing = false;
    render();
    after?.();
  }, 200);
}
function closeNs() {
  if (!ui.ns || ui.nsClosing) return;
  ui.nsClosing = true;
  render();
  setTimeout(() => {
    ui.ns = null;
    ui.nsClosing = false;
    render();
  }, 200);
}
function openModal(kind) {
  clearNotice();
  ui.sheet = null;
  ui.modal = kind;
  ui.nav = 'modal';
  ui.mclosing = false;
  render();
}
function closeModal() {
  if (!ui.modal || ui.mclosing) return;
  if (!ui.closing) ui.sheet = null; // a sheet already on its way out finishes its own slide
  ui.mclosing = true;
  render();
  setTimeout(() => {
    ui.modal = null;
    ui.mclosing = false;
    ui.svc = null;
    ui.pay = null;
    render();
  }, 250);
}

// ---------------------------------------------------------------- helpers

const car = () => getCar();
const text = (v) => String(v ?? '').trim();

function shareText(text, title) {
  if (navigator.share) return navigator.share({ title, text }).catch(() => {});
  return navigator.clipboard?.writeText(text).then(() => toast('Copied to clipboard')).catch(() => toast('Could not copy'));
}

function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function exportCsv() {
  const c = derive(ui);
  const rows = [['Date', 'Type', 'What', 'Details', 'MAD', 'Km']];
  [...c.records].reverse().forEach((r) => rows.push([r.date, COST_CATS.find((k) => k[0] === costCat(r))?.[1] || r.kind, entryTitle(r), recordMeta(r, c.fillById[r.fillId], '').split(' · ').slice(1).join(' · '), r.cost || 0, r.km || '']));
  const text = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  const blob = new Blob(['\ufeff' + text], { type: 'text/csv' });
  const name = `pitstop-costs-${todayISO()}.csv`;
  if (navigator.canShare?.({ files: [new File([blob], name, { type: 'text/csv' })] })) {
    navigator.share({ files: [new File([blob], name, { type: 'text/csv' })] }).catch(() => {});
  } else download(name, blob);
}

function backup() {
  const blob = new Blob([JSON.stringify(store.data, null, 1)], { type: 'application/json' });
  download(`pitstop-backup-${todayISO()}.json`, blob);
  saveDevice({ lastBackup: todayISO() });
  toast('Backup downloaded');
}

// ---------------------------------------------------------------- unfinished forms

// 'log' is the service form; the receipt screens call it 'svc'
const formOf = (kind) => (kind === 'fuel' ? ui.fuel : kind === 'pay' ? ui.pay : ui.svc);
const DRAFT_KEYS = {
  fuel: ['mad', 'brand', 'date', 'price', 'typed', 'more', 'rcptDone'],
  log: ['order', 'data', 'type', 'garage', 'paid', 'date', 'km', 'ticks', 'repeated', 'rcptDone'],
  pay: ['type', 'f', 'rem', 'lead', 'rcptDone'],
};
const dirty = { fuel: fuelDirty, log: svcDirty, pay: payDirty };

function saveDraft(kind) {
  const form = formOf(kind);
  const copy = JSON.parse(JSON.stringify(Object.fromEntries(DRAFT_KEYS[kind].map((k) => [k, form[k]]))));
  copy.hasPhoto = !!form.receipt;
  form.stashed = true;
  if (form.receipt) putFile('draft:' + kind, form.receipt);
  else delFile('draft:' + kind);
  saveDevice({ drafts: { ...store.device.drafts, [kind]: copy } });
}
function clearDraft(kind) {
  if (!store.device.drafts?.[kind]) return;
  const drafts = { ...store.device.drafts };
  delete drafts[kind];
  delFile('draft:' + kind);
  saveDevice({ drafts });
}
// A form as it was left, on top of a fresh one.
function fromDraft(kind, fresh) {
  const d = JSON.parse(JSON.stringify(store.device.drafts[kind]));
  const hasPhoto = d.hasPhoto;
  delete d.hasPhoto;
  const form = { ...fresh, ...d, fromDraft: true };
  if (hasPhoto) getFile('draft:' + kind).then((b) => b && (form.receipt = b));
  return form;
}
// Keep a filled form, or forget the old copy when it has been emptied. Returns true when something was kept.
function keep(kind) {
  const form = formOf(kind);
  if (!form || form.editId) return false;
  if (dirty[kind](form)) return saveDraft(kind), true;
  if (form.fromDraft || form.stashed) clearDraft(kind);
  return false;
}

// Closing by hand (X, tap outside, Escape). Saving and deleting close without keeping anything.
function dismissSheet() {
  if (!ui.sheet || ui.closing) return;
  // Leaving the job list with no job picked leaves the service too.
  const empty = ui.sheet.type === 'jobs' && !ui.svc.order.length;
  if (empty && ui.modal) {
    closeSheet();
    return dismissModal();
  }
  const kind = empty ? 'log' : ui.sheet.type === 'fuel' ? 'fuel' : null;
  const kept = kind && keep(kind);
  closeSheet();
  if (kept) toast(kind === 'log' ? 'Unfinished service kept under Add' : 'Unfinished fill-up kept under Add');
}
function dismissModal() {
  if (!ui.modal || ui.mclosing) return;
  const kind = ui.modal;
  const kept = keep(kind);
  closeModal();
  if (kept) toast(kind === 'log' ? 'Unfinished service kept under Add' : 'Unfinished payment kept under Add');
}

// iOS can drop a backgrounded app, so what is being typed is kept as soon as it leaves the screen.
function stashOpenForm() {
  if (ui.sheet?.type === 'fuel') keep('fuel');
  else if (ui.modal) keep(ui.modal);
}

// ---------------------------------------------------------------- opening forms

function openLog(first) {
  const draft = store.device.drafts?.log;
  if (draft && (first !== 'oil' || draft.data.oil)) {
    ui.svc = fromDraft('log', emptyForm());
    return ui.svc.order.length ? openModal('log') : openPicker();
  }
  if (first === 'oil') {
    ui.svc = oilForm(oilState(car(), allRecords()).type);
    return openModal('log');
  }
  ui.svc = emptyForm();
  openPicker();
}
function openPicker() {
  ui.jobQuery = '';
  ui.pickSel = {};
  ui.grpOpen = '';
  ui.usualEdit = false;
  openSheet('jobs');
}
// Put the ticked jobs (and any tapped one) on the visit, then show the form.
function addPicks(ids = []) {
  for (const id of [...Object.keys(ui.pickSel).filter((k) => ui.pickSel[k]), ...ids]) if (!ui.svc.data[id]) toggleJob(ui.svc, id);
  ui.pickSel = {};
  leavePicker();
}
function openWash() {
  ui.wash = washForm();
  openSheet('wash');
}
// The form opens once there's a job to put in it; until then the list stands alone.
function leavePicker() {
  if (!ui.modal) Object.assign(ui, { modal: 'log', nav: 'modal', mclosing: false });
  closeSheet();
}
function openPay(type) {
  const draft = store.device.drafts?.pay;
  ui.pay = draft && (!type || draft.type === type) ? fromDraft('pay', payForm()) : payForm(type || 'ins');
  openModal('pay');
}
function openFuel() {
  ui.fuel = store.device.drafts?.fuel ? fromDraft('fuel', fuelForm()) : fuelForm();
  openSheet('fuel');
}
function openRecord(id) {
  const r = store.data.records[id];
  if (!r) return;
  if (r.kind === 'Fuel') {
    ui.fuel = editFuelForm(id);
    openSheet('fuel');
  } else if (r.kind === 'Wash') {
    ui.wash = editWashForm(id);
    openSheet('wash');
  } else if (r.kind === 'Yearly') {
    ui.pay = editPayForm(id);
    openModal('pay');
  } else {
    ui.svc = editSvcForm(id);
    openModal('log');
  }
}
function openKm() {
  if (!car()) return;
  ui.km = { draft: fmt(derive(ui).km.est), err: '' };
  openSheet('km');
}

// ---------------------------------------------------------------- the delete question

function ask(question) {
  ui.confirm = { yes: 'Delete', ...question };
  document.activeElement?.blur?.();
  render();
}
function closeConfirm() {
  if (!ui.confirm || ui.confirm.closing) return;
  const q = ui.confirm;
  q.closing = true;
  render();
  setTimeout(() => {
    if (ui.confirm === q) ui.confirm = null;
    render();
  }, 200);
}

function askDeleteEntry(id, close) {
  const r = store.data.records[id];
  if (!r) return;
  const { what, title, lead } = deleteText(r);
  ask({
    t: `Delete this ${what}?`,
    sub: [lead, r.cost ? `${fmt(r.cost)} MAD` : '', fd(r.date)].filter(Boolean).join(' · '),
    go: () => {
      const undo = deleteEntry(id);
      close();
      toast(`${title} deleted`, undo);
    },
  });
}

// ---------------------------------------------------------------- saves

const keepPhoto = (form, id) => form.receipt && putFile('receipt:' + id, form.receipt);
const usedDraft = (form, kind) => (form.fromDraft || form.stashed) && clearDraft(kind);
const brandLabel = (b) => (b === 'TotalEnergies' ? 'Total' : b);

function saveFuel() {
  const f = ui.fuel;
  const r = saveFill(f);
  if (r.err) {
    f.err = r.err;
    if (r.field === 'price') f.more = true;
    return render();
  }
  keepPhoto(f, r.id);
  if (!f.editId) usedDraft(f, 'fuel');
  closeSheet();
  if (f.editId) toast('Changes saved', r.undo);
  else toast(`Fill-up saved · ${fmt(r.l, 1)} L${r.brand === 'Other' ? '' : ` at ${brandLabel(r.brand)}`}`);
}

function saveWashSheet() {
  const w = ui.wash;
  const r = saveWash(w);
  if (r.err) return (w.err = r.err), render();
  closeSheet();
  if (w.editId) return toast('Changes saved', r.undo);
  const next = washState(car(), allRecords(), todayISO());
  toast(`Car wash saved${next.on && next.due ? `. Next one ${fdS(next.due)}` : ''}`, r.undo);
}

function saveServiceSheet() {
  const f = ui.ns;
  const isNew = !f.id;
  const r = saveOwnService(f);
  if (r.err) return (f.err = r.err), render();
  if (isNew) {
    const name = text(f.n);
    ui.ns = null;
    addPicks([r.id]);
    return toast(`${name} added to your usual`);
  }
  closeNs();
  toast('Changes saved', r.undo);
}

function saveKmSheet() {
  const k = ui.km;
  const c = car();
  const v = intOf(k.draft);
  if (!v) return (k.err = 'Add the mileage'), render();
  if (v < c.km) return (k.err = `It can't be lower than ${fmt(c.km)} km`), render();
  setKm(v);
  closeSheet();
  toast('Mileage updated');
}

function saveSvc() {
  const s = ui.svc;
  const r = saveVisit(s);
  if (r.err) return toast(r.err);
  keepPhoto(s, r.id);
  if (!s.editId) usedDraft(s, 'log');
  closeModal();
  if (s.editId) return toast('Changes saved', r.undo);
  if (r.oil) {
    const next = oilState(car(), allRecords());
    return toast(`Saved. Next one is ${next.type}, at ${fmt(next.due)} km`);
  }
  toast(r.reminders ? `Service saved · ${r.reminders} ${r.reminders === 1 ? 'reminder' : 'reminders'} set` : 'Service saved');
}

function savePay() {
  const p = ui.pay;
  const r = savePayment(p);
  if (r.err) return (p.err = r.err), render();
  keepPhoto(p, r.id);
  if (!p.editId) usedDraft(p, 'pay');
  closeModal();
  if (p.editId) return toast('Changes saved', r.undo);
  const remind = p.rem && p.type !== 'other';
  toast(remind ? `Payment saved · reminder ${p.lead} before` : 'Payment saved');
  if (remind) saveDevice({ lead: leadFor(p.lead) });
}
// The reminder window is a device setting; widen it if the person asked for more notice.
function leadFor(lead) {
  const want = { '1 week': 7, '2 weeks': 14, '1 month': 30 }[lead] || 14;
  const cur = leadDays(store.device.lead);
  return want > cur ? (want >= 30 ? '30 days' : want >= 14 ? '2 weeks' : '1 week') : store.device.lead;
}

// ---------------------------------------------------------------- receipt photo

async function openReceipt(kind, file) {
  const form = formOf(kind);
  if (!form) return;
  const blob = await shrinkImage(file, 1600, 0.85);
  const fuelPrice = () => (form.typed ? form.price : dieselFor(form.date, form.brand, car().prices).v.toFixed(2));
  const f = kind === 'fuel' ? { amt: form.mad, date: form.date, price: fuelPrice() }
    : kind === 'svc' ? { amt: form.paid, date: form.date, place: form.garage }
    : { amt: form.f.amt, date: form.f.paid, place: form.f.who };
  const r = { kind, blob, url: URL.createObjectURL(blob), stage: receiptReader.read ? 'read' : 'check', f, unsure: [], place: kind === 'svc' || (kind === 'pay' && form.type === 'ins') };
  ui.rcpt = r;
  render();
  if (!receiptReader.read) return;
  try {
    const got = await receiptReader.read(blob, kind);
    if (ui.rcpt !== r) return;
    for (const k of ['amt', 'date', 'place', 'price']) if (got[k]) r.f[k] = String(got[k]);
    r.unsure = got.unsure || [];
  } catch (e) {
    console.warn(e);
    if (ui.rcpt !== r) return;
    toast('Could not read it. Type the values.');
  }
  r.stage = 'check';
  render();
}
function closeReceipt() {
  if (!ui.rcpt) return;
  URL.revokeObjectURL(ui.rcpt.url);
  ui.rcpt = null;
  render();
}
function useReceipt() {
  const r = ui.rcpt;
  const form = formOf(r.kind);
  const { amt, date, place, price } = r.f;
  if (r.kind === 'fuel') {
    if (amt) form.mad = amt;
    if (isISO(date)) form.date = date;
    if (price && money(price) !== dieselFor(form.date, form.brand, car().prices).v) Object.assign(form, { price, typed: true });
  } else if (r.kind === 'svc') {
    if (amt) Object.assign(form, { paid: amt, repeated: false });
    if (isISO(date)) form.date = date;
    if (place) form.garage = place;
  } else {
    if (amt) form.f.amt = amt;
    if (isISO(date)) form.f.paid = date;
    if (place && form.type === 'ins') form.f.who = place;
  }
  form.receipt = r.blob;
  form.rcptDone = true;
  form.err = '';
  closeReceipt();
}

// ---------------------------------------------------------------- setup and settings

function saveWelcome() {
  const w = ui.welcome;
  const name = text(w.name);
  const km = intOf(w.km);
  if (!name) return (w.err = 'Add your car name'), render();
  if (!text(w.km)) return (w.err = 'Add the current mileage'), render();
  const oilAt = text(w.oilAt) ? intOf(w.oilAt) : km;
  if (oilAt > km) return (w.err = "Last oil change can't be above the current mileage."), render();
  saveCar({ name, sub: text(w.sub), km, oilAt, oilType: w.oilType, oilSetAt: Date.now(), beltEvery: 0, beltLast: 0, insDate: '', vtDate: '', prices: {} });
  addReading(km);
  ui.screen = 'home';
  ui.screenNav = '';
  render();
}

async function welcomeJoin() {
  const w = ui.welcome;
  try {
    const cfg = parseInvite(w.code);
    w.err = '';
    render();
    await connect(cfg);
    if (!car()) w.err = 'Connected, but that data has no car yet. Set it up on the other phone first.';
  } catch (e) {
    w.err = e.message || 'Could not connect';
  }
  render();
}

function saveSetup() {
  const s = ui.setup;
  const c = car();
  const patch = {};
  if (!c.insDate && s.ins) {
    if (!isISO(s.ins)) return toast('Pick a valid insurance date');
    patch.insDate = s.ins;
  }
  if (!c.vtDate && s.vt) {
    if (!isISO(s.vt)) return toast('Pick a valid visite technique date');
    patch.vtDate = s.vt;
  }
  if (!c.beltEvery && intOf(s.belt)) {
    patch.beltEvery = intOf(s.belt);
    patch.beltLast = text(s.beltLast) ? intOf(s.beltLast) : c.km;
  }
  if (!Object.keys(patch).length) return toast('Add at least one date or interval');
  saveCar(patch);
  closeSheet();
  toast('Reminders saved');
}

function openRem(id) {
  const c = car();
  const ctx = derive(ui);
  const row = ctx.rows.find((r) => r.id === id);
  if (!row) return;
  if (row.kind === 'wash') ui.rem = { kind: 'wash', n: 'Car wash', on: ctx.wash.on, every: ctx.wash.every };
  else if (row.kind === 'oil') ui.rem = { kind: 'oil', n: 'Oil change', lastKm: String(ctx.oil.lastKm), type: ctx.oil.lastType };
  else if (row.kind === 'belt') ui.rem = { kind: 'belt', n: row.n, every: c.beltEvery ? String(c.beltEvery) : '', lastKm: c.beltLast ? String(c.beltLast) : '' };
  else if (row.kind === 'vt' || row.kind === 'ins') ui.rem = { kind: row.kind, n: row.n, date: c[row.kind === 'vt' ? 'vtDate' : 'insDate'] || '' };
  else if (row.kind === 'vig') ui.rem = { kind: 'vig', n: row.n };
  else {
    const p = row.part;
    ui.rem = { kind: 'part', n: p.n, id: p.id, isNew: false, every: everyLabel({ km: p.everyKm, months: p.everyMonths }), date: p.lastDate || '', lastKm: p.lastKm != null ? String(p.lastKm) : '', err: '' };
  }
  openSheet('rem');
}

// A hand-entered last oil change replaces whatever the logged entries said.
function setLastOil(km, type) {
  const o = oilState(car(), allRecords());
  if (km !== o.lastKm || type !== o.lastType) saveCar({ oilAt: km, oilType: type, oilSetAt: Date.now() });
}

function saveRem() {
  const r = ui.rem;
  const c = car();
  if (r.kind === 'wash') {
    saveCar({ washOn: r.on, washEvery: r.every });
  } else if (r.kind === 'oil') {
    const km = text(r.lastKm) ? intOf(r.lastKm) : c.km;
    if (km > c.km) return toast("Last oil change can't be above the current mileage");
    setLastOil(km, r.type);
  } else if (r.kind === 'belt') {
    if (!intOf(r.every)) return toast('Add how often');
    saveCar({ beltEvery: intOf(r.every), beltLast: text(r.lastKm) ? intOf(r.lastKm) : c.km });
  } else if (r.kind === 'vt' || r.kind === 'ins') {
    if (!isISO(r.date)) return toast('Pick a date');
    saveCar({ [r.kind === 'vt' ? 'vtDate' : 'insDate']: r.date });
  } else {
    const e = parseEvery(r.every);
    if (!e.km && !e.months) return (r.err = 'Add how often, like 40,000 km or 2 years'), render();
    if (r.date && !isISO(r.date)) return (r.err = 'Pick a valid date'), render();
    const lastKm = text(r.lastKm) ? intOf(r.lastKm) : e.km ? c.km : null;
    const lastDate = r.date || (e.months ? todayISO() : '');
    savePart({ id: r.id || slug(r.n), n: r.n, everyKm: e.km, everyMonths: e.months, lastKm, lastDate });
  }
  closeSheet();
  toast('Reminder saved');
}

function saveCarForm() {
  const k = ui.carForm;
  if (!text(k.name)) return (k.err = 'Add your car name'), render();
  if (!text(k.km)) return (k.err = 'Add the current mileage'), render();
  const km = intOf(k.km);
  const oilAt = text(k.oilAt) ? intOf(k.oilAt) : km;
  if (oilAt > km) return (k.err = "Last oil change can't be above the current mileage."), render();
  const c = car();
  setLastOil(oilAt, k.oilType);
  saveCar({ name: text(k.name), sub: text(k.sub) });
  if (km !== c.km) correctKm(km);
  closeSheet();
  toast('Car updated');
}

// Fix list
function fixShare() {
  const c = derive(ui);
  const list = [...c.openSoon, ...c.openNext];
  const lines = list.map((f) => `- ${f.t}${f.note ? ` (${f.note})` : ''}`);
  shareText(`${c.car.name} · ${fmt(c.car.km)} km\nPlease also check:\n${lines.join('\n')}`, 'Fix list');
}

function fixDone(f, cost) {
  const today = todayISO();
  patchFix(f.id, { done: true, fixedOn: today, cost: cost || 0 });
  let rid = null;
  if (cost > 0) {
    rid = 'c_fx_' + f.id;
    addRecord({ id: rid, kind: 'Repairs', date: today, cost, km: car().km, title: f.t, meta: `${fmt(car().km)} km · From your fix list`, fixId: f.id });
  }
  return rid;
}

function scanAdd(i) {
  const k = ui.scan.codes[i];
  if (!k || k.added) return;
  addFix({ t: `${k.code} · ${k.desc}`, when: 'soon', note: k.status ? `Car scan: ${k.status}` : 'From a car scan' });
  k.added = true;
  render();
  toast('Added to your fix list');
}

// ---------------------------------------------------------------- notifications

function notifyIfDue() {
  const dev = store.device;
  if (!dev.notif.all || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const [hh, mm] = String(dev.notifTime || '09:00').split(':').map(Number);
  const now = new Date();
  if (now.getHours() * 60 + now.getMinutes() < hh * 60 + (mm || 0)) return;
  if (!car()) return;
  const c = derive(ui);
  const today = c.today;
  const sent = { ...dev.lastNotified };
  const out = [];
  const add = (key, title, body) => {
    if (sent[key] === today) return;
    sent[key] = today;
    out.push([title, body]);
  };
  for (const r of c.rows) {
    if (r.group !== 'soon' || r.kind === 'wash') continue;
    if (!dev.notif[r.kind === 'vig' || r.kind === 'vt' || r.kind === 'ins' ? 'papers' : 'oil']) continue;
    add('row-' + r.id, r.n, r.tone === 'overdue' ? `Overdue · ${r.v}` : r.v);
  }
  if (dev.notif.fixes && c.openSoon.length) add('fix-soon', 'Urgent', c.openSoon[0].t);
  const w = c.wash;
  if (dev.notif.wash && w.now && sent.wash !== w.due) {
    sent.wash = w.due;
    out.push(['Car wash', w.left < 0 ? `${-w.left} ${w.left === -1 ? 'day' : 'days'} late` : 'Due today']);
  }
  // Mileage: only once the last entry is two weeks old. Tapping it opens the mileage sheet.
  const stale = dev.notif.km && c.kmDate && c.km.age >= 14 && sent.km !== today;
  if (stale) sent.km = today;
  if (!out.length && !stale) return;
  saveDevice({ lastNotified: sent });
  navigator.serviceWorker?.ready.then((reg) => {
    const icon = 'icons/icon-192.png';
    if (stale) reg.showNotification('Check your mileage', { body: `Your last entry is ${c.km.age} days old.${c.km.estimated ? ` You’re probably around ${fmt(c.km.est)} km now.` : ''}`, icon, tag: 'pitstop-km', data: { open: 'km' } });
    if (!out.length) return;
    const [title, body] = out.length === 1 ? out[0] : [`${out.length} reminders`, out.map((o) => o[0]).join(', ')];
    reg.showNotification(`Pitstop · ${title}`, { body, icon, tag: 'pitstop' });
  }).catch(() => {});
}

// ---------------------------------------------------------------- actions (clicks)

const ACT = {
  go: (el) => go(el.dataset.to, el.dataset.nav || 'tab'),
  tab: (el) => go(el.dataset.to, 'tab'),
  back,
  'go-reminders': () => go('reminders', 'push'),
  'go-notifs': () => go('notifs', 'push'),
  'go-glovebox': () => go('glovebox', 'push'),
  'go-scan': () => go('scan', 'push'),
  scrim: () => (ui.ns ? closeNs() : dismissSheet()),
  closesheet: () => (ui.ns ? closeNs() : dismissSheet()),
  closemodal: () => dismissModal(),
  confirmscrim: () => closeConfirm(),
  confirmkeep: () => closeConfirm(),
  confirmyes: () => {
    const q = ui.confirm;
    if (!q || q.closing) return;
    closeConfirm();
    q.go();
  },
  undo: () => {
    clearTimeout(toastTimer);
    const fn = undoFn;
    undoFn = null;
    ui.toast = null;
    fn?.();
    render();
  },

  // costs: tap a category to see its total and entries, tap it again for everything
  cat: (el) => ((ui.hf = ui.hf === el.dataset.v ? 'All' : el.dataset.v), render()),
  year: (el) => ((ui.year = el.dataset.v), render()),

  // add menu
  openadd: () => openSheet('add'),
  openlog: () => openLog(),
  logoil: () => openLog('oil'),
  openpay: (el) => openPay(el?.dataset?.v),
  openrec: (el) => openRecord(el.dataset.id),

  // fuel and km
  openfuel: openFuel,
  fuelquick: (el) => ((ui.fuel.mad = el.dataset.v), (ui.fuel.err = ''), render()),
  fuelbrand: (el) => {
    // a typed price belongs to the station it was typed for
    Object.assign(ui.fuel, { brand: el.dataset.v, price: '', typed: false, err: '' });
    render();
  },
  fuelmore: () => ((ui.fuel.more = !ui.fuel.more), render()),
  savefuel: saveFuel,
  delfuel: () => askDeleteEntry(ui.fuel.editId, closeSheet),
  openkm: openKm,
  kmstep: (el) => ((ui.km.draft = fmt(Math.max(0, intOf(ui.km.draft) + Number(el.dataset.v)))), (ui.km.err = ''), render()),
  savekm: saveKmSheet,

  // car wash
  openwash: openWash,
  washtype: (el) => ((ui.wash.type = el.dataset.v), render()),
  washquick: (el) => ((ui.wash.mad = el.dataset.v), (ui.wash.err = ''), render()),
  savewash: saveWashSheet,
  delwash: () => askDeleteEntry(ui.wash.editId, closeSheet),
  washon: () => ((ui.rem.on = !ui.rem.on), render()),
  washevery: (el) => ((ui.rem.every = el.dataset.v), render()),

  // receipt
  rcptclose: closeReceipt,
  rcptuse: useReceipt,

  // fixes
  addfix: () => {
    const t = text(ui.fixText);
    if (!t) return root.querySelector('[data-in="fixtext"]')?.focus();
    addFix({ t, when: ui.fixWhen });
    ui.fixText = '';
    ui.fixWhen = 'any';
    ui.fixOpen = false;
    document.activeElement?.blur?.();
    toast('Added to your fix list');
  },
  fixwhen: (el) => ((ui.fixWhen = el.dataset.v), render()),
  fixwhensheet: (el) => {
    patchFix(ui.sheet.id, { when: el.dataset.v });
  },
  togglefix: (el) => {
    const id = el.dataset.id;
    const f = allFixes().find((x) => x.id === id);
    if (!f) return;
    const rid = fixDone(f, 0);
    void rid;
    toast(`Marked fixed · ${f.t}`, () => patchFix(id, { done: false, fixedOn: '', cost: 0 }));
  },
  reopenfix: (el) => patchFix(el.dataset.id, { done: false, fixedOn: '' }),
  toggledone: () => ((ui.showDone = !ui.showDone), render()),
  sharefixes: fixShare,
  openfix: (el) => {
    ui.fxCost = '';
    openSheet('fix', { id: el.dataset.id });
  },
  fxdone: () => {
    const f = allFixes().find((x) => x.id === ui.sheet.id);
    if (!f) return;
    const cost = money(ui.fxCost) || 0;
    const rid = fixDone(f, cost);
    closeSheet();
    toast(`Marked fixed · ${f.t}`, () => {
      patchFix(f.id, { done: false, fixedOn: '', cost: 0 });
      if (rid) removeRecord(rid);
    });
  },
  fxreopen: () => {
    patchFix(ui.sheet.id, { done: false, fixedOn: '' });
    closeSheet();
  },
  fxdelete: () => {
    const f = allFixes().find((x) => x.id === ui.sheet.id);
    if (!f) return;
    ask({
      t: 'Delete this fix?',
      sub: f.t,
      go: () => {
        const undo = transaction(() => removeFix(f.id));
        closeSheet();
        toast(`${f.t} deleted`, undo);
      },
    });
  },
  // reminders
  openrow: (el) => openRem(el.dataset.id),
  openpick: () => openSheet('pick'),
  trackpart: (el) => {
    ui.rem = { kind: 'part', n: el.dataset.v, id: slug(el.dataset.v), isNew: true, every: '', date: '', lastKm: '', err: '' };
    openSheet('rem');
  },
  saverem: saveRem,
  stoprem: () => {
    const { id, n } = ui.rem;
    ask({
      t: 'Stop tracking this part?',
      sub: n,
      yes: 'Remove',
      go: () => {
        const undo = transaction(() => removePart(id));
        closeSheet();
        toast(`Stopped tracking ${n.toLowerCase()}`, undo);
      },
    });
  },
  remtype: (el) => ((ui.rem.type = el.dataset.v), render()),
  opensetup: () => {
    const c = car();
    ui.setup = { ins: '', vt: '', belt: '', beltLast: '' };
    void c;
    openSheet('setup');
  },
  savesetup: saveSetup,

  // service form
  openpicker: openPicker,
  picktoggle: (el) => {
    const id = el.dataset.id;
    if (ui.svc.data[id]) return;
    ui.pickSel[id] = !ui.pickSel[id];
    render();
  },
  addpicked: () => Object.values(ui.pickSel).some(Boolean) && addPicks(),
  usualadd: (el) => addPicks([el.dataset.id]),
  usualoil: (el) => (setOilType(ui.svc, el.dataset.v), addPicks()),
  grp: (el) => ((ui.grpOpen = ui.grpOpen === el.dataset.v ? '' : el.dataset.v), render()),
  usualedit: () => ((ui.usualEdit = !ui.usualEdit), render()),

  // own services
  newsvc: () => ((ui.ns = serviceForm(null, ui.jobQuery)), (ui.nsClosing = false), render()),
  editsvcown: (el) => ((ui.ns = serviceForm(el.dataset.id)), (ui.nsClosing = false), render()),
  nsrem: () => ((ui.ns.remOn = !ui.ns.remOn), (ui.ns.err = ''), render()),
  nsunit: (el) => ((ui.ns.unit = el.dataset.v), render()),
  savens: saveServiceSheet,
  nsdelete: () => {
    const { id } = ui.ns;
    const name = store.data.services[id]?.n || 'Service';
    ask({
      t: 'Delete this service?',
      sub: `${name} · past entries stay in Costs`,
      go: () => {
        const undo = deleteOwnService(id);
        ui.usualEdit = false;
        closeNs();
        toast(`${name} deleted`, undo);
      },
    });
  },
  oiltype: (el) => (setOilType(ui.svc, el.dataset.v), render()),
  filter: (el) => (toggleJob(ui.svc, el.dataset.id), render()),
  samelast: () => {
    const s = ui.svc;
    const same = lastSame(s);
    if (s.repeated || !same) Object.assign(s, { paid: '', repeated: false });
    else Object.assign(s, { paid: String(same.cost), garage: s.garage || same.garage, repeated: true });
    render();
  },
  openjob: (el) => openSheet('job', { id: el.dataset.id }),
  jobaxle: (el) => ((ui.svc.data[ui.sheet.id].axle = el.dataset.v), render()),
  jobunit: (el) => ((ui.svc.data[ui.sheet.id].unit = el.dataset.v), render()),
  jobrem: () => {
    const d = ui.svc.data[ui.sheet.id];
    d.remOn = !d.remOn;
    render();
  },
  closejob: () => closeSheet(),
  jobremove: () => {
    const id = ui.sheet.id;
    ask({
      t: 'Remove this job?',
      sub: JOB[id].n,
      yes: 'Remove',
      go: () => closeSheet(() => (toggleJob(ui.svc, id), ui.svc.order.length ? render() : openPicker())),
    });
  },
  tickfix: (el) => ((ui.svc.ticks[el.dataset.id] = !ui.svc.ticks[el.dataset.id]), render()),
  savesvc: saveSvc,
  delsvc: () => askDeleteEntry(ui.svc.editId, closeModal),
  startover: () => {
    if (ui.modal === 'pay') {
      clearDraft('pay');
      ui.pay = payForm(ui.pay.type);
      return render();
    }
    clearDraft('log');
    if (isOil(ui.svc)) {
      ui.svc = oilForm(ui.svc.type);
      return render();
    }
    ui.svc = emptyForm();
    openPicker();
  },

  // payment form
  paytype: (el) => {
    const p = ui.pay;
    if (p.type === el.dataset.v) return;
    Object.assign(p, { type: el.dataset.v, err: '', f: { ...blankPayFields(), paid: p.f.paid, amt: p.f.amt } });
    render();
  },
  payrem: () => ((ui.pay.rem = !ui.pay.rem), render()),
  paylead: (el) => ((ui.pay.lead = el.dataset.v), render()),
  savepay: savePay,
  delpay: () => askDeleteEntry(ui.pay.editId, closeModal),

  // welcome
  welcomego: saveWelcome,
  welcometype: (el) => ((ui.welcome.oilType = el.dataset.v), render()),
  welcomejoin: welcomeJoin,

  // car and settings
  opencar: () => {
    const c = car();
    const o = oilState(c, allRecords());
    ui.carForm = { name: c.name, sub: c.sub || '', km: String(c.km), oilAt: String(o.lastKm), oilType: o.lastType, err: '' };
    openSheet('car');
  },
  cartype: (el) => ((ui.carForm.oilType = el.dataset.v), render()),
  savecar: saveCarForm,
  exportcsv: exportCsv,
  backup,
  opensync: () => {
    ui.syncForm = { owner: '', repo: '', token: '', code: '', err: '', busy: false, invite: false };
    openSheet('sync');
  },
  syncnow: () => syncNow(),
  syncoff: () => (disconnect(), closeSheet(), toast('Sync turned off')),
  showinvite: () => ((ui.syncForm.invite = true), render()),
  copyinvite: () => {
    const t = root.querySelector('textarea[aria-label="Sync code"]')?.value;
    navigator.clipboard?.writeText(t || '').then(() => toast('Code copied')).catch(() => toast('Select the code and copy it'));
  },
  syncconnect: async () => {
    const f = ui.syncForm;
    if (f.busy) return;
    if (!text(f.owner) || !text(f.repo) || !text(f.token)) return (f.err = 'Fill in all three fields'), render();
    f.busy = true;
    f.err = '';
    render();
    try {
      await connect({ owner: text(f.owner), repo: text(f.repo), token: text(f.token) });
      f.busy = false;
      closeSheet();
      toast('Sync is on');
    } catch (e) {
      f.busy = false;
      f.err = e.message || 'Could not connect';
      render();
    }
  },
  syncjoin: async () => {
    const f = ui.syncForm;
    if (f.busy) return;
    try {
      const cfg = parseInvite(f.code);
      f.busy = true;
      f.err = '';
      render();
      await connect(cfg);
      f.busy = false;
      closeSheet();
      toast('Sync is on');
    } catch (e) {
      f.busy = false;
      f.err = e.message || 'Could not connect';
      render();
    }
  },

  // notifications
  notif: async (el) => {
    const k = el.dataset.v;
    const n = { ...store.device.notif };
    if (k === 'all' && !n.all) {
      if (typeof Notification === 'undefined') return toast('This browser has no notifications. Add Pitstop to your Home Screen first.');
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') return toast('Notifications are blocked in your settings');
      n.all = true;
    } else n[k] = !n[k];
    saveDevice({ notif: n });
    if (n.all) notifyIfDue();
  },
  lead: (el) => saveDevice({ lead: el.dataset.v }),
  leadkm: (el) => saveDevice({ leadKm: el.dataset.v }),

  // papers
  viewdoc: (el) => openSheet('doc', { id: el.dataset.id }),
  docremove: () => {
    const id = ui.sheet.id;
    ask({
      t: 'Remove this scan?',
      sub: derive(ui).docDefs.find((d) => d.id === id)?.n || '',
      yes: 'Remove',
      go: async () => {
        if (DOC_DEFS.some((d) => d[0] === id)) saveDoc(id, { file: '', type: '' });
        else removeDoc(id);
        await delFile('doc:' + id);
        forget('doc:' + id);
        closeSheet();
        toast('Scan removed');
      },
    });
  },

  // car scan
  scanpaste: () => (ui.scan = { ...blankScan(), mode: 'paste' }) && render(),
  scancancel: () => (ui.scan = blankScan()) && render(),
  scanreset: () => (ui.scan = blankScan()) && render(),
  scanread: () => readReport(ui.scan.text),
  scanadd: (el) => scanAdd(Number(el.dataset.i)),
  dbgtick: () => haptic(30),
  dbglayout: () => {
    const next = { '': 'fixed', fixed: 'tall', tall: '' }[savedLayout()];
    try { next ? localStorage.setItem(LAYOUT_KEY, next) : localStorage.removeItem(LAYOUT_KEY); } catch {}
    fitViewport();
    render();
  },
  dbgclose: () => ((ui.debug = false), render()),
};

function readReport(txt) {
  const t = String(txt || '');
  if (t.trim().length < 3) return (ui.scan.err = 'Paste a report first'), render();
  const codes = parseReport(t);
  const readings = parseReadings(t);
  if (!codes.length && !readings.length && !/(\bDTC\b|fault|code)/i.test(t)) return (ui.scan.err = 'That does not look like a car scan report'), render();
  ui.scan = { mode: 'done', text: t, err: '', codes, readings };
  addScan({ n: codes.length ? `${codes.length} fault ${codes.length > 1 ? 'codes' : 'code'}` : 'No fault codes' });
  render();
}

// ---------------------------------------------------------------- inputs

const IN = {
  fixtext: (v) => (ui.fixText = v),
  notiftime: (v) => saveDevice({ notifTime: v }),
  scantext: (v) => ((ui.scan.text = v), (ui.scan.err = '')),
  svcpaid: (v) => ((ui.svc.paid = v), (ui.svc.repeated = false)),
  svcdate: (v) => (ui.svc.date = v),
  svckm: (v) => (ui.svc.km = v),
  garage: (v) => (ui.svc.garage = v),
  fuelprice: (v) => ((ui.fuel.price = v), (ui.fuel.typed = true), (ui.fuel.err = '')),
  rcptf: (v, el) => {
    ui.rcpt.f[el.dataset.k] = v;
    ui.rcpt.unsure = ui.rcpt.unsure.filter((k) => k !== el.dataset.k);
  },
  payf: (v, el) => ((ui.pay.f[el.dataset.k] = v), (ui.pay.err = '')),
  w: (v, el) => ((ui.welcome[el.dataset.k] = v), (ui.welcome.err = '')),
  fuel: (v, el) => ((ui.fuel[el.dataset.k] = v), (ui.fuel.err = '')),
  wash: (v, el) => ((ui.wash[el.dataset.k] = v), (ui.wash.err = '')),
  nsname: (v) => ((ui.ns.n = v), (ui.ns.err = '')),
  nsevery: (v) => ((ui.ns.every = v), (ui.ns.err = '')),
  kmdraft: (v) => ((ui.km.draft = v), (ui.km.err = '')),
  fxcost: (v) => (ui.fxCost = v),
  setup: (v, el) => (ui.setup[el.dataset.k] = v),
  rem: (v, el) => ((ui.rem[el.dataset.k] = v), (ui.rem.err = '')),
  jobquery: (v) => (ui.jobQuery = v),
  jobf: (v, el) => (ui.svc.data[ui.sheet.id][el.dataset.k] = v),
  jobevery: (v) => (ui.svc.data[ui.sheet.id].every = v),
  carform: (v, el) => ((ui.carForm[el.dataset.k] = v), (ui.carForm.err = '')),
  syncf: (v, el) => ((ui.syncForm[el.dataset.k] = v), (ui.syncForm.err = '')),
};
// Saved when the field loses focus, not on every key.
const ON_CHANGE = {
  fxnote: (v, el) => patchFix(el.dataset.id, { note: v.trim() }),
};

// ---------------------------------------------------------------- files

async function onFile(el) {
  const file = el.files?.[0];
  const kind = el.dataset.file;
  el.value = '';
  if (!file) return;
  try {
    if (kind === 'rcpt') return await openReceipt(el.dataset.kind, file);
    if (kind === 'fixphoto') {
      const id = el.dataset.id;
      await putFile('fix:' + id, await shrinkImage(file));
      forget('fix:' + id);
      patchFix(id, { photo: true });
      await load('fix:' + id);
      return render();
    }
    if (kind === 'scanfile') {
      const t = await file.text();
      ui.scan = { ...blankScan(), text: t };
      return readReport(t);
    }
    if (kind === 'upload' || kind === 'docreplace' || kind === 'uploadother') {
      const isImg = file.type.startsWith('image/');
      const blob = isImg ? await shrinkImage(file) : file;
      const id = kind === 'uploadother' ? uid('d_') : el.dataset.id;
      const known = DOC_DEFS.find((d) => d[0] === id);
      await putFile('doc:' + id, blob);
      forget('doc:' + id);
      saveDoc(id, { n: known ? known[1] : file.name.replace(/\.[^.]+$/, '') || 'Paper', file: file.name, type: blob.type || file.type });
      await load('doc:' + id);
      toast('Scan saved on this phone');
    }
  } catch (e) {
    console.warn(e);
    toast('Could not read that file');
  }
}

// ---------------------------------------------------------------- wiring

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !root.contains(el)) return;
  const backdrop = el.dataset.act === 'scrim' || el.dataset.act === 'confirmscrim';
  if (backdrop && e.target !== el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (!backdrop) haptic();
  fn(el, e);
});

root.addEventListener('input', (e) => {
  const el = e.target;
  const name = el.dataset?.in;
  if (!name || !IN[name]) return;
  IN[name](el.value, el);
  if (name !== 'notiftime') render();
});

root.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset?.file) return void onFile(el);
  const f = ON_CHANGE[el.dataset?.in];
  if (f) f(el.value, el);
});

root.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const act = e.target.dataset?.enter;
  if (act && ACT[act]) {
    e.preventDefault();
    ACT[act](e.target, e);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (ui.confirm) closeConfirm();
  else if (ui.rcpt) closeReceipt();
  else if (ui.ns) closeNs();
  else if (ui.sheet) dismissSheet();
  else if (ui.modal) dismissModal();
});

root.addEventListener('focusin', (e) => {
  // the mileage is usually only a few km out, so select the last three digits
  if (e.target.matches?.('[data-in="kmdraft"]')) {
    const el = e.target;
    setTimeout(() => el.setSelectionRange(Math.max(0, el.value.length - 3), el.value.length), 0);
  }
  // the price comes filled in, so typing should replace it rather than add to it
  if (e.target.matches?.('[data-in="fuelprice"]')) {
    const el = e.target;
    setTimeout(() => el.select(), 0);
  }
  if (e.target.matches?.('[data-in="fixtext"]') && !ui.fixOpen) {
    ui.fixOpen = true;
    render();
  }
});
document.addEventListener('pointerdown', (e) => {
  if (ui.fixOpen && !text(ui.fixText) && !e.target.closest?.('[data-fixadd]')) {
    ui.fixOpen = false;
    render();
  }
});

let lp = null;
root.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.brand')) return;
  clearTimeout(lp);
  lp = setTimeout(() => ((ui.debug = !ui.debug), render()), 800);
});
['pointerup', 'pointercancel', 'pointermove'].forEach((ev) => root.addEventListener(ev, () => clearTimeout(lp)));

let raf = 0;
const schedule = () => {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(render);
};
subscribe(schedule);
onSyncChange(schedule);

document.addEventListener('touchmove', (e) => {
  if (!docEl.classList.contains('tall') || e.touches.length > 1) return;
  if (!e.target.closest?.('.scroll, .sh, .mbody, textarea')) e.preventDefault();
}, { passive: false });

// iOS pans the page up when the keyboard opens and can leave it shifted afterwards. Snap it back.
const snapBack = () => {
  if (kbOn || isField(document.activeElement)) return; // never fight iOS while a field is being typed in
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  const sc = document.scrollingElement;
  if (sc && (sc.scrollLeft || sc.scrollTop)) sc.scrollTo(0, 0);
};
root.addEventListener('focusout', () => setTimeout(snapBack, 60));
window.visualViewport?.addEventListener('resize', snapBack);
window.addEventListener('scroll', snapBack, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(snapBack, 300));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    notifyIfDue();
    render();
  } else stashOpenForm();
});

startSync();
render();

// The launch splash (inline in index.html) waits for this. The word lands on the Home wordmark when
// Home is what is on screen; otherwise it just fades.
function homeWordmark() {
  if (!getCar() || ui.screen !== 'home' || ui.sheet || ui.modal) return null;
  const mark = root.querySelector('h1.brand');
  const box = mark?.getBoundingClientRect();
  return box && box.width && box.top >= 0 && box.bottom <= window.innerHeight ? mark : null;
}
const splash = window.pitstopSplash;
splash?.loaded(homeWordmark);
notifyIfDue();
// opened from the mileage notification
if (new URLSearchParams(location.search).get('open') === 'km') {
  history.replaceState(history.state, '', location.pathname);
  openKm();
}
navigator.serviceWorker?.addEventListener('message', (e) => {
  if (e.data?.open === 'km' && !ui.modal) openKm();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    await splash?.gone; // let the splash finish, then reload without showing it twice
    if (!hadController || reloaded || ui.modal || ui.sheet) return; // first install: nothing to replace; never interrupt a form
    reloaded = true;
    splash?.skipNext();
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
    check();
  }).catch(() => {});
}

// handy for tests and debugging in the browser console
window.__pitstop = { ui, store, render, kbApply, receipt: receiptReader };
