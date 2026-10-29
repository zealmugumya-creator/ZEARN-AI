/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export function parseMultipartFile(body, contentType) {
  const match = /^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(String(contentType || ''));
  if (!match) {
    const error = new Error('Upload must use multipart/form-data with a valid boundary.');
    error.statusCode = 415;
    throw error;
  }

  const boundary = match[1] || match[2];
  const parts = Buffer.from(body).toString('binary').split(`--${boundary}`);
  for (const part of parts) {
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) continue;
    const headers = part.slice(0, headerEnd);
    if (!/content-disposition\s*:[^\r\n]*\bfilename=/i.test(headers)) continue;

    const filenameMatch = /\bfilename="([^"]*)"/i.exec(headers);
    let filename = filenameMatch?.[1] || 'file.txt';
    filename = filename.replace(/\\/g, '/').split('/').pop().slice(0, 180) || 'file.txt';
    let content = part.slice(headerEnd + 4);
    if (content.endsWith('\r\n')) content = content.slice(0, -2);
    const fileBuffer = Buffer.from(content, 'binary');
    if (!fileBuffer.length) {
      const error = new Error('The uploaded file is empty.');
      error.statusCode = 400;
      throw error;
    }
    return { filename, fileBuffer };
  }

  const error = new Error('No file content found in the upload.');
  error.statusCode = 400;
  throw error;
}
