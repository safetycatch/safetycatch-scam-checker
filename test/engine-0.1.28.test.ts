// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0
//
// What engine 0.1.28 changes in the app (0.5.2): the family-emergency scam, messages typed without accents,
// and collect-your-parcel notices. The texts are assembled from fragments and name no real person or company.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkText, type CheckOptions, type CheckResult } from '../src/lib/check.ts';
import { es } from '../src/lib/i18n/es.ts';
import { makeTranslator } from '../src/lib/i18n/index.ts';
import { EN } from './helpers/samples.ts';

const join = (...parts: string[]): string => parts.join('');
const ES: CheckOptions = { locale: 'es', t: makeTranslator(es), source: 'paste' };
const ids = (r: CheckResult | null): string[] => (r?.reasons ?? []).map((x) => x.id);

describe('engine 0.1.28 in the app', () => {
  test('an emergency story with a request for bail money is a high warning with advice', () => {
    const r = checkText(join('Grandma, I was in a car accident and I am in jail. ', 'I need bail money today, please.'), EN);
    assert.ok(ids(r).includes('msg.combo.family-emergency'), ids(r).join(','));
    assert.equal(r?.display, 'high');
    assert.ok((r?.advice.length ?? 0) > 0);
  });

  test('the same scam is explained in Spanish', () => {
    const r = checkText(join('Abuela, tuve un accidente y estoy en la comisaría. ', 'Necesito dinero para la fianza.'), ES);
    const reason = r?.reasons.find((x) => x.id === 'msg.combo.family-emergency');
    assert.ok(reason, ids(r).join(','));
    assert.doesNotMatch(reason.title, /emergency/i, 'the title is translated');
  });

  test('an emergency alone, or a request for money alone, is not that scam', () => {
    assert.ok(!ids(checkText('I was in a car accident this morning but I am fine, see you tonight.', EN)).includes('msg.combo.family-emergency'));
    assert.ok(!ids(checkText('Can you send me 20 for the cinema tickets?', EN)).includes('msg.combo.family-emergency'));
  });

  test('"new number" in Spanish is caught when typed without accents', () => {
    const r = checkText(join('Hola mama, este es mi nuevo numero. ', 'Mi telefono esta roto.'), ES);
    assert.ok(ids(r).includes('msg.combo.family-impersonation'), ids(r).join(','));
  });

  test('a notice that only says where to collect a parcel is not a warning', () => {
    const r = checkText('Your parcel could not be delivered today. You can collect it from your local post office from tomorrow.', EN);
    assert.ok(r?.display === 'low' || r?.display === 'safe', r?.display);
    const fee = checkText('Your parcel could not be delivered. Pay the redelivery fee or collect it at the post office.', EN);
    assert.equal(fee?.display, 'medium');
  });
});
