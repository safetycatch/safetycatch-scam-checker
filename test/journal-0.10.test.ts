// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// 0.10.0 (round 5, innov-03): the "Was this result wrong?" journal.
// Acceptance criteria: after redaction there are no digit runs of 4 or more,
// no link paths and no secret-scanner hits, on hand-made hard cases and on the
// engine's message samples; the module can reach no network API; storage is
// bounded and untrusted.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { scanSecrets } from 'safetycatch-engine';
import {
  addJournalEntry,
  JOURNAL_BYTES,
  JOURNAL_MAX,
  JOURNAL_TEXT_MAX,
  type JournalEntry,
  journalExport,
  parseJournal,
  redactForReport,
  serializeJournal,
} from '../src/lib/journal.ts';
import { handleRequest, initialState } from '../src/lib/protocol.ts';

const redact = (text: string): string => redactForReport(text, (t) => scanSecrets(t));

/** Digits (any script) with separators between them, as the redaction counts them. */
function longestDigitRun(text: string): number {
  let best = 0;
  for (const m of text.matchAll(/\p{Nd}(?:[\s().\/-]{0,3}\p{Nd})*/gu)) best = Math.max(best, [...m[0]].filter((c) => /\p{Nd}/u.test(c)).length);
  return best;
}
const hasUrlPath = (text: string): boolean => /[a-z][a-z0-9+.-]*:\/\/[^\s/]+[/?#]\S/i.test(text) || /\b(?:[a-z0-9-]+\.)+[a-z]{2,24}[/?#]\S/i.test(text);
const secretHits = (text: string): number => scanSecrets(text).findings.length;

function assertClean(original: string): void {
  const out = redact(original);
  assert.ok(longestDigitRun(out) < 4, `digit run left in: ${out} <= ${original}`);
  assert.equal(hasUrlPath(out), false, `link path left in: ${out} <= ${original}`);
  assert.equal(secretHits(out), 0, `secret left in: ${out} <= ${original}`);
  assert.ok(out.length <= JOURNAL_TEXT_MAX);
}

// Hard cases written for this test. Hosts are reserved (.example/.test), numbers are invented.
const HARD = [
  'Your code is 482913. Do not share it.',
  'Call +44 20 7946 0958 now or your account closes',
  'Pay at https://pay.example/inv/77?ref=abc#x today',
  'go to secure-login.example/verify?id=1 to unlock',
  'Card 4111 1111 1111 1111 exp 12/29 cvv 123',
  'Dear Amira, your parcel is held. Email support@courier.example',
  'Hi Tom! send to user:pass@bank.example/login',
  'رمز التحقق ٤٨٢٩١٣ لا تشاركه',
  'आपका ओटीपी ४८२९१३ है',
  'AWS key AKIAIOSFODNN7EXAMPLE and token ghp_0123456789abcdefABCDEF0123456789abcd',
  'IBAN GB33 BUKB 2020 1555 5555 55',
  'Bonjour Claire, votre colis 12-34-56-78 attend sur colis.example/suivi/9',
];

test('redaction removes long numbers, link paths, secrets, e-mails and greeted names', () => {
  for (const text of HARD) assertClean(text);
  const out = redact('Dear Amira, write to support@courier.example or open https://pay.example/inv/77');
  assert.match(out, /Dear \[name\]/);
  assert.match(out, /\[e-mail\]|\[REDACTED:email\]/);
  assert.match(out, /https:\/\/pay\.example(?![/\w])/);
  // Short numbers and plain words stay, so the note is still readable.
  assert.equal(redact('Meet at 3 pm, gate 12'), 'Meet at 3 pm, gate 12');
});

test('redaction holds on the engine message samples (hand-written honest set, and the dev split when the data is here)', async () => {
  const engine = new URL('../../safetycatch-engine/', import.meta.url);
  const honest = JSON.parse(readFileSync(new URL('bench/honest-service-sms.json', engine), 'utf8')) as { messages: { text: string }[] };
  let n = 0;
  for (const m of honest.messages) {
    assertClean(m.text);
    n++;
  }
  // The engine's downloaded benchmark data exists only on a maintainer's computer, not in CI.
  if (existsSync(new URL('bench/.data/', engine))) {
    const { loadSamples } = (await import(new URL('bench/load.ts', engine).href)) as { loadSamples: (names: string[]) => Map<string, { text: string; split: string }[]> };
    for (const name of ['uci-sms', 'mishra-soni', 'moz-smishing', 'imc25-smishing']) {
      let samples: { text: string; split: string }[] = [];
      try {
        samples = loadSamples([name]).get(name) ?? [];
      } catch {
        continue; // that dataset was not downloaded
      }
      for (const s of samples.filter((x) => x.split === 'dev').slice(0, 1500)) {
        assertClean(s.text);
        n++;
      }
    }
  }
  assert.ok(n >= 100, `only ${n} samples checked`);
});

test('the journal module and its worker step reach no network API', () => {
  const src = readFileSync(new URL('../src/lib/journal.ts', import.meta.url), 'utf8');
  for (const word of ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource', 'import(', 'navigator', 'localStorage', 'indexedDB']) {
    assert.equal(src.replace(/^\s*\/\/.*$/gm, '').includes(word), false, `journal.ts mentions ${word}`);
  }
});

test('a redaction failure keeps nothing readable', () => {
  const out = redactForReport('Your code is 482913', () => {
    throw new Error('scanner broke');
  });
  assert.equal(out, '[REDACTED:unscanned]');
});

test('the worker answers a redact request with redacted text only', async () => {
  const res = await handleRequest({ id: 7, type: 'redact', input: 'code 482913 at https://x.example/a/b' }, initialState());
  assert.equal(res.ok, true);
  assert.ok(res.ok && typeof res.text === 'string');
  if (res.ok) {
    assert.equal(res.result, null);
    assert.doesNotMatch(res.text ?? '', /482913|\/a\/b/);
  }
});

const entry = (i: number, text = 'x'): JournalEntry => ({ at: 1_700_000_000_000 + i, kind: 'message', shown: 'safe', says: 'scam', text, app: '0.10.0' });

test('the journal keeps at most 50 notes and 50 KB, newest first', () => {
  let list: JournalEntry[] = [];
  for (let i = 0; i < 80; i++) list = addJournalEntry(list, entry(i));
  assert.equal(list.length, JOURNAL_MAX);
  assert.equal(list[0]?.at, 1_700_000_000_000 + 79);
  let big: JournalEntry[] = [];
  for (let i = 0; i < 50; i++) big = addJournalEntry(big, entry(i, 'y'.repeat(JOURNAL_TEXT_MAX)));
  assert.ok(serializeJournal(big).length <= JOURNAL_BYTES);
  assert.ok(big.length < JOURNAL_MAX);
});

test('stored notes are untrusted: malformed entries are dropped and texts are cut', () => {
  const stored = JSON.stringify([entry(1), { at: 'x' }, { ...entry(2), says: 'maybe' }, { ...entry(3), text: 'z'.repeat(9000) }, 5, null]);
  const list = parseJournal(stored);
  assert.equal(list.length, 2);
  assert.equal(list[1]?.text.length, JOURNAL_TEXT_MAX);
  assert.deepEqual(parseJournal('not json'), []);
  assert.deepEqual(parseJournal(null), []);
});

test('the export holds only what the notes hold, with the date but not the time', () => {
  const text = journalExport([entry(1, 'Dear [name], code [number]')]);
  assert.match(text, /person says: scam/);
  assert.match(text, /date: 2023-11-14/);
  assert.doesNotMatch(text, /T\d\d:\d\d/);
  assert.match(text, /Dear \[name\], code \[number\]/);
});

// 0.10.2 (round-5 review): leaks the independent review found in 0.10.0.
// Names and places are invented; hosts are reserved.
test('0.10.2: review leaks are masked (names, titles, uncased greetings, UPI handles, separators, addresses, userinfo)', () => {
  const cases: [string, RegExp][] = [
    ['Dear John Smith, your parcel', /^Dear \[name\], your parcel$/],
    ['Hello Ravi Kumar, pay now', /^Hello \[name\], pay now$/],
    ['Hola María José, tu cuenta', /^Hola \[name\], tu cuenta$/],
    ['Dear Mr. Smith, we wrote', /^Dear \[name\], we wrote$/],
    ['Dear Mr Smith, we wrote', /^Dear \[name\], we wrote$/],
    ['Good morning Sunita Devi, your loan', /^Good morning \[name\], your loan$/],
    ['This is Priya from the bank', /^This is \[name\] from the bank$/],
    ['From: Ravi Kumar <x>', /^From: \[name\] <x>$/],
    ['प्रिय राहुल, आपका खाता', /^प्रिय \[name\], आपका खाता$/],
    ['عزيزي أحمد، حسابك', /^عزيزي \[name\]، حسابك$/],
    ['pay to ravi.k@okaxis now', /^pay to \[handle\] now$/],
    ['ref 123,456,789 ok', /^ref \[number\] ok$/],
    ['call 555–123–4567', /^call \[number\]$/],
    ['call 555—123—4567', /^call \[number\]$/],
    ['id 98a76b54c32 and 1_2_3_4', /^id \[number\] and \[number\]$/],
    ['221B Baker Street, London NW1 6XE', /^\[address\], London \[postcode\]$/],
    ['https://user:pw@bank.example/login?x=1', /^https:\/\/bank\.example$/],
  ];
  for (const [input, want] of cases) assert.match(redact(input), want, input);
});

test('0.10.2: no name part, handle or 4+ digits survives any separator', () => {
  for (const input of ['Dear Mr. John Smith', 'Hello Ravi Kumar', 'pay ravi.k@okaxis', '9,8,7,6', '1_2_3_4', '12–34', '98a76b54c32']) {
    const out = redact(input);
    assert.doesNotMatch(out, /John|Smith|Ravi|Kumar|okaxis/, out);
    assert.ok([...out.matchAll(/\p{Nd}/gu)].length < 4, out);
  }
});

test('0.10.2: words that are not names stay readable (best effort, documented limits)', () => {
  assert.equal(redact('Your parcel is held, pay the fee'), 'Your parcel is held, pay the fee');
  assert.equal(redact('Hi, your code is ready'), 'Hi, your code is ready');
  // Known limit: lower-case names are not found; the preview tells the person to check.
  assert.equal(redact('Hi john, call me'), 'Hi john, call me');
});
