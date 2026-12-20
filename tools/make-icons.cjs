// Renders the app icons from tools/icon-dark.html (the dark icon from the design) with the
// preinstalled Chromium: node tools/make-icons.cjs
// The artwork is a plain square; the wheel fits inside the 80% safe zone, so the same image serves
// the maskable icon too. iOS and Android apply their own rounded mask.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const sizes = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
];

(async () => {
  fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
  const browser = await chromium.launch();
  for (const [name, size] of sizes) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    await p.goto('file://' + path.join(__dirname, 'icon-dark.html'));
    await p.evaluate((k) => { document.getElementById('icon').style.transform = `scale(${k})`; }, size / 1024);
    await p.screenshot({ path: path.join(root, 'icons', name) });
    await p.close();
  }
  await browser.close();
})();
