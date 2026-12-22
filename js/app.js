// The app: state, navigation, event handling and every save flow.
import {
  store, saveDevice, subscribe, car as getCar, saveCar, setKm, addReading, correctKm, addFix, patchFix, removeFix, restoreFix,
  addFill, addRecord, savePart, removePart, saveDoc, removeDoc, addScan, removeRecord, fixes as allFixes, parts as allParts,
} from './store.js';
import { derive, navClassFor, DOC_DEFS } from './context.js';
import { morph } from './morph.js';
import { esc, fmt, num, intOf, isISO, todayISO, fd, fdS, uid, slug, addMonths } from './util.js';
import { ic, I } from './icons.js';
import { JOB, REPAIR_JOBS, PAY_FIELDS, PAY_LEADS, UNTRACKED } from './catalog.js';
import { dieselFor } from './fuelprices.js';
import { parseEvery, everyLabel, parseReport, parseReadings, leadDays } from './predict.js';
import { startSync, syncNow, syncState, onSyncChange, connect, disconnect, parseInvite } from './sync.js';
import { putFile, delFile, load, forget, shrinkImage, urlFor } from './files.js';
import { homeView } from './views/home.js';
import { fixesView } from './views/fixes.js';
import { costsView } from './views/costs.js';
import { upcomingView } from './views/upcoming.js';
import { settingsView, notifsView, papersView, scanView } from './views/settings.js';
import { logModal, payModal, welcomeModal } from './views/modals.js';
import { sheetsView } from './views/sheets.js';

const root = document.getElementById('app');
const TAB_SCREENS = ['home', 'fix', 'costs', 'reminders'];
const SCREENS = {
  home: (c) => homeView(c),
  fix: (c, u) => fixesView(c, u),
  costs: (c, u) => costsView(c, u),
  reminders: (c) => upcomingView(c),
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
  svc: null, pay: null, fuel: null, km: null, setup: null, rem: null, carForm: null,
  jobQuery: '', pickSel: {}, fxCost: '', fxDel: false, docDel: false,
  syncForm: { owner: '', repo: '', token: '', code: '', err: '', busy: false, invite: false },
  welcome: { name: '', sub: '', km: '', oilAt: '', oilEvery: '', code: '', err: '' },
  scan: blankScan(), toast: null, debug: false,
};


// ---------------------------------------------------------------- viewport

const BUILD = '12';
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

function tabsHtml(c, screen = ui.screen) {
  const tab = (id, label, icon, extra = '') => {
    const on = screen === id;
    return `<button class="tab" data-act="tab" data-to="${id}" aria-label="${label}" ${on ? 'aria-current="page"' : ''} style="color:${on ? 'var(--tx)' : 'var(--mu)'};font-weight:${on ? 600 : 500}">${ic(icon, { size: 22 })}<span>${label}</span>${extra}</button>`;
  };
  const badge = c.open.length ? `<span aria-hidden="true" style="position:absolute;top:4px;left:calc(50% + 6px);min-width:16px;height:16px;padding:0 4px;background:var(--ac);color:var(--onac);font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center">${c.open.length}</span>` : '';
  const dot = c.alarm ? `<span aria-hidden="true" style="position:absolute;top:8px;left:calc(50% + 8px);width:8px;height:8px;background:var(--${c.alarm})"></span>` : '';
  return `<nav class="tabs" data-key="tabs" aria-label="Main">
    ${tab('home', 'Home', 'home')}${tab('fix', 'Fixes', 'wrench', badge)}
    <button class="tab" data-act="openadd" aria-label="Add"><span class="fab">${I.plus(24, 2)}</span></button>
    ${tab('costs', 'Costs', 'bars')}${tab('reminders', 'Upcoming', 'calendar', dot)}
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
  }
  if (ui.debug) {
    html += `<div class="dbg" data-key="dbg"><pre>${esc(measure())}</pre><div class="g2"><button class="bsm bs" data-act="dbgtick">Test haptic</button><button class="bsm bs" data-act="dbglayout">Layout: ${savedLayout() || 'auto'}</button></div><button class="bsm bs" data-act="dbgclose">Close</button></div>`;
  }
  if (ui.toast) {
    const bare = !c.car || !TAB_SCREENS.includes(ui.screen) || ui.modal;
    html += `<div class="toast pop${bare ? ' bare' : ''}" data-key="toast-${ui.toast.id}" role="status"><span style="padding:0 16px">${esc(ui.toast.msg)}</span>${ui.toast.undo ? '<button data-act="undo">Undo</button>' : ''}</div>`;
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

const PUSH_SCREENS = ['settings', 'notifs', 'glovebox', 'scan'];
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
const canBack = () => PUSH_SCREENS.includes(ui.screen) && !ui.sheet && !ui.modal && !ui.closing && !ui.mclosing;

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

function openSheet(type, extra = {}) {
  ui.sheet = { type, ...extra };
  ui.closing = false;
  ui.fxDel = false;
  ui.docDel = false;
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
function openModal(kind) {
  ui.sheet = null;
  ui.modal = kind;
  ui.nav = 'modal';
  ui.mclosing = false;
  render();
}
function closeModal() {
  if (!ui.modal || ui.mclosing) return;
  ui.sheet = null;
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
const money = (v) => {
  const n = num(v);
  return isNaN(n) ? 0 : n;
};

function jobData(id) {
  const j = JOB[id];
  const c = car();
  const every = id === 'oil' ? c.oilEvery : id === 'belt' ? c.beltEvery || 0 : j.every;
  return { price: '', spec: '', qty: '', brand: '', size: '', what: '', warranty: '', axle: 'Front', remOn: id === 'oil' || every > 0, every: every ? String(every) : '', unit: j.unit };
}

function openLog(first) {
  const c = car();
  ui.svc = { order: [], data: {}, where: 'garage', labor: '', garage: '', date: todayISO(), km: String(c.km), ticks: {}, receipt: null };
  if (first) {
    ui.svc.order.push(first);
    ui.svc.data[first] = jobData(first);
  }
  openModal('log');
}

function openPay(type = 'ins') {
  ui.pay = { type: '', f: {}, rem: true, lead: '2 weeks', err: '' };
  setPayType(type);
  openModal('pay');
}
function setPayType(type) {
  const c = car();
  ui.pay.type = type;
  ui.pay.err = '';
  ui.pay.f = { paid: todayISO(), amt: '', who: '', until: '', what: '' };
  if (type === 'ins' && c.insDate) ui.pay.f.until = '';
}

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
  const rows = [['Date', 'Type', 'What', 'Details', 'MAD', 'Km']];
  store.data && Object.values(store.data.records).filter((r) => !r.deleted).sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((r) => rows.push([r.date, r.kind, r.title, r.meta || '', r.cost || 0, r.km || '']));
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

// ---------------------------------------------------------------- saves

function saveFuel() {
  const f = ui.fuel;
  const c = car();
  const mad = money(f.mad);
  if (!(mad > 0)) return (f.err = 'Add the amount you paid'), render();
  if (!isISO(f.date)) return (f.err = 'Pick a valid date'), render();
  // The price is automatic (published pump price for that date) unless the person typed their own under Details
  const typed = text(f.price) ? money(f.price) : 0;
  if (text(f.price) && !(typed > 0)) return (f.more = true), (f.err = 'That price does not look right'), render();
  const price = typed || dieselFor(f.date, f.brand, c.prices).v;
  const l = Math.round((mad / price) * 100) / 100;
  const brand = f.brand;
  const id = uid('f_');
  // A fill-up is a mileage reading too, so use the current km unless the person updated it
  addFill({ id, date: f.date, mad, l, price, brand, km: c.km });
  addRecord({ id: 'c_' + id, kind: 'Fuel', date: f.date, cost: mad, title: `Fuel · ${brand === 'TotalEnergies' ? 'Total' : brand}`, meta: `${fmt(l, 1)} L · ${price} MAD/L`, km: c.km, fillId: id });
  saveCar({ prices: typed ? { ...(c.prices || {}), [brand]: { v: typed, date: f.date } } : c.prices || {}, lastBrand: brand });
  closeSheet();
  toast(`Fill-up saved · ${fmt(l, 1)} L at ${brand === 'TotalEnergies' ? 'Total' : brand}`);
}

function saveKmSheet() {
  const k = ui.km;
  const c = car();
  const v = intOf(k.draft);
  if (!v) return (k.err = 'Add the mileage'), render();
  if (v < c.km) return (k.err = `It can't be lower than ${fmt(c.km)} km.`), render();
  setKm(v);
  closeSheet();
  toast('Mileage updated');
}

function saveSvc() {
  const s = ui.svc;
  const c = car();
  if (!s.order.length) return toast('Add what was done first');
  if (!isISO(s.date)) return toast('Pick a valid date');
  const km = intOf(s.km) || c.km;
  const labor = s.where === 'garage' ? money(s.labor) : 0;
  const serviceIds = s.order.filter((id) => !REPAIR_JOBS.includes(id));
  const repairIds = s.order.filter((id) => REPAIR_JOBS.includes(id));
  const price = (id) => money(s.data[id].price);
  const where = s.where === 'garage' ? (text(s.garage) || 'Garage') : 'Did it myself';
  const rid = uid('c_');
  let reminders = 0;

  if (serviceIds.length) {
    const cost = serviceIds.reduce((a, id) => a + price(id), 0) + (labor && serviceIds.length ? labor : 0);
    addRecord({ id: rid, kind: 'Service', date: s.date, cost, km, title: serviceIds.map((id) => JOB[id].n).join(', '), meta: `${fmt(km)} km · ${where}`, receipt: !!s.receipt });
  }
  if (repairIds.length) {
    const cost = repairIds.reduce((a, id) => a + price(id), 0) + (!serviceIds.length ? labor : 0);
    addRecord({ id: rid + 'r', kind: 'Repairs', date: s.date, cost, km, title: repairIds.map((id) => s.data[id].what || JOB[id].n).join(', '), meta: `${fmt(km)} km · ${where}`, receipt: !!s.receipt && !serviceIds.length });
  }
  if (s.receipt) {
    putFile('receipt:' + (serviceIds.length ? rid : rid + 'r'), s.receipt);
  }

  const patch = {};
  for (const id of s.order) {
    const d = s.data[id];
    const every = intOf(d.every);
    if (id === 'oil') {
      patch.oilAt = km;
      if (d.remOn && every && d.unit === 'km') patch.oilEvery = every;
    } else if (id === 'belt') {
      patch.beltLast = km;
      if (d.remOn && every && d.unit === 'km') patch.beltEvery = every;
      else if (!c.beltEvery) patch.beltEvery = 0;
      if (d.remOn && every) reminders++;
    } else {
      const name = id === 'tires' ? 'Tires' : JOB[id].n;
      const pid = slug(name);
      const cur = allParts().find((p) => p.id === pid);
      if (d.remOn && every) {
        savePart({ id: pid, n: name, everyKm: d.unit === 'km' ? every : 0, everyMonths: d.unit === 'months' ? every : 0, lastKm: km, lastDate: s.date });
        reminders++;
      } else if (cur) {
        savePart({ ...cur, lastKm: km, lastDate: s.date });
      }
    }
    if (id === 'oil' && d.remOn && every) reminders++;
  }
  if (Object.keys(patch).length) saveCar(patch);
  setKm(km, s.date);

  // Items ticked from the fix list are done now
  Object.keys(s.ticks).filter((k) => s.ticks[k]).forEach((fid) => patchFix(fid, { done: true, fixedOn: s.date }));

  closeModal();
  toast(reminders ? `Service saved · ${reminders} ${reminders === 1 ? 'reminder' : 'reminders'} set` : 'Service saved');
}

function savePay() {
  const p = ui.pay;
  const c = car();
  const f = p.f;
  const fields = PAY_FIELDS[p.type];
  const amt = money(f.amt);
  if (!(amt > 0)) return (p.err = 'Add the amount you paid'), render();
  if (!isISO(f.paid)) return (p.err = 'Pick the date you paid'), render();
  if ((p.type === 'ins' || p.type === 'vt') && !isISO(f.until)) return (p.err = p.type === 'ins' ? 'Add the date the policy ends' : 'Add the date of the next one'), render();
  if (p.type === 'other' && !text(f.what)) return (p.err = 'Add what it was for'), render();
  const names = { ins: 'Insurance', vig: 'Vignette', vt: 'Visite technique', other: text(f.what) };
  addRecord({ kind: 'Yearly', type: p.type, date: f.paid, cost: amt, title: names[p.type] + (p.type === 'ins' && text(f.who) ? ` · ${text(f.who)}` : ''), meta: f.until ? `Until ${fd(f.until)}` : '', until: f.until || '' });
  if (p.type === 'ins') saveCar({ insDate: f.until });
  if (p.type === 'vt') saveCar({ vtDate: f.until });
  void fields;
  closeModal();
  toast(p.rem && p.type !== 'other' ? `Payment saved · reminder ${p.lead} before` : 'Payment saved');
  if (p.rem && p.type !== 'other') saveDevice({ lead: leadFor(p.lead) });
}
// The reminder window is a device setting; widen it if the person asked for more notice.
function leadFor(lead) {
  const want = { '1 week': 7, '2 weeks': 14, '1 month': 30 }[lead] || 14;
  const cur = leadDays(store.device.lead);
  return want > cur ? (want >= 30 ? '30 days' : want >= 14 ? '2 weeks' : '1 week') : store.device.lead;
}

function saveWelcome() {
  const w = ui.welcome;
  const name = text(w.name);
  const km = intOf(w.km);
  if (!name) return (w.err = 'Add your car name'), render();
  if (!text(w.km)) return (w.err = 'Add the current mileage'), render();
  const oilAt = text(w.oilAt) ? intOf(w.oilAt) : km;
  if (oilAt > km) return (w.err = "Last oil change can't be above the current mileage."), render();
  const every = intOf(w.oilEvery) || 10000;
  saveCar({ name, sub: text(w.sub), km, oilAt, oilEvery: every, beltEvery: 0, beltLast: 0, insDate: '', vtDate: '', prices: {} });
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
  if (row.kind === 'oil') ui.rem = { kind: 'oil', n: row.n, every: String(c.oilEvery), lastKm: String(c.oilAt) };
  else if (row.kind === 'belt') ui.rem = { kind: 'belt', n: row.n, every: c.beltEvery ? String(c.beltEvery) : '', lastKm: c.beltLast ? String(c.beltLast) : '' };
  else if (row.kind === 'vt' || row.kind === 'ins') ui.rem = { kind: row.kind, n: row.n, date: c[row.kind === 'vt' ? 'vtDate' : 'insDate'] || '' };
  else if (row.kind === 'vig') ui.rem = { kind: 'vig', n: row.n };
  else {
    const p = row.part;
    ui.rem = { kind: 'part', n: p.n, id: p.id, isNew: false, every: everyLabel({ km: p.everyKm, months: p.everyMonths }), date: p.lastDate || '', lastKm: p.lastKm != null ? String(p.lastKm) : '', err: '' };
  }
  openSheet('rem');
}

function saveRem() {
  const r = ui.rem;
  const c = car();
  if (r.kind === 'oil') {
    if (!intOf(r.every)) return toast('Add how often');
    saveCar({ oilEvery: intOf(r.every), oilAt: text(r.lastKm) ? intOf(r.lastKm) : c.km });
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
  const every = intOf(k.oilEvery);
  if (!every) return (k.err = 'Add the oil change interval'), render();
  const c = car();
  saveCar({ name: text(k.name), sub: text(k.sub), oilAt, oilEvery: every });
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
    if (r.group !== 'soon') continue;
    const cat = r.kind === 'oil' || r.kind === 'belt' || r.kind === 'part' ? (r.kind === 'oil' ? 'oil' : 'km') : 'papers';
    if (!dev.notif[cat === 'km' ? 'oil' : cat]) continue;
    add('row-' + r.id, r.n, r.tone === 'overdue' ? `Overdue · ${r.v}` : r.v);
  }
  if (dev.notif.fixes && c.openSoon.length) add('fix-soon', 'Fix soon', c.openSoon[0].t);
  const last = c.kmUpdated;
  if (dev.notif.km && c.perDay && /Updated (\d+ [A-Z][a-z]{2})/.test(last)) add('km', 'Update your mileage', `${last}. A fresh number keeps reminders accurate.`);
  if (!out.length) return;
  saveDevice({ lastNotified: sent });
  navigator.serviceWorker?.ready.then((reg) => {
    const [title, body] = out.length === 1 ? out[0] : [`${out.length} reminders`, out.map((o) => o[0]).join(', ')];
    reg.showNotification(`Pitstop · ${title}`, { body, icon: 'icons/icon-192.png', tag: 'pitstop' });
  }).catch(() => {});
}

// ---------------------------------------------------------------- actions (clicks)

const ACT = {
  go: (el) => go(el.dataset.to, el.dataset.nav || 'tab'),
  tab: (el) => go(el.dataset.to, 'tab'),
  back,
  'go-notifs': () => go('notifs', 'push'),
  'go-glovebox': () => go('glovebox', 'push'),
  'go-scan': () => go('scan', 'push'),
  scrim: () => closeSheet(),
  closesheet: () => closeSheet(),
  closemodal: () => closeModal(),
  undo: () => {
    clearTimeout(toastTimer);
    const fn = undoFn;
    undoFn = null;
    ui.toast = null;
    fn?.();
    render();
  },

  // add menu
  openadd: () => openSheet('add'),
  openlog: () => openLog(),
  logoil: () => openLog('oil'),
  openpay: (el) => openPay(el?.dataset?.v || 'ins'),

  // fuel and km
  openfuel: () => {
    const c = car();
    const brand = c.lastBrand || 'Afriquia';
    ui.fuel = { mad: '', brand, date: todayISO(), price: '', more: false, err: '' };
    openSheet('fuel');
  },
  fuelquick: (el) => ((ui.fuel.mad = el.dataset.v), (ui.fuel.err = ''), render()),
  fuelbrand: (el) => {
    ui.fuel.brand = el.dataset.v;
    render();
  },
  fuelmore: () => ((ui.fuel.more = !ui.fuel.more), render()),
  savefuel: saveFuel,
  openkm: () => ((ui.km = { draft: String(car().km), err: '' }), openSheet('km')),
  kmstep: (el) => ((ui.km.draft = String(intOf(ui.km.draft) + Number(el.dataset.v))), (ui.km.err = ''), render()),
  savekm: saveKmSheet,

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
    if (!ui.fxDel) {
      ui.fxDel = true;
      render();
      setTimeout(() => {
        ui.fxDel = false;
        render();
      }, 3000);
      return;
    }
    const id = ui.sheet.id;
    const f = allFixes().find((x) => x.id === id);
    removeFix(id);
    ui.fxDel = false;
    closeSheet();
    toast(`Deleted · ${f?.t || 'fix'}`, () => restoreFix(id));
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
    const id = ui.rem.id;
    const p = allParts().find((x) => x.id === id);
    removePart(id);
    closeSheet();
    toast(`Stopped tracking ${ui.rem.n.toLowerCase()}`, () => p && savePart(p));
  },
  opensetup: () => {
    const c = car();
    ui.setup = { ins: '', vt: '', belt: '', beltLast: '' };
    void c;
    openSheet('setup');
  },
  savesetup: saveSetup,

  // service modal
  openpicker: () => ((ui.jobQuery = ''), (ui.pickSel = {}), openSheet('jobs')),
  picktoggle: (el) => {
    const id = el.dataset.id;
    if (ui.svc.data[id]) return;
    ui.pickSel[id] = !ui.pickSel[id];
    render();
  },
  addpicked: () => {
    const ids = Object.keys(ui.pickSel).filter((k) => ui.pickSel[k]);
    if (!ids.length) return;
    ids.forEach((id) => {
      ui.svc.order.push(id);
      ui.svc.data[id] = jobData(id);
    });
    ui.pickSel = {};
    const one = ids.length === 1 ? ids[0] : null;
    closeSheet(() => {
      if (one && JOB[one].t !== 'labor') openSheet('job', { id: one });
    });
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
    ui.svc.order = ui.svc.order.filter((x) => x !== id);
    delete ui.svc.data[id];
    delete ui.svc.ticks[id];
    closeSheet();
  },
  where: (el) => ((ui.svc.where = el.dataset.v), render()),
  tickfix: (el) => ((ui.svc.ticks[el.dataset.id] = !ui.svc.ticks[el.dataset.id]), render()),
  savesvc: saveSvc,

  // payment modal
  paytype: (el) => (setPayType(el.dataset.v), render()),
  payrem: () => ((ui.pay.rem = !ui.pay.rem), render()),
  paylead: (el) => ((ui.pay.lead = el.dataset.v), render()),
  savepay: savePay,

  // welcome
  welcomego: saveWelcome,
  welcomejoin: welcomeJoin,

  // car and settings
  opencar: () => {
    const c = car();
    ui.carForm = { name: c.name, sub: c.sub || '', km: String(c.km), oilAt: String(c.oilAt), oilEvery: String(c.oilEvery), err: '' };
    openSheet('car');
  },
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
  docremove: async () => {
    if (!ui.docDel) {
      ui.docDel = true;
      render();
      setTimeout(() => {
        ui.docDel = false;
        render();
      }, 3000);
      return;
    }
    const id = ui.sheet.id;
    if (DOC_DEFS.some((d) => d[0] === id)) saveDoc(id, { file: '', type: '' });
    else removeDoc(id);
    await delFile('doc:' + id);
    forget('doc:' + id);
    ui.docDel = false;
    closeSheet();
    toast('Scan removed');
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
  jobprice: (v, el) => (ui.svc.data[el.dataset.k].price = v),
  svcdate: (v) => (ui.svc.date = v),
  svckm: (v) => (ui.svc.km = v),
  garage: (v) => (ui.svc.garage = v),
  labor: (v) => (ui.svc.labor = v),
  payf: (v, el) => ((ui.pay.f[el.dataset.k] = v), (ui.pay.err = '')),
  w: (v, el) => ((ui.welcome[el.dataset.k] = v), (ui.welcome.err = '')),
  fuel: (v, el) => ((ui.fuel[el.dataset.k] = v), (ui.fuel.err = '')),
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
    if (kind === 'receipt') {
      ui.svc.receipt = await shrinkImage(file);
      return render();
    }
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
  if (el.dataset.act === 'scrim' && e.target !== el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (el.dataset.act !== 'scrim') haptic();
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
  if (ui.sheet) closeSheet();
  else if (ui.modal) closeModal();
});

root.addEventListener('focusin', (e) => {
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
  }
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
window.__pitstop = { ui, store, render, kbApply };
