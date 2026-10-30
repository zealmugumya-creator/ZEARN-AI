/**
 * Build the URL for an MCP http_api call and refuse anything that would leave
 * the configured API.
 *
 * The model chooses `path`. A value such as "@evil.com", "//evil.com" or
 * "\\evil.com" would otherwise change the host that receives the stored
 * Authorization header.
 */
export function buildApiUrl(baseUrl, path, params) {
  let base;
  try { base = new URL(String(baseUrl)); } catch { throw new Error('API server has an invalid base URL'); }
  if (!['https:', 'http:'].includes(base.protocol)) throw new Error('API base URL must be http or https');

  const raw = typeof path === 'string' ? path : '';
  if (!raw.startsWith('/') || raw.startsWith('//') || /[\\\u0000-\u001f\u007f@]/.test(raw) || raw.includes('://')) {
    throw new Error('Path must be a relative path that starts with a single "/"');
  }

  const basePath = base.pathname.replace(/\/+$/, '');
  const url = new URL(base.origin + basePath + raw);
  if (url.origin !== base.origin) throw new Error('Path points outside the configured API');
  if (basePath && url.pathname !== basePath && !url.pathname.startsWith(basePath + '/')) {
    throw new Error('Path points outside the configured API');
  }
  if (params && typeof params === 'object') {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  }
  return url.toString();
}
