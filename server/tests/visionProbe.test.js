import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { renderDigitsPng, makeVisionProbe, visionProbeReadsCode, DIGIT_FONT } from '../visionProbe.js';

// Independent decoder: validates CRCs, inflates IDAT, then reads digits back by sampling glyph cells.
function decode(png) {
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let off = 8, width, height; const idat = [];
  while (off < png.length) {
    const len = png.readUInt32BE(off); const type = png.toString('ascii', off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); }
    if (type === 'IDAT') idat.push(data);
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  assert.equal(raw.length, (width + 1) * height);
  return { width, height, px: (x, y) => raw[y * (width + 1) + 1 + x] };
}

function readDigits(png, count, { scale = 14, margin = 28 } = {}) {
  const img = decode(png);
  let out = '';
  for (let i = 0; i < count; i++) {
    const bits = [];
    for (let gy = 0; gy < 7; gy++) {
      let row = '';
      for (let gx = 0; gx < 5; gx++) {
        const x = margin + (i * 6 + gx) * scale + scale / 2, y = margin + gy * scale + scale / 2;
        row += img.px(x, y) < 128 ? '1' : '0';
      }
      bits.push(row);
    }
    const match = Object.entries(DIGIT_FONT).find(([, rows]) => rows.join('') === bits.join(''));
    out += match ? match[0] : '?';
  }
  return out;
}

test('rendered PNG is valid and the digits can be read back from its pixels', () => {
  for (const code of ['4821', '1000', '9076', '0123456789']) {
    assert.equal(readDigits(renderDigitsPng(code), code.length), code);
  }
});

test('each probe is fresh and carries its own code', () => {
  const a = makeVisionProbe(), b = makeVisionProbe(() => 4821);
  assert.match(a.code, /^\d{4}$/);
  assert.equal(b.code, '4821');
  assert.equal(readDigits(Buffer.from(b.image, 'base64'), 4), '4821');
  assert.equal(b.mime, 'image/png');
});

test('a model that ignores the image fails; one that reads it passes', () => {
  assert.equal(visionProbeReadsCode('I see a white image.', '4821'), false);
  assert.equal(visionProbeReadsCode('7319', '4821'), false);
  assert.equal(visionProbeReadsCode('48210', '4821'), false);
  assert.equal(visionProbeReadsCode('4821', '4821'), true);
  assert.equal(visionProbeReadsCode('The number is 4,821.', '4821'), true);
  assert.equal(visionProbeReadsCode('', '4821'), false);
});

test('rejects non-digit input', () => {
  assert.throws(() => renderDigitsPng('12a4'));
});
