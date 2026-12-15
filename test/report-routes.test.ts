// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ar } from '../src/lib/i18n/ar.ts';
import { en } from '../src/lib/i18n/en.ts';
import { es } from '../src/lib/i18n/es.ts';
import { fr } from '../src/lib/i18n/fr.ts';
import { hi } from '../src/lib/i18n/hi.ts';
import { id } from '../src/lib/i18n/id.ts';
import { pt } from '../src/lib/i18n/pt.ts';
import { ur } from '../src/lib/i18n/ur.ts';
import { allLines, countryName, matchCountry, pickCountry, ROUTE_COUNTRIES, routesFor, shownCountries } from '../src/lib/report-routes.ts';
import { blockedLines, MAX_AGE_DAYS, OFFICIAL_HOSTS, orphanSources, sourcedLines } from '../src/lib/report-sources.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGS = { en, es, fr, pt, ar, hi, ur, id };

describe('report routes table', () => {
  test('every shown line has a verified https source on an official host, and no record is left over', () => {
    for (const { country, key, source } of sourcedLines()) {
      assert.ok(source, `${country} ${key}: no source`);
      const url = new URL(source.source);
      assert.equal(url.protocol, 'https:', `${country} ${key}`);
      assert.ok(OFFICIAL_HOSTS.includes(url.hostname), `${country} ${key}: ${url.hostname} is not on the official list`);
      assert.equal(source.status, 'verified', `${country} ${key}`);
    }
    assert.deepEqual(orphanSources(), []);
  });

  test(`no line was read more than ${MAX_AGE_DAYS} days ago (read it again on its official page)`, () => {
    assert.deepEqual(blockedLines(new Date()), []);
  });

  test('the age check fires a year and a day after a line was read', () => {
    assert.ok(blockedLines(new Date('2027-12-17T00:00:00Z')).length > 0);
    assert.deepEqual(blockedLines(new Date('2026-12-16T12:00:00Z')), []);
  });

  test('the app bundle names no web address: sources stay out of the runtime table', () => {
    const runtime = readFileSync(path.join(ROOT, 'src', 'lib', 'report-routes.ts'), 'utf8');
    assert.ok(!/https?:\/\//.test(runtime));
    for (const view of ['help.ts', 'more.ts']) assert.ok(!readFileSync(path.join(ROOT, 'src', 'app', 'views', view), 'utf8').includes('report-sources'), view);
  });

  test('every country shows at least one line: a first step first, text forwarding last', () => {
    assert.deepEqual(shownCountries(), [...ROUTE_COUNTRIES]);
    for (const c of ROUTE_COUNTRIES) {
      const kinds = routesFor(c).map((l) => l.kind);
      assert.ok(kinds.length > 0, c);
      assert.ok(kinds.every((k, i) => k !== 'first-step' || i === 0), `${c}: first step not first`);
      assert.ok(kinds.every((k, i) => k !== 'text-forward' || i === kinds.length - 1), `${c}: text forwarding not last`);
    }
    assert.equal(routesFor('CA')[0]?.kind, 'first-step');
  });

  test('UK lines name Report Fraud and never the replaced Action Fraud, in every language', () => {
    for (const [code, catalog] of Object.entries(CATALOGS)) {
      const text = routesFor('GB').map((l) => catalog[l.key]).join(' ');
      assert.ok(text.includes('reportfraud.police.uk') && text.includes('0300 123 2040') && text.includes('159') && text.includes('7726'), code);
      assert.ok(!/Action Fraud/i.test(text), code);
    }
  });

  test('US, Canada and New Zealand gain 7726; India keeps 1930', () => {
    for (const c of ['US', 'CA', 'NZ'] as const) assert.ok(routesFor(c).some((l) => l.key === 'report.text7726'), c);
    assert.ok(routesFor('IN').some((l) => en[l.key].includes('1930')));
  });

  test('lines that were not read on a live official page are not in the app', () => {
    const shown = Object.values(CATALOGS).flatMap((c) => Object.entries(c).filter(([k]) => k.startsWith('report.')).map(([, v]) => v)).join('\n');
    for (const banned of ['1799', '1991', '9000', '134', 'Safeonweb', 'Zelle', 'Action Fraud', 'Chakshu']) assert.ok(!shown.includes(banned), banned);
    for (const banned of [/guaranteed/i, /will be refunded/i]) assert.ok(!banned.test(shown));
  });

  test('numbers and addresses are the same in every language', () => {
    const tokens = (s: string): string[] => (s.match(/[0-9][0-9 -]{2,}[0-9]|[a-z0-9.-]+\.(?:gov|uk|ca|au|in|nz)\b/gi) ?? []).map((x) => x.toLowerCase()).sort();
    for (const { line } of allLines()) {
      // French Canada has its own address for the same portal.
      for (const [code, catalog] of Object.entries(CATALOGS)) if (!(code === 'fr' && line.key === 'report.ca.cafc')) assert.deepEqual(tokens(catalog[line.key]), tokens(en[line.key]), `${code} ${line.key}`);
    }
    assert.ok(fr['report.ca.cafc'].includes('signalercyberetfraude.canada.ca') && fr['report.ca.cafc'].includes('1-888-495-8501'));
  });
});

describe('choosing the country', () => {
  test('codes and language regions', () => {
    assert.equal(matchCountry('GB'), 'GB');
    assert.equal(matchCountry('uk'), 'GB');
    assert.equal(matchCountry('en-GB'), 'GB');
    assert.equal(matchCountry('hi_IN'), 'IN');
    assert.equal(matchCountry('zh-Hant-NZ'), 'NZ');
    assert.equal(matchCountry('en'), undefined);
    assert.equal(matchCountry('ur-PK'), undefined);
    assert.equal(matchCountry(42), undefined);
    assert.equal(matchCountry('x'.repeat(100)), undefined);
  });

  test('the saved choice wins; "other" means none; otherwise the first language with a region', () => {
    assert.equal(pickCountry(['en-US'], 'IN'), 'IN');
    assert.equal(pickCountry(['en-GB'], 'other'), null);
    assert.equal(pickCountry(['hi-IN', 'en-US'], null), 'IN');
    assert.equal(pickCountry(['en', 'en-AU'], null), 'AU');
    // A first region without lines gives the generic advice, not another country's numbers.
    assert.equal(pickCountry(['en-IE', 'en-GB'], null), null);
    assert.equal(pickCountry(['en'], null), null);
    assert.equal(pickCountry([], 'PK'), null);
  });

  test('country names come from the browser in the interface language', () => {
    assert.equal(countryName('GB', 'en'), 'United Kingdom');
    assert.notEqual(countryName('IN', 'hi'), 'India');
    assert.equal(countryName('NZ', 'zz-invalid-'), 'NZ');
  });
});

describe('check screen', () => {
  test('the urgent guide stays in sight and the other guides fold under one question', () => {
    const view = readFileSync(path.join(ROOT, 'src', 'app', 'views', 'check.ts'), 'utf8');
    const help = view.indexOf("{ id: 'check-help' }");
    const more = view.indexOf("id: 'check-more'");
    assert.ok(help > 0 && more > help, 'check-help comes before the disclosure');
    for (const id of ['check-scan', 'check-code', 'check-call']) assert.ok(view.indexOf(`id: '${id}'`) > more, id);
  });
});
