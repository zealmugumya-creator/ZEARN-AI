import test from 'node:test';
import assert from 'node:assert/strict';
import { recordDegradation, getDegradation, resetDegradation } from '../degradation.js';

test('records counts per component and keeps only the error class', () => {
  resetDegradation();
  const logged = [];
  const err = Object.assign(new Error('connect postgresql://u:secret@host/db failed'), { code: 'ECONNREFUSED' });
  recordDegradation('retrieval', err, { log: m => logged.push(m) });
  recordDegradation('retrieval', err, { log: m => logged.push(m) });
  recordDegradation('profile', new TypeError('x'), { log: () => {} });
  const out = getDegradation();
  const r = out.find(e => e.component === 'retrieval');
  assert.equal(r.count, 2);
  assert.equal(r.lastError, 'ECONNREFUSED');
  assert.equal(out.find(e => e.component === 'profile').lastError, 'TypeError');
  assert.ok(!JSON.stringify(out).includes('secret'));
  assert.ok(!logged.join('\n').includes('secret'));
});

test('empty when nothing has degraded', () => {
  resetDegradation();
  assert.deepEqual(getDegradation(), []);
});
