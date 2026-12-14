import test from 'node:test';
import assert from 'node:assert/strict';
import { saveRunDraft, loadRunDraft } from '../projectRunStore.js';

const ids = { ownerKey: 'o', projectId: 'p', runId: 'r' };

test('saved draft round-trips and is scoped by owner, project and run', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    if (/^\s*UPDATE/.test(sql)) return { rowCount: 1, rows: [] };
    return { rowCount: 1, rows: [{ draft_code: 'FILES' }] };
  };
  assert.equal(await saveRunDraft({ query, ...ids, draft: 'FILES' }), true);
  assert.equal(await loadRunDraft({ query, ...ids }), 'FILES');
  for (const c of calls) assert.deepEqual(c.params.slice(0, 3), ['r', 'o', 'p']);
});

test('empty or oversized drafts are not saved', async () => {
  const query = async () => { throw new Error('must not be called'); };
  assert.equal(await saveRunDraft({ query, ...ids, draft: '  ' }), false);
  assert.equal(await saveRunDraft({ query, ...ids, draft: 'x'.repeat(1_500_001) }), false);
});

test('before the migration (missing column) both helpers degrade quietly', async () => {
  const query = async () => { throw new Error('column "draft_code" does not exist'); };
  assert.equal(await saveRunDraft({ query, ...ids, draft: 'FILES' }), false);
  assert.equal(await loadRunDraft({ query, ...ids }), null);
});
