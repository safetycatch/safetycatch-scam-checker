// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0
//
// 0.8.0 (fourth review): phone numbers kept left to right in Arabic and Urdu, install step bypasses the HTTP cache,
// a card for the person who sees someone else being scammed, a message when a shared file was skipped, and the
// one 40 px control raised to 44 px.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { splitLtrRuns } from '../src/lib/bidi.ts';
import { ar } from '../src/lib/i18n/ar.ts';
import { es } from '../src/lib/i18n/es.ts';
import { fr } from '../src/lib/i18n/fr.ts';
import { hi } from '../src/lib/i18n/hi.ts';
import { id } from '../src/lib/i18n/id.ts';
import { en } from '../src/lib/i18n/index.ts';
import { pt } from '../src/lib/i18n/pt.ts';
import { ur } from '../src/lib/i18n/ur.ts';
import { freshRequests } from '../src/lib/sw-logic.ts';

const CATALOGS = { en, es, fr, pt, ar, hi, ur, id };
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

test('phone numbers and web addresses become their own left-to-right runs', () => {
  const runs = splitLtrRuns(ar['report.gb.police']);
  const ltr = runs.filter((r) => r.ltr).map((r) => r.text);
  assert.ok(ltr.includes('0300 123 2040'), JSON.stringify(ltr));
  assert.ok(ltr.includes('reportfraud.police.uk'), JSON.stringify(ltr));
  assert.equal(runs.map((r) => r.text).join(''), ar['report.gb.police']);
  assert.deepEqual(
    splitLtrRuns('Call 1-888-495-8501 now').filter((r) => r.ltr).map((r) => r.text),
    ['1-888-495-8501'],
  );
  assert.deepEqual(
    splitLtrRuns('Report to Netsafe on 0508 638 723, and to the Police on 105.').filter((r) => r.ltr).map((r) => r.text),
    ['0508 638 723', '105'],
  );
});

test('short numbers and ordinary words stay plain', () => {
  assert.ok(splitLtrRuns('Step 1 of 3, wait 7 days').every((r) => !r.ltr));
  assert.ok(splitLtrRuns('Don’t worry, call your bank').every((r) => !r.ltr));
});

test('every number in an Arabic or Urdu report line is caught by the splitter', () => {
  for (const catalog of [ar, ur]) {
    for (const [key, value] of Object.entries(catalog)) {
      if (!key.startsWith('report.') && !key.startsWith('help.')) continue;
      const plain = splitLtrRuns(value).filter((r) => !r.ltr).map((r) => r.text).join(' ');
      assert.doesNotMatch(plain, /\d{3,}|\d+ \d+/u, `${key}: ${plain}`);
    }
  }
});

test('the help page and report lines are rendered through ltrText', () => {
  const view = read('../src/app/views/help.ts');
  assert.match(view, /ltrText\(t\(line\.key\)\)/);
  assert.match(view, /ltrText\(t\(k\)\)/);
  assert.match(read('../src/app/dom.ts'), /h\('bdi', \{ class: 'ltr', attrs: \{ dir: 'ltr' \}/);
});

test('the install step asks the server, not the HTTP cache', () => {
  const requests = freshRequests(['https://example.test/app.js', 'https://example.test/index.html']);
  assert.equal(requests.length, 2);
  for (const request of requests) assert.equal(request.cache, 'reload');
  const sw = read('../src/app/sw.ts');
  assert.match(sw, /cache\.addAll\(freshRequests\(__AG_FILES__\)\)/);
  assert.match(sw, /fetch\(url, \{ cache: 'reload' \}\)/);
});

test('every language has the "someone you know" card, with five steps and no blaming words', () => {
  const blame = /fell for|gullible|duped|stupid|foolish|naive|tonto|estúpid|crédul|idiot|stupide|naïf|bête|bobo|ingênu|bodoh|tolol|बेवकूफ़|मूर्ख|احمق|غبي|بیوقوف/iu;
  for (const [lang, catalog] of Object.entries(CATALOGS)) {
    const keys = ['help.othersTitle', 'help.others1', 'help.others2', 'help.others3', 'help.others4', 'help.others5'] as const;
    for (const key of keys) {
      const value = catalog[key];
      assert.ok(value && value.length > 10, `${lang} ${key}`);
      assert.doesNotMatch(value, blame, `${lang} ${key}`);
    }
    assert.match(catalog['help.others5'], new RegExp(catalog['help.reportTitle']), `${lang}: step 5 names the Report card`);
  }
  const view = read('../src/app/views/help.ts');
  assert.ok(view.indexOf("id: 'help-others'") > view.indexOf("id: 'help-app'"), 'after the urgent cards');
  assert.match(view, /consumerprotection\.govt\.nz\/general-help\/scamwatch\/scammed-take-action\/help-others/);
});

test('a skipped shared file gets its own message in every language', () => {
  for (const [lang, catalog] of Object.entries(CATALOGS)) assert.match(catalog['check.sharedSkipped'], /25/, lang);
  const main = read('../src/app/main.ts');
  assert.match(main, /skipped > 0 \? 'check\.sharedSkipped' : 'check\.sharedEmpty'/);
  assert.match(main, /skipped: meta\.skipped/);
});

test('the small button is at least 44 px tall', () => {
  const css = read('../src/app/styles.css');
  const block = /\.button\.small \{([^}]*)\}/u.exec(css)?.[1] ?? '';
  const height = Number(/min-height:\s*(\d+)px/u.exec(block)?.[1] ?? 0);
  assert.ok(height >= 44, `min-height ${height}`);
});

test('README privacy names every stored setting', () => {
  const readme = read('../README.md');
  assert.match(readme, /three settings: the language, whether the history is on, and the country/);
});
