// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// 0.9.0: when a share mixes files that were checked with files that were not,
// the result says how many were left out and why.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en, LOCALES, makeTranslator, type Catalog } from '../src/lib/i18n/index.ts';
import { collectShare, makeStashMeta, MAX_SHARE_FILE_BYTES, readStashMeta } from '../src/lib/share.ts';
import { skippedNote } from '../src/lib/skipped-note.ts';

const pic = (size = 10) => ({ type: 'image/png', size });
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

test('collectShare counts each reason a file was skipped', () => {
  const share = collectShare([
    ['image', pic()],
    ['image', { type: 'application/pdf', size: 10 }],
    ['image', pic(MAX_SHARE_FILE_BYTES + 1)],
    ['image', pic(0)],
    ['image', pic()],
    ['image', pic()],
    ['image', pic()],
    ['image', pic()],
  ]);
  assert.equal(share.files.length, 4);
  assert.deepEqual(share.why, { large: 1, other: 2, limit: 1 });
  assert.equal(share.skipped, 4);
});

test('the reasons survive the service worker record, and bad or old records say "reason unknown"', () => {
  const now = 1_800_000_000_000;
  const meta = makeStashMeta(collectShare([['text', 'hi'], ['image', pic()], ['image', pic(MAX_SHARE_FILE_BYTES + 5)]]), now);
  const back = readStashMeta(JSON.parse(JSON.stringify(meta)), now + 1000);
  assert.deepEqual(back?.why, { large: 1, other: 0, limit: 0 });
  assert.equal(back?.skipped, 1);
  const old = { v: 1, at: now, fields: { title: '', text: 'hi', url: '' }, files: 1, skipped: 2 };
  assert.deepEqual(readStashMeta(old, now)?.why, { large: 0, other: 0, limit: 0 });
  const lying = { ...old, why: { large: 50, other: 0, limit: 0 } };
  assert.deepEqual(readStashMeta(lying, now)?.why, { large: 0, other: 0, limit: 0 });
  const negative = { ...old, why: { large: -1, other: 3, limit: 0 } };
  assert.deepEqual(readStashMeta(negative, now)?.why, { large: 0, other: 0, limit: 0 });
});

test('the note names the count and every reason, in English', () => {
  const t = makeTranslator(en);
  assert.equal(skippedNote(t, null), '');
  assert.equal(skippedNote(t, { count: 0, why: { large: 0, other: 0, limit: 0 } }), '');
  const text = skippedNote(t, { count: 3, why: { large: 1, other: 1, limit: 1 } });
  assert.match(text, /^Shared files not checked: 3 \(/);
  assert.match(text, /over 25 MB: 1/);
  assert.match(text, /not a picture: 1/);
  assert.match(text, /beyond the first 4 pictures: 1/);
  assert.match(skippedNote(t, { count: 2, why: { large: 0, other: 0, limit: 0 } }), /over 25 MB, not a picture, or beyond the first 4 pictures/);
});

test('every language has the note, with the count and the 25 MB limit', async () => {
  for (const code of LOCALES.map((l) => l.code)) {
    const mod = (await import(`../src/lib/i18n/${code}.ts`)) as Record<string, Catalog>;
    const catalog = Object.values(mod).find((v) => typeof v === 'object' && v !== null && 'share.skippedSome' in v);
    assert.ok(catalog, code);
    const text = skippedNote(makeTranslator(catalog), { count: 7, why: { large: 2, other: 5, limit: 0 } });
    assert.match(text, /7/, code);
    assert.match(text, /25/, code);
    assert.match(text, /5/, code);
  }
});

test('the result screen shows the note for a share and only for a share', () => {
  const main = read('../src/app/main.ts');
  assert.match(main, /shownSkipped = found\.result\.source === 'share' \? shareSkipped : null;/);
  assert.match(main, /if \(skipped > 0\) shareSkipped = \{ count: skipped, why: stash\.why \};/);
  assert.match(main, /skipped: \[skippedNote\(t, shownSkipped\), shownTextUnchecked \? t\('share\.textUnchecked'\) : ''\]/);
  const view = read('../src/app/views/result.ts');
  assert.match(view, /'data-note': 'shared-skipped'/);
});
