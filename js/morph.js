// Tiny DOM morpher: turns the new HTML into the smallest set of changes on the live DOM.
// Elements that already exist are kept, so a running animation (gauge sweep, odometer roll)
// is not restarted and a focused input keeps its caret. Give conditional blocks a
// data-key: a different key means "a new element", and its entrance animation plays.

const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') : null);
const sameKind = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName;

function syncAttrs(from, to) {
  for (const a of [...from.attributes]) {
    if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
  }
  for (const a of [...to.attributes]) {
    if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
  }
}

// What we last drew into each field. A focused field is left alone while the person types,
// but if the app itself changed the value (e.g. cleared it after saving) it is updated.
const drawn = new WeakMap();

function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  syncAttrs(from, to);
  const tag = from.nodeName;
  if (tag === 'INPUT') {
    const want = to.getAttribute('value') ?? '';
    if (from.type === 'checkbox' || from.type === 'radio') from.checked = to.hasAttribute('checked');
    else if ((document.activeElement !== from || (drawn.has(from) && drawn.get(from) !== want)) && from.value !== want) from.value = want;
    drawn.set(from, want);
    return;
  }
  if (tag === 'TEXTAREA') {
    const want = to.textContent;
    if ((document.activeElement !== from || (drawn.has(from) && drawn.get(from) !== want)) && from.value !== want) from.value = want;
    drawn.set(from, want);
    return;
  }
  if (tag === 'SELECT') return;
  morphChildren(from, to);
}

function morphChildren(from, to) {
  const keyed = new Map();
  const pool = [];
  for (const c of from.childNodes) {
    const k = keyOf(c);
    if (k) keyed.set(k, c);
    else pool.push(c);
  }
  let pi = 0;
  const out = [];
  for (const t of [...to.childNodes]) {
    const k = keyOf(t);
    let m = null;
    if (k) {
      m = keyed.get(k) || null;
      keyed.delete(k);
    } else if (pi < pool.length && sameKind(pool[pi], t)) {
      m = pool[pi++];
    }
    if (m) {
      morphNode(m, t);
      out.push(m);
    } else {
      out.push(t);
    }
  }
  out.forEach((n, i) => {
    if (from.childNodes[i] !== n) from.insertBefore(n, from.childNodes[i] || null);
  });
  while (from.childNodes.length > out.length) from.removeChild(from.lastChild);
}

export function morph(container, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(container, tpl.content);
}
