import sharp from "sharp";
import { Rng } from "./random";

/**
 * Generates synthetic "capture" images: an abstract app window with grey text lines,
 * table cells or chat bubbles. Never a real screenshot.
 */
export async function makePlaceholder(seed: number): Promise<Buffer> {
  const r = new Rng(seed);
  const w = 640;
  const h = 400;
  const layout = seed % 4;
  const parts: string[] = [];
  parts.push(`<rect width="${w}" height="${h}" rx="14" fill="#16120f"/>`);
  parts.push(`<rect x="0" y="0" width="${w}" height="34" rx="14" fill="#1f1a16"/><rect y="20" width="${w}" height="14" fill="#1f1a16"/>`);
  parts.push(`<circle cx="22" cy="17" r="5" fill="#3a332e"/><circle cx="40" cy="17" r="5" fill="#3a332e"/>`);
  parts.push(`<rect x="70" y="11" width="${200 + r.int(0, 200)}" height="12" rx="6" fill="#2b2420"/>`);
  if (layout === 0) {
    for (let i = 0; i < 12; i++) {
      parts.push(`<rect x="28" y="${60 + i * 25}" width="${180 + r.int(0, 380)}" height="9" rx="4.5" fill="#3b332e"/>`);
    }
  } else if (layout === 1) {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 6; col++) {
        const lit = r.chance(0.3);
        parts.push(`<rect x="${28 + col * 98}" y="${60 + row * 34}" width="86" height="12" rx="3" fill="${lit ? "#cfc7c0" : "#3b332e"}" opacity="${lit ? 0.75 : 1}"/>`);
      }
    }
  } else if (layout === 2) {
    for (let i = 0; i < 7; i++) {
      const right = i % 2 === 1;
      const bw = 160 + r.int(0, 200);
      parts.push(`<rect x="${right ? w - 28 - bw : 28}" y="${58 + i * 46}" width="${bw}" height="30" rx="12" fill="${right ? "#4a2a1c" : "#2b2420"}"/>`);
    }
  } else {
    parts.push(`<rect x="28" y="58" width="150" height="${h - 86}" rx="8" fill="#1f1a16"/>`);
    for (let i = 0; i < 10; i++) {
      parts.push(`<rect x="196" y="${64 + i * 30}" width="${200 + r.int(0, 220)}" height="10" rx="5" fill="#3b332e"/>`);
    }
    parts.push(`<rect x="196" y="${64 + r.int(2, 8) * 30 - 4}" width="${120 + r.int(0, 120)}" height="18" rx="9" fill="#a8482a" opacity=".8"/>`);
  }
  parts.push(`<text x="${w - 20}" y="${h - 16}" text-anchor="end" font-family="sans-serif" font-size="11" fill="#5b524c">Synthetic demo capture</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${parts.join("")}</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 70 }).toBuffer();
}
