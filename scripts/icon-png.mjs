// Shared, dependency-free PNG helpers for the Unrushed mark.
// Used by scripts/make-icons.mjs (PWA icons) and scripts/make-android-icons.mjs.
import { deflateSync } from 'node:zlib';

export const PAPER = [247, 243, 234, 255];
export const GREEN = [60, 122, 107, 255];
export const AMBER = [234, 181, 95, 255];

export function roundedRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const cx = Math.max(x0 + r, Math.min(px, x1 - r));
  const cy = Math.max(y0 + r, Math.min(py, y1 - r));
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

export function circle(px, py, cx, cy, r) {
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

export function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Paints the open speech-bubble mark inside the square [x0, y0, x0 + w, y0 + w].
export function paintMark(px, width, height, x0, y0, w) {
  const x1 = x0 + w;
  const y1 = y0 + w;
  const rOuter = w * 0.28;
  const stroke = w * 0.075;
  const rInner = Math.max(1, rOuter - stroke);
  // Opening (gap) on the right side, amber dot resting in it.
  const gap = { x: x0 + w * 0.82, y: y0 + w * 0.4, r: w * 0.22 };
  const dot = { x: x0 + w * 0.7, y: y0 + w * 0.4, r: w * 0.055 };

  const yStart = Math.max(0, Math.floor(y0));
  const yEnd = Math.min(height, Math.ceil(y1));
  const xStart = Math.max(0, Math.floor(x0));
  const xEnd = Math.min(width, Math.ceil(x1));
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const idx = (y * width + x) * 4;
      const inOuter = roundedRect(x, y, x0, y0, x1, y1, rOuter);
      const inInner = roundedRect(x, y, x0 + stroke, y0 + stroke, x1 - stroke, y1 - stroke, rInner);
      const isStroke = inOuter && !inInner;
      const inGap = circle(x, y, gap.x, gap.y, gap.r);
      const inDot = circle(x, y, dot.x, dot.y, dot.r);
      if (inDot) {
        px[idx + 0] = AMBER[0];
        px[idx + 1] = AMBER[1];
        px[idx + 2] = AMBER[2];
        px[idx + 3] = 255;
      } else if (isStroke && !inGap) {
        px[idx + 0] = GREEN[0];
        px[idx + 1] = GREEN[1];
        px[idx + 2] = GREEN[2];
        px[idx + 3] = 255;
      }
    }
  }
}

// A square app icon. transparent=true leaves the background empty (adaptive
// icon foreground layer); round=true clips the background to a circle.
export function drawIcon(size, { maskable = false, rounded = true, transparent = false, round = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  if (!transparent) {
    for (let i = 0; i < size * size; i++) {
      px[i * 4 + 0] = PAPER[0];
      px[i * 4 + 1] = PAPER[1];
      px[i * 4 + 2] = PAPER[2];
      px[i * 4 + 3] = 255;
    }
    if (round) {
      const c = (size - 1) / 2;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!circle(x, y, c, c, size / 2)) px[(y * size + x) * 4 + 3] = 0;
        }
      }
    } else if (rounded && !maskable) {
      const corner = Math.max(1, size * 0.22);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!roundedRect(x, y, 0, 0, size - 1, size - 1, corner)) px[(y * size + x) * 4 + 3] = 0;
        }
      }
    }
  }
  // The mark lives in a normalized square, padded for the maskable safe zone.
  const pad = maskable ? 0.22 : 0.18;
  paintMark(px, size, size, size * pad, size * pad, size * (1 - 2 * pad));
  return encodePNG(size, size, px);
}

// A paper-colored splash screen with the mark centered at ~32% of the short side.
export function drawSplash(width, height) {
  const px = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    px[i * 4 + 0] = PAPER[0];
    px[i * 4 + 1] = PAPER[1];
    px[i * 4 + 2] = PAPER[2];
    px[i * 4 + 3] = 255;
  }
  const w = Math.min(width, height) * 0.32;
  paintMark(px, width, height, (width - w) / 2, (height - w) / 2, w);
  return encodePNG(width, height, px);
}
