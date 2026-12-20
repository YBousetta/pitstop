// Renders the app icons with the preinstalled Chromium: node tools/make-icons.cjs
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const font = 'file://' + path.join(root, 'fonts/inter-latin.woff2');

// pad = share of the canvas kept clear around the mark (maskable icons need a safe zone)
const page = (size, pad) => `<!doctype html><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(${font}) format('woff2')}
html,body{margin:0;width:${size}px;height:${size}px;background:#141415}
.w{width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center}
.m{position:relative;font:700 ${Math.round(size * (1 - pad * 2) * 0.86)}px/1 Inter,sans-serif;color:#EDEDED;letter-spacing:-.04em;padding-right:${Math.round(size * 0.04)}px}
.d{position:absolute;right:0;bottom:${Math.round(size * (1 - pad * 2) * 0.1)}px;width:${Math.round(size * (1 - pad * 2) * 0.13)}px;height:${Math.round(size * (1 - pad * 2) * 0.13)}px;background:#E07A45}
</style><div class="w"><div class="m">P<span class="d"></span></div></div>`;

(async () => {
  fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
  const browser = await chromium.launch();
  const jobs = [
    ['icon-192.png', 192, 0.2],
    ['icon-512.png', 512, 0.2],
    ['icon-maskable-512.png', 512, 0.3],
    ['apple-touch-icon.png', 180, 0.2],
  ];
  for (const [name, size, pad] of jobs) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    await p.setContent(page(size, pad));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(root, 'icons', name) });
    await p.close();
  }
  await browser.close();
})();
