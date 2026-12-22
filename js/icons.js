// Line icons from the design: 24px grid, square caps, 1.75 stroke.
const svg = (d, { size = 20, sw = 1.75, extra = '', join = '' } = {}) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="square"${join ? ' stroke-linejoin="miter"' : ''} aria-hidden="true"${extra ? ' ' + extra : ''}>${d}</svg>`;

const P = {
  warn: '<path d="M12 3L2 21h20z"/><path d="M12 10v5M12 18v.5"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><rect x="14" y="4" width="4" height="4"/><rect x="8" y="10" width="4" height="4"/><rect x="16" y="16" width="4" height="4"/>',
  chevR: '<path d="M9 6l6 6-6 6"/>',
  chevL: '<path d="M15 6l-6 6 6 6"/>',
  chevD: '<path d="M6 9l6 6 6-6"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 21h4"/>',
  bellFull: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  bellSm: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  check2: '<path d="M5 12l5 5 9-10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/>',
  receipt: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><rect x="9" y="10" width="6" height="6"/>',
  fuel: '<path d="M3 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 11h11"/><path d="M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  car: '<path d="M5 17h14M6 17v2M18 17v2M4 13l2-6h12l2 6v4H4z"/><path d="M7.5 14h.01M16.5 14h.01"/>',
  doc: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 12h6M9 16h6"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5"/>',
  home: '<path d="M3 10l9-7 9 7v11h-6v-6H9v6H3z"/>',
  bars: '<path d="M5 20V11M11 20V5M17 20v-7M2 20h20"/>',
  calendar: '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  image: '<rect x="3" y="5" width="18" height="14"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 1 1 .9-8.9A6 6 0 0 1 19.5 11a3.5 3.5 0 0 1-.5 7z"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  calendarSharp: '<path d="M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4"/>',
  snap: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.5"/>',
  pencil: '<path d="M4 20v-4L16 4l4 4L8 20z"/>',
  clock: '<path d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7v5l3 3"/>',
  drop: '<path d="M12 3c3.4 4 6 7.2 6 10.6a6 6 0 0 1-12 0C6 10.2 8.6 7 12 3z M9.4 14.4a2.8 2.8 0 0 0 2 2.4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};

// Fix urgency icons are bare paths so they can be tinted per row.
export const FIX_ICON = {
  soon: 'M12 3L2 21h20z M12 10v5 M12 18v.5',
  oil: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  any: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7v5l3 3',
};

export const ic = (name, opts) => svg(P[name], opts);
export const pathIcon = (d, color, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" style="flex-shrink:0"><path d="${d}"/></svg>`;

// Common sized variants used across the views.
export const I = {
  chev: (extra = 'style="flex-shrink:0;color:var(--mu)"') => svg(P.chevR, { size: 16, extra }),
  back: svg(P.chevL, { size: 22, join: true }),
  close: svg(P.close, { size: 14, sw: 2 }),
  plus: (size = 16, sw = 2) => svg(P.plus, { size, sw }),
  check: (size = 13, sw = 2, color) => svg(P.check2, { size, sw, extra: color ? `style="color:${color}"` : '' }),
};
