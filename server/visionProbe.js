/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — vision probe.
 * A provider "vision test" that passes on any non-empty reply proves nothing: a model that
 * ignores the image can still answer. This renders a PNG of a fresh random number (no
 * dependencies) and the test passes only if the model reads that exact number back.
 */

import { deflateSync } from 'node:zlib';
import { randomInt } from 'node:crypto';

// 5x7 bitmap font for digits 0-9 (rows top to bottom, 1 = ink).
export const DIGIT_FONT = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Render digits as a black-on-white greyscale PNG. Returns a Buffer. */
export function renderDigitsPng(digits, { scale = 14, margin = 28 } = {}) {
  const text = String(digits);
  if (!/^\d{1,12}$/.test(text)) throw new Error('digits must be 1-12 digits');
  const glyphW = 5, glyphH = 7, gap = 1;
  const width = margin * 2 + (text.length * glyphW + (text.length - 1) * gap) * scale;
  const height = margin * 2 + glyphH * scale;
  const raw = Buffer.alloc((width + 1) * height, 0xff); // each row: filter byte 0 then pixels
  for (let y = 0; y < height; y++) raw[y * (width + 1)] = 0;
  text.split('').forEach((ch, i) => {
    const rows = DIGIT_FONT[ch];
    for (let gy = 0; gy < glyphH; gy++) for (let gx = 0; gx < glyphW; gx++) {
      if (rows[gy][gx] !== '1') continue;
      const x0 = margin + (i * (glyphW + gap) + gx) * scale;
      const y0 = margin + gy * scale;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        raw[(y0 + dy) * (width + 1) + 1 + x0 + dx] = 0;
      }
    }
  });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 0; // 8-bit greyscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A fresh probe: { image: base64 PNG, mime, code, prompt }. */
export function makeVisionProbe(random = () => randomInt(1000, 10000)) {
  const code = String(random());
  return {
    image: renderDigitsPng(code).toString('base64'),
    mime: 'image/png',
    code,
    prompt: 'The image shows a number written in black digits on a white background. Reply with only that number and nothing else.',
  };
}

/** True only if the reply contains exactly the probe's digits (not as part of a longer number). */
export function visionProbeReadsCode(response, code) {
  if (typeof response !== 'string' || !/^\d{1,12}$/.test(String(code))) return false;
  const found = response.replace(/[,\s]/g, '').match(/\d+/g) || [];
  return found.includes(String(code));
}
