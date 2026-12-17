// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0
//
// Phone numbers (0.3.0). Numbers used here are reserved for drama and examples where such ranges
// exist (Ofcom: 020 7946 0xxx, 0909 879 0xxx; North America: 555-01xx), or are the example
// numbers of Google's libphonenumber data. None of them should be called.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { deviceRegion } from '../src/app/checker.ts';
import { checkQr, checkText, type CheckOptions, type CheckResult } from '../src/lib/check.ts';
import { entryFor } from '../src/lib/history.ts';
import { es } from '../src/lib/i18n/es.ts';
import { makeTranslator } from '../src/lib/i18n/index.ts';
import * as phone from '../src/lib/phone.ts';
import { handleRequest, initialState, type WorkerRequest } from '../src/lib/protocol.ts';
import { buildShareText } from '../src/lib/share-result.ts';
import { EN, t } from './helpers/samples.ts';

const GB: CheckOptions = { ...EN, region: 'GB', phone };
const US: CheckOptions = { ...EN, region: 'US', phone };
const ids = (r: CheckResult | null): string[] => (r?.reasons ?? []).map((x) => x.id);

describe('the phone module', () => {
  test('reads one number, with or without the country code', () => {
    const intl = phone.singleNumber('+44 909 879 0000');
    assert.equal(intl?.e164, '+449098790000');
    assert.equal(intl?.kind, 'premium');
    assert.equal(intl?.region, 'GB');
    assert.equal(phone.singleNumber('0909 879 0000', 'GB')?.e164, '+449098790000');
    assert.equal(phone.singleNumber('tel:+18765550123')?.region, 'JM');
    // Without "+" and without a known country, the country stays unknown.
    const bare = phone.singleNumber('0909 879 0000');
    assert.equal(bare?.e164, '');
    assert.equal(bare?.kind, 'unknown');
  });

  test('dates, amounts, links and words are not phone numbers', () => {
    for (const s of ['12/12/2026', '2026-12-10', '10.12.2026', '£12.50', 'https://example.com/', 'Order 12345678', 'hello']) {
      assert.equal(phone.singleNumber(s, 'GB'), null, s);
    }
    assert.deepEqual(phone.findNumbers('Pay £12.50 by 12/12. Code 482913, order 2026-12-10.', 'GB'), []);
  });

  test('finds numbers in a message, including satellite numbers the data does not list as valid', () => {
    const found = phone.findNumbers('Win! Call 0909 879 0000 or +882 1234 5678, or text 00870 773 111 632.', 'GB');
    assert.deepEqual(
      found.map((f) => [f.e164, f.kind, f.network]),
      [
        ['+449098790000', 'premium', false],
        ['+88212345678', 'unknown', true],
        ['+870773111632', 'mobile', true],
      ],
    );
  });

  test('"abroad" compares with the device country; the US and Canada are not abroad from each other', () => {
    const jamaica = phone.singleNumber('+1 876 555 0123');
    const canada = phone.singleNumber('+1 416 555 0123');
    assert.ok(jamaica && canada);
    assert.equal(phone.isAbroad(jamaica, 'US'), true);
    assert.equal(phone.isAbroad(jamaica, 'JM'), false);
    assert.equal(phone.isAbroad(canada, 'US'), false);
    assert.equal(phone.isAbroad(canada, 'GB'), true);
    assert.equal(phone.isAbroad(jamaica, undefined), false);
  });
});

describe('checking one phone number', () => {
  test('a premium-rate number: low, says why, and gives the phone advice', () => {
    const r = checkText('0909 879 0000', GB);
    assert.equal(r?.kind, 'number');
    assert.equal(r?.display, 'low');
    assert.deepEqual(ids(r), ['app.number.premium']);
    assert.deepEqual(r?.advice, [t('advice.number')]);
    assert.deepEqual(r?.notes.map((n) => n.id), ['number-limits']);
    assert.deepEqual(r?.numbers[0]?.facts.map((f) => f.value), ['+44 909 879 0000', 'United Kingdom (+44)', t('number.kind.premium')]);
  });

  test('a satellite or international-network number: medium', () => {
    const r = checkText('+870 773 111 632', GB);
    assert.equal(r?.display, 'medium');
    assert.deepEqual(ids(r), ['app.number.network']);
    assert.equal(r?.numbers[0]?.facts[1]?.value, t('fact.countryNone'));
  });

  test('a number abroad is a reason only when the device country is known and differs', () => {
    assert.deepEqual(ids(checkText('+1 876 555 0123', US)), ['app.number.abroad']);
    assert.match(checkText('+1 876 555 0123', US)?.reasons[0]?.detail ?? '', /Jamaica/);
    assert.deepEqual(ids(checkText('+1 876 555 0123', { ...US, region: 'JM' })), []);
    assert.deepEqual(ids(checkText('+1 416 555 0123', US)), []);
    assert.deepEqual(ids(checkText('+1 876 555 0123', { ...EN, phone })), []);
  });

  test('an ordinary number: no warning signs, but the limits are said', () => {
    const r = checkText('+44 20 7946 0123', GB);
    assert.equal(r?.display, 'safe');
    assert.deepEqual(r?.reasons, []);
    assert.deepEqual(r?.advice, []);
    assert.equal(r?.notes[0]?.text, t('note.numberLimits'));
    assert.equal(r?.numbers[0]?.facts[2]?.value, t('number.kind.fixed'));
  });

  test('a number whose country is not known says how to find out', () => {
    const r = checkText('0909 879 0000', { ...EN, phone });
    assert.equal(r?.kind, 'number');
    assert.equal(r?.numbers[0]?.facts[1]?.value, t('fact.countryUnknown'));
  });

  test('in another language, with the country name in that language', () => {
    const r = checkText('+1 876 555 0123', { locale: 'es', t: makeTranslator(es), source: 'paste', region: 'ES', phone });
    assert.equal(r?.reasons[0]?.title, es['reason.number.abroad.title']);
    assert.match(r?.reasons[0]?.detail ?? '', /Jamaica/);
    assert.equal(r?.numbers[0]?.facts[0]?.label, es['fact.number']);
  });

  test('without the phone module the app works as before', () => {
    const r = checkText('0909 879 0000', EN);
    assert.equal(r?.kind, 'message');
    assert.deepEqual(r?.numbers, []);
  });
});

describe('phone numbers in messages and QR codes', () => {
  test('a premium-rate number in a message adds its reason; "abroad" is only a fact there', () => {
    const r = checkText('Your parcel is waiting. Call 0909 879 0000 to arrange delivery. Or ring +1 876 555 0123.', GB);
    assert.equal(r?.kind, 'message');
    assert.ok(ids(r).includes('app.number.premium'));
    assert.ok(!ids(r).includes('app.number.abroad'));
    assert.ok(r?.advice.includes(t('advice.number')));
    assert.deepEqual(r?.numbers.map((n) => n.shown), ['+44 909 879 0000', '+1 876 555 0123']);
  });

  test('an ordinary number in an honest message adds nothing to the verdict', () => {
    const without = checkText('Hi, it is the dentist. Your appointment is on Friday at 10. Call 020 7946 0123 to change it.', EN);
    const withPhone = checkText('Hi, it is the dentist. Your appointment is on Friday at 10. Call 020 7946 0123 to change it.', GB);
    assert.equal(withPhone?.display, without?.display);
    assert.deepEqual(ids(withPhone), ids(without));
    assert.equal(withPhone?.numbers.length, 1);
  });

  test('a QR code that calls or texts a number says what kind of number it is', () => {
    const call = checkQr('tel:+870773111632', { ...GB, source: 'camera' });
    assert.ok(ids(call).includes('app.number.network'));
    assert.equal(call.numbers.length, 1);
    const text = checkQr('SMSTO:09098790000:WIN', { ...GB, source: 'camera' });
    assert.ok(ids(text).includes('app.number.premium'));
  });

  test('a pasted tel: link is checked like the number', () => {
    const r = checkText('tel:+18765550123', US);
    assert.equal(r?.kind, 'link');
    assert.ok(ids(r).includes('app.number.abroad'));
  });

  test('the shared text names the number; history does not keep the number (APP-F6)', () => {
    const r = checkText('+44 909 879 0000', GB);
    assert.ok(r);
    assert.match(buildShareText(r, t), /Phone numbers: \+44 909 879 0000/);
    const entry = entryFor(r, 0);
    assert.equal(entry.kind, 'number');
    assert.equal(entry.label, '');
    assert.doesNotMatch(JSON.stringify(entry), /909/);
  });
});

describe('the worker loads the phone module only when needed', () => {
  const request = (r: Record<string, unknown>): WorkerRequest => ({ id: 1, ...r }) as WorkerRequest;

  test('uses the device country sent with the language', async () => {
    const state = initialState();
    await handleRequest(request({ type: 'locale', locale: 'en', catalog: {}, region: 'GB' }), state);
    assert.equal(state.region, 'GB');
    const res = await handleRequest(request({ type: 'text', input: '0909 879 0000', source: 'paste' }), state);
    assert.ok(res.ok);
    assert.equal(res.ok && res.result?.kind, 'number');
    await handleRequest(request({ type: 'locale', locale: 'en', catalog: {}, region: 'not a country' }), state);
    assert.equal(state.region, undefined);
  });

  test('device country from the language settings', () => {
    assert.equal(deviceRegion(['en-GB', 'en']), 'GB');
    assert.equal(deviceRegion(['en', 'pt-BR']), 'BR');
    assert.equal(deviceRegion(['en', 'fr']), undefined);
    assert.equal(deviceRegion(['es-419']), undefined);
    assert.equal(deviceRegion(['not a tag!!']), undefined);
  });
});

describe('numbers written in native digits (0.5.1)', () => {
  const request = (r: Record<string, unknown>): WorkerRequest => ({ id: 1, ...r }) as WorkerRequest;
  // +44 909 879 0000 (an Ofcom drama number) in Arabic-Indic, Urdu and Devanagari digits
  const AR = '+\u0664\u0664 \u0669\u0660\u0669 \u0668\u0667\u0669 \u0660\u0660\u0660\u0660';
  const UR = '+\u06f4\u06f4 \u06f9\u06f0\u06f9 \u06f8\u06f7\u06f9 \u06f0\u06f0\u06f0\u06f0';
  const HI = '+\u096a\u096a \u096f\u0966\u096f \u096e\u096d\u096f \u0966\u0966\u0966\u0966';

  test('fold one character for one', () => {
    assert.equal(phone.foldDigits(AR), '+44 909 879 0000');
    assert.equal(phone.foldDigits(UR).length, UR.length);
    assert.equal(phone.foldDigits('abc 123'), 'abc 123');
  });

  test('a single number and a number inside a message are read', () => {
    for (const n of [AR, UR, HI]) {
      assert.equal(phone.singleNumber(n)?.e164, '+449098790000');
      const found = phone.findNumbers(`\u0627\u062a\u0635\u0644 \u0639\u0644\u0649 ${n} \u0627\u0644\u0622\u0646`);
      assert.equal(found[0]?.e164, '+449098790000');
      assert.equal(found[0]?.raw, n, 'shown as written');
    }
  });

  test('the worker loads the number data for them', async () => {
    const state = initialState();
    await handleRequest(request({ type: 'locale', locale: 'en', catalog: {}, region: 'GB' }), state);
    const res = await handleRequest(request({ type: 'text', input: AR, source: 'paste' }), state);
    assert.ok(res.ok);
    assert.equal(res.ok && res.result?.kind, 'number');
  });
});
