// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0
//
// What engine 0.1.30 changes in the app (0.5.4): scam texts that carry no link. A fraud alert that asks for a
// reply and promises a call, a fine paid by QR code, a dial code that forwards calls, and a broken-phone request
// for money. The texts were written for this test; phone numbers use the 555-01xx range.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkText, type CheckOptions, type CheckResult } from '../src/lib/check.ts';
import { es } from '../src/lib/i18n/es.ts';
import { makeTranslator } from '../src/lib/i18n/index.ts';
import { EN } from './helpers/samples.ts';

const join = (...parts: string[]): string => parts.join('');
const ES: CheckOptions = { locale: 'es', t: makeTranslator(es), source: 'paste' };
const ids = (r: CheckResult | null): string[] => (r?.reasons ?? []).map((x) => x.id);
const FORWARD = join('*21*', '5550100123', '#');

describe('engine 0.1.30 in the app', () => {
  test('a fraud alert that wants a reply and promises a call is a warning', () => {
    const r = checkText('FRAUD ALERT: Did you attempt a purchase of $1,249.00? Reply YES or NO. A fraud specialist will call you shortly.', EN);
    assert.ok(ids(r).includes('msg.combo.fraud-alert-reply'), ids(r).join(','));
    assert.equal(r?.display, 'medium');
  });

  test('a real card alert is not', () => {
    const r = checkText('Did you use card ending 4821 for $12.50 at a coffee shop? Reply YES or NO. Reply STOP to opt out.', EN);
    assert.ok(!ids(r).includes('msg.combo.fraud-alert-reply'));
  });

  test('a fine with a QR code is a high warning', () => {
    const r = checkText('Notice: you have an outstanding traffic violation. Scan the QR code to pay before the penalty increases.', EN);
    assert.ok(ids(r).includes('msg.combo.fine-qr'), ids(r).join(','));
    assert.equal(r?.display, 'high');
  });

  test('a parcel story with a call-forwarding code is a high warning that says how to undo it', () => {
    const r = checkText(`Your parcel could not be delivered. To reschedule the delivery dial ${FORWARD} now.`, EN);
    const reason = r?.reasons.find((x) => x.id === 'msg.combo.call-forward-lure');
    assert.ok(reason, ids(r).join(','));
    assert.equal(r?.display, 'high');
    assert.match(reason.detail, /##002#/);
  });

  test('the call-forwarding warning is explained in Spanish', () => {
    const r = checkText(`Su paquete no pudo ser entregado. Marque ${FORWARD} para reprogramar la entrega.`, ES);
    const reason = r?.reasons.find((x) => x.id === 'msg.ussd-forward' || x.id === 'msg.combo.call-forward-lure');
    assert.ok(reason, ids(r).join(','));
    assert.match(reason.title, /desv[ií]a/i, 'the title is translated');
  });

  test('a broken phone plus a request for money is a high warning', () => {
    const r = checkText('Hi, my phone is broken so this is a temporary number. Can you send me 400 today, I will pay you back', EN);
    assert.ok(ids(r).includes('msg.combo.phone-excuse-money'), ids(r).join(','));
    assert.equal(r?.display, 'high');
  });

  test('a broken phone without money, a menu QR code and a balance code show no warning', () => {
    for (const text of ['My phone died, can you pick me up at 5?', 'Scan the QR code on the menu to order.', 'Dial *123# for your balance.']) {
      const r = checkText(text, EN);
      assert.ok(r === null || r.display === 'safe' || r.display === 'low', `${text}: ${r?.display}`);
    }
  });
});
