// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// 0.10.0 (round 5 review): fixes APP-F1, F2, F4, F5, F6 and the tests F13 asked for.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { Checker } from '../src/app/checker.ts';
import { checkQr, checkText, type CheckOptions, MAX_ADVICE, withNumberAdvice } from '../src/lib/check.ts';
import { pickSharedAnswer } from '../src/lib/shared-answer.ts';
import { entryFor, parseHistory } from '../src/lib/history.ts';
import { en, makeTranslator } from '../src/lib/i18n/index.ts';
import { expectedHash, storedCopyMatches, toHex } from '../src/lib/sw-logic.ts';

const t = makeTranslator(en);
const O: CheckOptions = { locale: 'en', t, source: 'paste' };
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

test('F2: the phone advice never pushes out the most severe advice line', () => {
  const advice = ['first and most severe', 'second', 'third', 'fourth'];
  const reason = [{ id: 'app.number.premium' } as never];
  const out = withNumberAdvice(advice, reason, O);
  assert.equal(out.length, MAX_ADVICE);
  assert.equal(out[0], 'first and most severe');
  assert.equal(out[MAX_ADVICE - 1], t('advice.number'));
  // No number reason: the list is unchanged.
  assert.deepEqual(withNumberAdvice(advice, [], O), advice);
});

test('F5: a picture whose text could not be checked never shows a complete calm result', () => {
  const code = checkQr('https://example.com/', { ...O, source: 'share' });
  assert.ok(code.display === 'safe' || code.display === 'low');
  const failed = pickSharedAnswer(code, 'failed');
  assert.equal(failed.show, 'code');
  assert.equal(failed.textUnchecked, true);
  assert.equal(failed.result.incomplete, true);
  assert.equal(failed.result.display, 'unknown');
  // A worrying code stays worrying.
  const bad = { ...code, level: 'high' as const, display: 'high' as const };
  assert.equal(pickSharedAnswer(bad, 'failed').result.display, 'high');
  // Otherwise the more worrying of the two is shown.
  const scam = checkText('URGENT: your account is locked. Buy 3 Apple gift cards and send me the codes now', { ...O, source: 'share' });
  assert.ok(scam);
  assert.equal(pickSharedAnswer(code, scam).show, 'text');
  assert.equal(pickSharedAnswer(code, null).show, 'code');
  assert.equal(pickSharedAnswer(code, null).textUnchecked, false);
});

test('F5 and the journal: the new strings exist in every language', () => {
  for (const code of ['en', 'es', 'fr', 'pt', 'id', 'hi', 'ur', 'ar']) {
    const src = read(`../src/lib/i18n/${code}.ts`);
    for (const key of ['share.textUnchecked', 'journal.ask', 'journal.intro', 'journal.preview', 'journal.previewHint', 'journal.clear']) assert.ok(src.includes(`'${key}'`), `${code} lacks ${key}`);
  }
});

test('F6: number checks keep no number in the history, and old entries lose it on read', () => {
  const r = checkText('+44 7700 900123', { ...O, region: 'GB' });
  assert.ok(r);
  const e = entryFor({ ...r, kind: 'number' }, 1);
  assert.equal(e.label, '');
  const old = JSON.stringify([{ at: 1, kind: 'number', level: 'low', label: '+44 7700 900123' }, { at: 2, kind: 'link', level: 'safe', label: 'example.com' }]);
  const list = parseHistory(old);
  assert.equal(list[0]?.label, '');
  assert.equal(list[1]?.label, 'example.com');
});

class FakeWorker {
  static made = 0;
  terminated = false;
  listeners: Record<string, ((e: unknown) => void)[]> = {};
  private readonly answer: boolean;
  constructor(answer: boolean) {
    this.answer = answer;
    FakeWorker.made++;
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    (this.listeners[type] ??= []).push(fn);
  }
  postMessage(msg: { id: number }): void {
    if (this.answer) setTimeout(() => this.listeners['message']?.forEach((fn) => fn({ data: { id: msg.id, ok: true, result: null, count: 0 } })), 1);
  }
  terminate(): void {
    this.terminated = true;
  }
}

test('F4: a check that hangs stops the worker, and the next check starts a fresh one', async () => {
  FakeWorker.made = 0;
  const workers: FakeWorker[] = [];
  let hang = true;
  const checker = new Checker({
    timeoutMs: 30,
    createWorker: () => {
      const w = new FakeWorker(!hang);
      workers.push(w);
      return w as unknown as Worker;
    },
  });
  await assert.rejects(checker.checkText('hello', 'paste'), /timeout/);
  assert.equal(workers[0]?.terminated, true);
  hang = false;
  const answer = await checker.checkText('hello', 'paste');
  assert.equal(answer.result, null);
  assert.equal(FakeWorker.made, 2);
});

test('F4: every check waiting behind a hung one gets "could not check", not a 45 s wait each', async () => {
  const checker = new Checker({ timeoutMs: 30, createWorker: () => new FakeWorker(false) as unknown as Worker });
  const a = checker.checkText('one', 'paste');
  const b = checker.checkText('two', 'paste');
  await assert.rejects(a, /timeout/);
  await assert.rejects(b, /timeout/);
});

test('F1: a stored copy is served only when it still has the hash recorded at build time', async () => {
  const scope = 'https://safetycatch.github.io/safetycatch-scam-checker/';
  const body = new TextEncoder().encode('console.log("app")');
  const hash = createHash('sha256').update(body).digest('hex');
  const table = { 'app.js': hash, 'index.html': 'ab'.repeat(32), 'ocr/lang/eng.traineddata.gz': 'cd'.repeat(32) };
  assert.equal(expectedHash(`${scope}app.js`, scope, table), hash);
  assert.equal(expectedHash(`${scope}app.js?v=2`, scope, table), hash);
  assert.equal(expectedHash(scope, scope, table), 'ab'.repeat(32));
  assert.equal(expectedHash(`${scope}ocr/lang/eng.traineddata.gz`, scope, table), 'cd'.repeat(32));
  // Another app's files on the same origin, other origins and unknown files are not judged by this table.
  assert.equal(expectedHash('https://safetycatch.github.io/safetycatch-photo-privacy/app.js', scope, table), null);
  assert.equal(expectedHash('https://evil.example/safetycatch-scam-checker/app.js', scope, table), null);
  assert.equal(expectedHash(`${scope}__share__/meta.json`, scope, table), null);
  const digest = async (d: ArrayBuffer): Promise<ArrayBuffer> => crypto.subtle.digest('SHA-256', d);
  assert.equal(await storedCopyMatches(body.buffer as ArrayBuffer, hash, digest), true);
  const poisoned = new TextEncoder().encode('console.log("poisoned")');
  assert.equal(await storedCopyMatches(poisoned.buffer as ArrayBuffer, hash, digest), false);
  assert.equal(await storedCopyMatches(poisoned.buffer as ArrayBuffer, null, digest), true);
  assert.equal(toHex(new Uint8Array([0, 15, 255]).buffer), '000fff');
});

test('F1: the service worker checks stored copies, and the build records every stored file', () => {
  const sw = read('../src/app/sw.ts');
  assert.match(sw, /verifiedHit\(cache, INDEX, INDEX\)/);
  assert.match(sw, /verifiedHit\(cache, request\.url, request\)/);
  assert.match(sw, /storedCopyMatches\(await response\.clone\(\)\.arrayBuffer\(\)/);
  const build = read('../scripts/build.ts');
  assert.match(build, /__AG_HASHES__: JSON\.stringify\(fileHashes\)/);
  assert.match(build, /for \(const f of \[\.\.\.files, \.\.\.readerFiles\]\)/);
  // Keys are named after the app, so they cannot collide with the photo app or the website.
  const storage = read('../src/app/storage.ts');
  for (const m of storage.matchAll(/const \w+_KEY = '([^']+)'/g)) assert.ok(m[1]?.startsWith('safetycatch-scam-checker.'), m[1]);
});

test('F3: the Pages deploy builds against the engine commit in engine.lock.json', () => {
  const lock = JSON.parse(read('../engine.lock.json')) as { version: string; commit: string };
  assert.match(lock.commit, /^[0-9a-f]{40}$/);
  assert.match(lock.version, /^\d+\.\d+\.\d+$/);
  const wf = read('../.github/workflows/deploy-pages.yml');
  assert.match(wf, /ref: \$\{\{ steps\.engine\.outputs\.commit \}\}/);
  assert.match(wf, /engine\.lock\.json names/);
});
