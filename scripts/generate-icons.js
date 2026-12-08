/**
 * Renders every app icon and splash asset from assets/brand/mark.js.
 * Usage: node scripts/generate-icons.js   (needs Playwright + Chromium and Python Pillow)
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const { markSvg } = require('../assets/brand/mark.js');

const ASSETS = path.join(__dirname, '..', 'assets');

// Android adaptive icons are masked to a circle/squircle; keep the mark inside the
// central safe zone (66 of 108 dp), hence the smaller scale.
const OUTPUTS = [
  { file: 'icon.png', size: 1024, opts: { background: true, scale: 0.8 }, opaque: true },
  { file: 'android-icon-background.png', size: 1024, opts: { background: true, mark: false }, opaque: true },
  { file: 'android-icon-foreground.png', size: 1024, opts: { scale: 0.6 } },
  { file: 'android-icon-monochrome.png', size: 1024, opts: { variant: 'mono', scale: 0.6 } },
  { file: 'splash-icon.png', size: 1024, opts: { scale: 0.92 } },
  { file: 'notification-icon.png', size: 96, opts: { variant: 'mono', scale: 0.95, streaks: false } },
  { file: 'favicon.png', size: 48, opts: { background: true, scale: 0.86 }, opaque: true },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const o of OUTPUTS) {
    await page.setViewportSize({ width: o.size, height: o.size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markSvg({ size: o.size, ...o.opts })}</body></html>`);
    const out = path.join(ASSETS, o.file);
    await page.locator('svg').screenshot({ path: out, omitBackground: !o.opaque });
    if (o.opaque) {
      // App stores reject icons with an alpha channel; flatten to RGB.
      execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert("RGB");im.save(sys.argv[1],optimize=True)', out]);
    }
    console.log(`✓ ${o.file} (${o.size}px)`);
  }
  fs.writeFileSync(path.join(ASSETS, 'brand', 'paceflow-icon.svg'), markSvg({ background: true, scale: 0.8, size: 1024 }));
  fs.writeFileSync(path.join(ASSETS, 'brand', 'paceflow-mark.svg'), markSvg({ size: 1024 }));
  console.log('✓ brand/paceflow-icon.svg, brand/paceflow-mark.svg');
  await browser.close();
})();
