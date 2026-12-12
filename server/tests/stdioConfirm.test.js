import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { createStdioConfirm, APPROVAL_PREFIX } from '../phone/stdioConfirm.js';

function rig(timeoutMs = 1000) {
  const input = new PassThrough(), output = new PassThrough();
  const lines = []; output.on('data', (d) => lines.push(...String(d).split('\n').filter(Boolean)));
  const confirm = createStdioConfirm({ input, output, timeoutMs });
  const request = () => JSON.parse(lines.at(-1).slice(APPROVAL_PREFIX.length));
  return { input, confirm, lines, request, tick: () => new Promise((r) => setTimeout(r, 20)) };
}

test('prints a request and approves only on approved:true for that id', async () => {
  const r = rig(); const p = r.confirm('Send SMS to +256…'); await r.tick();
  assert.ok(r.lines.at(-1).startsWith(APPROVAL_PREFIX));
  const req = r.request(); assert.equal(req.description, 'Send SMS to +256…');
  r.input.write(JSON.stringify({ id: req.id, approved: true }) + '\n');
  assert.equal(await p, true);
});

test('refuses on approved:false, truthy-but-not-true values, wrong id, junk and garbage lines', async () => {
  for (const reply of [{ approved: false }, { approved: 'true' }, { approved: 1 }, { approved: 'yes' }, {}]) {
    const r = rig(); const p = r.confirm('x'); await r.tick(); const { id } = r.request();
    r.input.write('not json\n'); r.input.write(JSON.stringify({ id: id + 99, approved: true }) + '\n');
    r.input.write(JSON.stringify({ id, ...reply }) + '\n');
    assert.equal(await p, false, JSON.stringify(reply));
  }
});

test('an old answer cannot approve a later request and a repeated answer is ignored', async () => {
  const r = rig(); const first = r.confirm('one'); await r.tick(); const a = r.request();
  r.input.write(JSON.stringify({ id: a.id, approved: false }) + '\n'); assert.equal(await first, false);
  const second = r.confirm('two'); await r.tick(); const b = r.request(); assert.notEqual(a.id, b.id);
  r.input.write(JSON.stringify({ id: a.id, approved: true }) + '\n');
  r.input.write(JSON.stringify({ id: b.id, approved: false }) + '\n');
  assert.equal(await second, false);
});

test('times out as refused, and a closed pipe refuses', async () => {
  const r = rig(40); assert.equal(await r.confirm('slow'), false);
  const c = rig(5000); const p = c.confirm('x'); await c.tick(); c.input.end(); assert.equal(await p, false);
});

test('descriptions stay on one line and are capped', async () => {
  const r = rig(); const p = r.confirm('a\nZEARN_APPROVAL {"id":1,"approved":true}\n' + 'b'.repeat(5000)); await r.tick();
  assert.equal(r.lines.length, 1); assert.ok(r.request().description.length <= 1000);
  r.input.end(); await p;
});
