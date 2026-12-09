#!/usr/bin/env node
/**
 * Brings the Android project's art into pwa/public.
 *
 *   android res/mipmap/*.png       -> public/img/*.webp     (backgrounds, rosary beads; WebP, ~70% smaller)
 *   android res/drawable/ic_*.xml  -> public/icons/*.svg    (VectorDrawable -> SVG; tinted by CSS masks)
 *   icons/logo.psd (512 px)        -> public/pwa-*.png, apple-touch-icon.png, favicon.png
 *
 * Usage (from pwa/):  node scripts/copy-android-assets.mjs
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { initializeCanvas, readPsd } from 'ag-psd';

const PWA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = resolve(PWA_DIR, '..');
const RES = join(REPO, 'android/app/src/main/res');
const PUBLIC = join(PWA_DIR, 'public');
const OUT_IMG = join(PUBLIC, 'img');
const OUT_ICONS = join(PUBLIC, 'icons');

/** App background (colors.xml colorBackground) behind opaque / maskable icons. */
const ICON_BG = '#eceef7';

rmSync(OUT_IMG, { recursive: true, force: true });
mkdirSync(OUT_IMG, { recursive: true });
mkdirSync(OUT_ICONS, { recursive: true });

// ---- Bitmaps -> WebP --------------------------------------------------------
let images = 0;
let before = 0;
let after = 0;
for (const name of readdirSync(join(RES, 'mipmap'))) {
  if (!name.endsWith('.png')) continue;
  const src = join(RES, 'mipmap', name);
  const out = join(OUT_IMG, name.replace(/\.png$/, '.webp'));
  const info = await sharp(src).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(out);
  before += readFileSync(src).length;
  after += info.size;
  images++;
}

// ---- Vector drawables -> SVG -----------------------------------------------
const attr = (xml, name) => xml.match(new RegExp(`android:${name}="([^"]+)"`))?.[1];
let icons = 0;
for (const name of readdirSync(join(RES, 'drawable'))) {
  if (!/^ic_.*\.xml$/.test(name)) continue;
  const xml = readFileSync(join(RES, 'drawable', name), 'utf8');
  if (!xml.includes('<vector')) continue;
  const paths = [...xml.matchAll(/<path\b([\s\S]*?)\/>/g)].map(([, p]) => {
    const rule = attr(p, 'fillType') === 'evenOdd' ? ' fill-rule="evenodd"' : '';
    return `<path d="${attr(p, 'pathData')}"${rule}/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${attr(xml, 'viewportWidth')} ${attr(xml, 'viewportHeight')}" fill="#000">${paths.join('')}</svg>\n`;
  writeFileSync(join(OUT_ICONS, name.replace(/^ic_/, '').replace(/\.xml$/, '.svg')), svg);
  icons++;
}

// ---- App icons from the 512 px logo source ---------------------------------
// ag-psd only needs an ImageData factory to read the flattened composite; no canvas required.
initializeCanvas(
  () => {
    throw new Error('canvas not available');
  },
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);
const psd = readPsd(readFileSync(join(REPO, 'icons/logo.psd')), { skipLayerImageData: true, skipThumbnail: true, useImageData: true });
const { width, height, data } = psd.imageData;
const logo = await sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).png().toBuffer();

/** Logo scaled to `scale` of a `size` square, centred on a background (or transparent). */
async function icon(size, scale, background, file) {
  const inner = Math.round(size * scale);
  const art = await sharp(logo).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(join(PUBLIC, file));
}

await icon(192, 1, null, 'pwa-192x192.png');
await icon(512, 1, null, 'pwa-512x512.png');
// Maskable: art inside the 80% safe zone, opaque background (Android adaptive shapes).
await icon(512, 0.7, ICON_BG, 'pwa-maskable-512x512.png');
// iOS ignores transparency (renders black) and rounds corners itself.
await icon(180, 0.84, ICON_BG, 'apple-touch-icon.png');
await icon(64, 1, null, 'favicon.png');

// ---- iOS app (Capacitor), when the Xcode project exists ---------------------
const IOS_ASSETS = join(PWA_DIR, 'ios/App/App/Assets.xcassets');
let iosNote = '';
try {
  readdirSync(IOS_ASSETS);
  const bg = { r: 0xec, g: 0xee, b: 0xf7, alpha: 1 };
  /** Opaque square with the logo centred (the App Store rejects icons with an alpha channel). */
  const opaque = async (size, scale, file) => {
    const inner = Math.round(size * scale);
    const art = await sharp(logo).resize(inner, inner, { kernel: 'lanczos3' }).toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
      .composite([{ input: art, gravity: 'center' }])
      .flatten({ background: bg })
      .removeAlpha()
      .png({ compressionLevel: 9 })
      .toFile(file);
  };
  // File names match the Contents.json Capacitor generated, so the asset catalogs need no edits.
  await opaque(1024, 0.84, join(IOS_ASSETS, 'AppIcon.appiconset/AppIcon-512@2x.png'));
  for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    await opaque(2732, 0.22, join(IOS_ASSETS, 'Splash.imageset', name));
  }
  iosNote = ' iOS: app icon + splash.';
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}

const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`Images: ${images} PNG -> WebP (${kb(before)} -> ${kb(after)}). Icons: ${icons} SVG. App icons: 5 PNG.${iosNote}`);
