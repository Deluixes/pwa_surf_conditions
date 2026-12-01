import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import path from 'node:path';

// Icônes générées par scripts/generate-icons.mjs. iOS remplit de noir les pixels
// transparents de l'apple-touch-icon : l'icône Apple doit être pleine, coins compris.

const ROOT = path.resolve(__dirname, '..');
const APPLE_ICON = path.join(ROOT, 'public/icons/apple-touch-icon.png');

interface Png {
  width: number;
  height: number;
  alphaAt: (x: number, y: number) => number;
}

// Décodeur PNG minimal (8 bits, RGB ou RGBA, sans entrelacement), suffisant pour
// les captures de Chrome
function readPng(file: string): Png {
  const buf = readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || buf[28] !== 0) {
    throw new Error(`PNG non pris en charge (profondeur ${bitDepth}, type ${colorType})`);
  }
  const channels = colorType === 6 ? 4 : 3;

  const idat: Buffer[] = [];
  for (let pos = 8; pos < buf.length; ) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IDAT') idat.push(buf.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));

  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const v = raw[y * (stride + 1) + 1 + i];
      const a = i >= channels ? pixels[y * stride + i - channels] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + i] : 0;
      const c = i >= channels && y > 0 ? pixels[(y - 1) * stride + i - channels] : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = b;
      else if (filter === 3) pred = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[y * stride + i] = (v + pred) & 0xff;
    }
  }
  return {
    width,
    height,
    alphaAt: (x, y) => (channels === 4 ? pixels[y * stride + x * channels + 3] : 255),
  };
}

describe('apple-touch-icon', () => {
  it('existe en 180 × 180 px', () => {
    expect(existsSync(APPLE_ICON)).toBe(true);
    const png = readPng(APPLE_ICON);
    expect([png.width, png.height]).toEqual([180, 180]);
  });

  it("est pleine jusqu'aux coins (aucun pixel transparent)", () => {
    const png = readPng(APPLE_ICON);
    const last = png.width - 1;
    for (const [x, y] of [[0, 0], [last, 0], [0, last], [last, last], [90, 90]]) {
      expect(png.alphaAt(x, y), `pixel ${x},${y}`).toBe(255);
    }
  });

  it('est celle que le layout annonce à iOS', () => {
    const layout = readFileSync(path.join(ROOT, 'app/layout.tsx'), 'utf8');
    expect(layout).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
  });
});
