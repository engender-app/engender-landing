/* The packs page validates with the Journal's own pack schema and reads its
   packs, both copied in by scripts/sync-packs.mjs. These tests hold the copy
   to what the script wrote: nothing edited by hand, nothing left over, and,
   when the Journal repository is beside this one, nothing behind it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APP_REF, copiedFiles, driftFromSource, hashOf, readRecord } from '../scripts/sync-packs.mjs';

test('every copied pack file is the one the sync script wrote', () => {
  const record = readRecord();
  assert.equal(record.ref, APP_REF, `the copy is from ${record.ref} but APP_REF is ${APP_REF}; run npm run sync:packs`);
  const files = copiedFiles();
  assert.deepEqual(files, Object.keys(record.files).sort(), 'a file was added to or removed from src/lib/packs/ by hand');
  for (const file of files) {
    assert.equal(hashOf(file), record.files[file], `src/lib/packs/${file} was edited after the sync; run npm run sync:packs`);
  }
  assert.ok(files.includes('packSchema.ts'));
  assert.ok(files.some((file) => file.endsWith('/pack.json')));
});

test('the copy matches the Journal ref it names, when that repository is here', (t) => {
  const drift = driftFromSource();
  if (drift === null) {
    t.skip('the Journal repository is not beside this one');
    return;
  }
  assert.deepEqual(drift, [], 'the Journal changed its packs or schema; run npm run sync:packs');
});
