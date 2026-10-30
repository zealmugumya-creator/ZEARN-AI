import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApiUrl } from '../httpApiPath.js';

const BASE = 'https://api.example.com/v1';

test('builds URLs under the configured base', () => {
  assert.equal(buildApiUrl(BASE, '/users'), 'https://api.example.com/v1/users');
  assert.equal(buildApiUrl('https://api.example.com/', '/users'), 'https://api.example.com/users');
  assert.equal(buildApiUrl(BASE, '/search', { q: 'a b', page: 2 }), 'https://api.example.com/v1/search?q=a+b&page=2');
});

test('refuses paths that would send the Authorization header to another host', () => {
  for (const bad of ['@evil.com', '/x@evil.com', '//evil.com', 'https://evil.com/x', '\\evil.com', 'users', '', null, undefined, 42]) {
    assert.throws(() => buildApiUrl(BASE, bad), /Path must be|outside/, String(bad));
  }
});

test('refuses control characters and traversal out of the base path', () => {
  assert.throws(() => buildApiUrl(BASE, '/ok\nHost: evil.com'), /Path must be/);
  assert.throws(() => buildApiUrl(BASE, '/../../etc/passwd'), /outside/);
  assert.throws(() => buildApiUrl(BASE, '/../v2/secret'), /outside/);
});

test('rejects an invalid or non-http base URL', () => {
  assert.throws(() => buildApiUrl('not a url', '/x'), /invalid base URL/);
  assert.throws(() => buildApiUrl('file:///etc', '/x'), /http or https/);
});
