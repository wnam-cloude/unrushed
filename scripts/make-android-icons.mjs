// Generates the Android launcher icons and splash screens from the same mark
// used for the PWA icons. Run after `npx cap add android` (outputs are committed).
import { writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawIcon, drawSplash } from './icon-png.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const res = join(root, '..', 'android', 'app', 'src', 'main', 'res');
if (!existsSync(res)) {
  console.error('[android-icons] android/ not found — run "npx cap add android" first');
  process.exit(1);
}

// Legacy launcher icon sizes. The adaptive foreground canvas is 108dp; at each
// density its pixel size is the legacy size × 108/48.
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(densities)) {
  const dir = join(res, `mipmap-${density}`);
  writeFileSync(join(dir, 'ic_launcher.png'), drawIcon(size));
  writeFileSync(join(dir, 'ic_launcher_round.png'), drawIcon(size, { round: true }));
  const fg = Math.round((size * 108) / 48);
  writeFileSync(
    join(dir, 'ic_launcher_foreground.png'),
    drawIcon(fg, { maskable: true, rounded: false, transparent: true }),
  );
  console.log(`[android-icons] mipmap-${density}: ${size}px launcher, ${fg}px foreground`);
}

// Splash images: keep each density's existing dimensions, redraw on paper.
for (const entry of readdirSync(res)) {
  if (!entry.startsWith('drawable')) continue;
  const file = join(res, entry, 'splash.png');
  if (!existsSync(file)) continue;
  const b = readFileSync(file);
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  writeFileSync(file, drawSplash(w, h));
  console.log(`[android-icons] ${entry}/splash.png ${w}x${h}`);
}

console.log('[android-icons] done');
