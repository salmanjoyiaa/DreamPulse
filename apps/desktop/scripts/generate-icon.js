/**
 * Generates DreamPulse pulse-mark icons (PNG + Windows ICO) with zero deps.
 * Orange/red rounded square + white ECG pulse line.
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const OUT_DIR = path.join(__dirname, "..", "build");

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function roundedRectMask(size, radius) {
  const mask = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x < radius ? radius - x : x >= size - radius ? x - (size - radius - 1) : 0;
      const dy = y < radius ? radius - y : y >= size - radius ? y - (size - radius - 1) : 0;
      if (dx === 0 && dy === 0) {
        mask[y * size + x] = 1;
      } else {
        const d = Math.sqrt(dx * dx + dy * dy);
        mask[y * size + x] = d <= radius ? 1 : clamp(1 - (d - radius), 0, 1);
      }
    }
  }
  return mask;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby || 1;
  let t = (apx * abx + apy * aby) / ab2;
  t = clamp(t, 0, 1);
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

/** Pulse polyline in unit coords (0..1), matching marketing logo shape */
const PULSE = [
  [0.16, 0.53],
  [0.3, 0.53],
  [0.38, 0.31],
  [0.5, 0.75],
  [0.59, 0.5],
  [0.63, 0.56],
  [0.84, 0.56],
];

function paintIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const pad = Math.round(size * 0.04);
  const inner = size - pad * 2;
  const radius = Math.round(inner * 0.28);
  const mask = roundedRectMask(inner, radius);

  // Orange → coral gradient fill
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const ix = x - pad;
      const iy = y - pad;
      if (ix < 0 || iy < 0 || ix >= inner || iy >= inner) {
        rgba[i + 3] = 0;
        continue;
      }
      const a = mask[iy * inner + ix];
      if (a <= 0) {
        rgba[i + 3] = 0;
        continue;
      }
      const t = (ix + iy) / (inner * 2);
      const r = Math.round(255 - t * 20); // #FF5722 → warmer
      const g = Math.round(87 + t * 50); // toward #FF8A50
      const b = Math.round(34 + t * 30);
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = Math.round(255 * a);
    }
  }

  // White pulse stroke
  const stroke = Math.max(1.6, size * 0.055);
  const pts = PULSE.map(([ux, uy]) => [pad + ux * inner, pad + uy * inner]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let minD = Infinity;
      for (let s = 0; s < pts.length - 1; s++) {
        const d = distToSegment(x + 0.5, y + 0.5, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]);
        if (d < minD) minD = d;
      }
      if (minD <= stroke) {
        const i = (y * size + x) * 4;
        if (rgba[i + 3] === 0) continue;
        const edge = clamp(1 - (minD - stroke * 0.55) / (stroke * 0.45), 0, 1);
        const w = 0.55 + 0.45 * edge;
        rgba[i] = Math.round(255 * w + rgba[i] * (1 - w));
        rgba[i + 1] = Math.round(255 * w + rgba[i + 1] * (1 - w));
        rgba[i + 2] = Math.round(255 * w + rgba[i + 2] * (1 - w));
      }
    }
  }

  return rgba;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
  }
  return ~c >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(rgba, size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Build a multi-size .ico from PNG buffers (PNG-in-ICO, Vista+) */
function encodeIco(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  const bodies = [];
  for (let i = 0; i < count; i++) {
    const { size, png } = pngEntries[i];
    const o = i * 16;
    dir[o] = size >= 256 ? 0 : size;
    dir[o + 1] = size >= 256 ? 0 : size;
    dir[o + 2] = 0;
    dir[o + 3] = 0;
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(png.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    bodies.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, dir, ...bodies]);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngEntries = sizes.map((size) => {
    const rgba = paintIcon(size);
    const png = encodePng(rgba, size);
    return { size, png };
  });

  const icon256 = pngEntries.find((e) => e.size === 256).png;
  fs.writeFileSync(path.join(OUT_DIR, "icon.png"), icon256);
  fs.writeFileSync(path.join(OUT_DIR, "icon.ico"), encodeIco(pngEntries));
  console.log("Wrote", path.join(OUT_DIR, "icon.png"), "and icon.ico");
}

main();
