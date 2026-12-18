#!/usr/bin/env node
/**
 * Zero-dependency deterministic PNG icon generator for FedNotes Collector.
 * Rasterizes the 64x64 design from icons/icon.svg into 16x16, 48x48, and 128x128 RGBA PNGs.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ICON_SIZES = [16, 48, 128];

const COLORS = {
  bg: [0x1e, 0x3a, 0x8a], // #1E3A8A
  doc: [0xff, 0xff, 0xff], // #FFFFFF
  fold: [0x93, 0xc5, 0xfd], // #93C5FD
  line1: [0x1e, 0x3a, 0x8a], // #1E3A8A
  line2: [0x3b, 0x82, 0xf6], // #3B82F6
  line3: [0x60, 0xa5, 0xfa], // #60A5FA
};

// Precomputed IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth: 8
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression: deflate
  ihdr[11] = 0; // filter: adaptive (method 0)
  ihdr[12] = 0; // interlace: none

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0 (None)
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function inRoundedRect(x, y, rx0, ry0, w, h, r) {
  if (x < rx0 || x > rx0 + w || y < ry0 || y > ry0 + h) {
    return false;
  }
  const rad = Math.min(r, w / 2, h / 2);
  const left = rx0 + rad;
  const right = rx0 + w - rad;
  const top = ry0 + rad;
  const bottom = ry0 + h - rad;

  let dx = 0;
  if (x < left) dx = left - x;
  else if (x > right) dx = x - right;

  let dy = 0;
  if (y < top) dy = top - y;
  else if (y > bottom) dy = y - bottom;

  return dx * dx + dy * dy <= rad * rad;
}

/**
 * Evaluates the icon design at viewBox coordinates (x, y) in [0, 64] x [0, 64].
 * Returns [r, g, b] for opaque pixels or null for transparent exterior.
 */
function sampleIcon(x, y) {
  // Outer rounded background: <rect width="64" height="64" rx="14" fill="#1E3A8A"/>
  if (!inRoundedRect(x, y, 0, 0, 64, 64, 14)) {
    return null;
  }

  // Three horizontal note lines
  if (inRoundedRect(x, y, 20, 31, 22, 3.5, 1.75)) {
    return COLORS.line1;
  }
  if (inRoundedRect(x, y, 20, 38, 18, 3.5, 1.75)) {
    return COLORS.line2;
  }
  if (inRoundedRect(x, y, 20, 45, 13, 3.5, 1.75)) {
    return COLORS.line3;
  }

  // Folded corner triangle: <path d="M38 16v10h10" fill="#93C5FD"/>
  if (x >= 38 && x <= 48 && y >= 16 && y <= 26 && x - y <= 22) {
    return COLORS.fold;
  }

  // White document body: M18 16h20l10 10v22a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4z
  if (inRoundedRect(x, y, 14, 16, 34, 36, 4) && x - y <= 22) {
    return COLORS.doc;
  }

  return COLORS.bg;
}

export function renderIconRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = size <= 48 ? 8 : 4;
  const totalSamples = samples * samples;
  const scale = 64 / size;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;

      for (let sy = 0; sy < samples; sy++) {
        const vy = (py + (sy + 0.5) / samples) * scale;
        for (let sx = 0; sx < samples; sx++) {
          const vx = (px + (sx + 0.5) / samples) * scale;
          const rgb = sampleIcon(vx, vy);
          if (rgb !== null) {
            sumR += rgb[0];
            sumG += rgb[1];
            sumB += rgb[2];
            sumA += 1;
          }
        }
      }

      const offset = (py * size + px) * 4;
      if (sumA > 0) {
        // Premultiplied-alpha average prevents dark edge fringing at rounded corners
        rgba[offset] = Math.round(sumR / sumA);
        rgba[offset + 1] = Math.round(sumG / sumA);
        rgba[offset + 2] = Math.round(sumB / sumA);
        rgba[offset + 3] = Math.round((sumA / totalSamples) * 255);
      } else {
        rgba[offset] = 0;
        rgba[offset + 1] = 0;
        rgba[offset + 2] = 0;
        rgba[offset + 3] = 0;
      }
    }
  }

  return rgba;
}

export function generateIcons(repoRoot) {
  const iconsDir = path.join(repoRoot, "icons");
  fs.mkdirSync(iconsDir, { recursive: true });

  const outputs = [];
  for (const size of ICON_SIZES) {
    const rgba = renderIconRgba(size);
    const png = encodePng(size, size, rgba);
    const outPath = path.join(iconsDir, `icon-${size}.png`);
    fs.writeFileSync(outPath, png);
    outputs.push({ size, path: outPath, bytes: png.length });
  }
  return outputs;
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(scriptDir, "..");
  const results = generateIcons(repoRoot);
  for (const item of results) {
    console.log(
      `Generated ${path.relative(repoRoot, item.path)} (${item.size}x${item.size}, ${item.bytes} bytes)`
    );
  }
}
