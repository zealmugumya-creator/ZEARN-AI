/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

/**
 * Opt-in local-only smoke check for a configured Ollama vision model.
 * Sends a generated geometric icon to localhost; never uses a camera or user image.
 * Run: node test/localVisionSmoke.mjs [model-id]
 */
import zlib from 'node:zlib';
import { evaluateSyntheticVisionAnswer } from '../visionBenchmark.js';

function makeSyntheticPng() {
  const width = 128;
  const height = 128;
  const pixels = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      const dx = x - 64;
      const dy = y - 70;
      const redCircle = dx * dx / 1100 + dy * dy / 1100 < 1;
      const pixel = row + 1 + x * 3;
      pixels[pixel] = redCircle ? 220 : 235;
      pixels[pixel + 1] = redCircle ? 35 : 242;
      pixels[pixel + 2] = redCircle ? 35 : 250;
    }
  }

  const crcTable = Array.from({ length: 256 }, (_, value) => {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    return crc >>> 0;
  });
  const crc32 = bytes => {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const typeAndData = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    const checksum = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    checksum.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, checksum]);
  };

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const model = process.argv[2] || 'moondream:latest';
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(new Error('Local vision smoke test timed out')), 180_000);
try {
  const image = makeSyntheticPng().toString('base64');
  const inferenceStartedAt = performance.now();
  const response = await fetch('http://127.0.0.1:11434/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: [
        { type: 'text', text: 'Describe this simple synthetic icon in one short sentence.' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${image}` } },
      ] }],
      max_tokens: 128,
      stream: false,
    }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}: ${JSON.stringify(result?.error || 'no error detail').slice(0, 200)}`);
  const answer = result?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('Ollama returned no vision answer');
  const benchmark = evaluateSyntheticVisionAnswer(answer);
  console.log(JSON.stringify({ status: response.status, requestedModel: model, actualModel: result.model, inferenceMs: Math.round(performance.now() - inferenceStartedAt), benchmark, response: answer.slice(0, 400) }));
  if (!benchmark.passed) process.exitCode = 1;
} finally {
  clearTimeout(timer);
}
