/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';
import https from 'node:https';

export function isPublicIp(address) {
  const version = isIP(address);
  if (version === 4) {
    const octets = address.split('.').map(Number);
    const [a, b] = octets;
    return !(a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && (b === 0 || b === 168))
      || (a === 198 && (b === 18 || b === 19 || b === 51))
      || (a === 203 && b === 0));
  }
  if (version === 6) {
    const ip = address.toLowerCase();
    if (ip.startsWith('::ffff:')) return isPublicIp(ip.slice(7));
    // Reject unspecified, loopback, IPv4-compatible, unique-local,
    // link-local, and multicast ranges. Public IPv6 remains supported.
    return ip !== '::' && ip !== '::1' && !ip.startsWith('::')
      && !ip.startsWith('fc') && !ip.startsWith('fd')
      && !/^fe[89ab]/.test(ip) && !ip.startsWith('ff')
      && !ip.startsWith('2001:db8:') && !ip.startsWith('2002:');
  }
  return false;
}

export async function resolvePublicHttpsUrl(rawUrl, lookupHost = lookup) {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error('Invalid URL'); }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
    throw new Error('Only public HTTPS URLs on the default port are allowed');
  }
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    throw new Error('Private or local network hosts are not allowed');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookupHost(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicIp(address))) {
    throw new Error('Private or reserved network addresses are not allowed');
  }
  return { url, address: addresses[0].address, family: isIP(addresses[0].address) };
}

export async function assertPublicHttpsUrl(rawUrl, lookupHost = lookup) {
  return (await resolvePublicHttpsUrl(rawUrl, lookupHost)).url;
}

export async function fetchPublicHttpsUrl(rawUrl, { lookupHost = lookup, maxBytes = 1_000_000, timeoutMs = 10_000 } = {}) {
  const { url, address, family } = await resolvePublicHttpsUrl(rawUrl, lookupHost);
  return new Promise((resolve, reject) => {
    const request = https.request(url, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZEARN-AI/1.0)' },
      lookup: (_hostname, options, callback) => {
        if (options?.all) callback(null, [{ address, family }]);
        else callback(null, address, family);
      },
    }, response => {
      const chunks = [];
      let bytes = 0;
      response.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > maxBytes) {
          request.destroy(new Error(`Page exceeds the ${maxBytes} byte fetch limit`));
          return;
        }
        chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => resolve({
        statusCode: response.statusCode || 0,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
        url: url.toString(),
      }));
    });
    request.setTimeout(timeoutMs, () => request.destroy(new Error('Page fetch timed out')));
    request.on('error', reject);
    request.end();
  });
}
