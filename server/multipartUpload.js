/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

function parseParts(body, contentType, { maxFiles = 1, preserveRelativePaths = false } = {}) {
  const match = /^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(String(contentType || ''));
  if (!match) {
    const error = new Error('Upload must use multipart/form-data with a valid boundary.');
    error.statusCode = 415;
    throw error;
  }
  const boundary = match[1] || match[2];
  if (boundary.length > 200 || /[\r\n]/.test(boundary)) {
    const error = new Error('Upload boundary is invalid.');
    error.statusCode = 400;
    throw error;
  }
  const input = Buffer.from(body);
  const delimiter = Buffer.from(`--${boundary}`);
  const fileParts = [];
  let cursor = 0;
  let partCount = 0;
  while (cursor < input.length) {
    const start = input.indexOf(delimiter, cursor);
    if (start < 0) break;
    let partStart = start + delimiter.length;
    if (input.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) break;
    if (!input.subarray(partStart, partStart + 2).equals(Buffer.from('\r\n'))) {
      const error = new Error('Malformed multipart boundary.');
      error.statusCode = 400;
      throw error;
    }
    partStart += 2;
    const headerEnd = input.indexOf(Buffer.from('\r\n\r\n'), partStart);
    if (headerEnd < 0 || headerEnd - partStart > 8192) {
      const error = new Error('Multipart headers are invalid or too large.');
      error.statusCode = 400;
      throw error;
    }
    const headers = input.toString('latin1', partStart, headerEnd);
    const next = input.indexOf(Buffer.from(`\r\n--${boundary}`), headerEnd + 4);
    if (next < 0) {
      const error = new Error('Multipart body is incomplete.');
      error.statusCode = 400;
      throw error;
    }
    if (++partCount > maxFiles + 20) {
      const error = new Error('Multipart request contains too many parts.');
      error.statusCode = 413;
      throw error;
    }
    if (/content-disposition\s*:[^\r\n]*\bfilename\s*=/i.test(headers)) {
      const disposition = /^content-disposition\s*:[^\r\n]*$/im.exec(headers)?.[0] || '';
      const filenameMatch = /\bfilename="((?:[^"\\]|\\.)*)"/i.exec(disposition);
      const rawName = filenameMatch?.[1] || 'file.txt';
      const pathName = rawName.replace(/\\/g, '/');
      const segments = pathName.split('/');
      if (preserveRelativePaths && (pathName.startsWith('/') || /^[a-z]:/i.test(pathName)
          || segments.some(segment => !segment || segment === '.' || segment === '..'))) {
        const error = new Error('Uploaded relative file path is unsafe.');
        error.statusCode = 400;
        throw error;
      }
      const leaf = segments.at(-1).replace(/[\x00-\x1f\x7f]/g, '').trim();
      const filename = (preserveRelativePaths ? segments.join('/') : leaf).slice(0, 240);
      if (!filename) {
        const error = new Error('Uploaded filename is empty.');
        error.statusCode = 400;
        throw error;
      }
      const fileBuffer = input.subarray(headerEnd + 4, next);
      if (!fileBuffer.length) {
        const error = new Error('The uploaded file is empty.');
        error.statusCode = 400;
        throw error;
      }
      fileParts.push({ filename, fileBuffer: Buffer.from(fileBuffer) });
      if (fileParts.length > maxFiles) {
        const message = maxFiles === 1 ? 'Upload one file per request.' : `Upload no more than ${maxFiles} files at once.`;
        const error = new Error(message);
        error.statusCode = 413;
        throw error;
      }
    }
    cursor = next + 2;
  }
  if (!fileParts.length) {
    const error = new Error('No file content found in the upload.');
    error.statusCode = 400;
    throw error;
  }
  return fileParts;
}

export function parseMultipartFiles(body, contentType, options = {}) {
  return parseParts(body, contentType, { maxFiles: 10, ...options });
}

/** Compatibility adapter for existing single-file upload consumers. */
export function parseMultipartFile(body, contentType) {
  return parseParts(body, contentType, { maxFiles: 1 })[0];
}\n