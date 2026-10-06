/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Read a request body without retaining more than maxBytes in memory. */
export async function readBoundedBody(request, maxBytes) {
  const chunks = [];
  let size = 0;
  let exceeded = false;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      exceeded = true;
      chunks.length = 0;
      continue;
    }
    if (!exceeded) chunks.push(buffer);
  }

  if (exceeded) {
    const error = new Error('Request body exceeds the allowed size');
    error.statusCode = 413;
    throw error;
  }
  return Buffer.concat(chunks, size);
}

export function isTextWithinByteLimit(value, maxBytes) {
  return typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= maxBytes;
}
