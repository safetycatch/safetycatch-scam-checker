// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkText } from '../src/lib/check.ts';
import { answerLabel, CODE_ANSWERS, codeOf, describeCode, judgeAnswer, judgementText } from '../src/lib/code-card.ts';
import { makeTranslator } from '../src/lib/i18n/index.ts';
import { es } from '../src/lib/i18n/es.ts';
import { EN, t } from './helpers/samples.ts';

// Google's issuer template for wallet codes and WhatsApp's registration SMS (wording confirmed 2026-12-10).
const WALLET = 'Enter 482913 to verify your Example Bank card ending 4821 for Google Wallet.';
const WHATSAPP = "Your WhatsApp code: 591-059. Don't share this code with others";

describe('code card', () => {
  test('a wallet code message gets a card that says what the code does', () => {
    const r = checkText(WALLET, EN);
    assert.ok(r?.code, 'no code card');
    assert.equal(r.code.purpose, 'wallet');
    assert.equal(r.code.does, t('code.does.wallet'));
    assert.deepEqual(r.code.facts, [{ label: t('code.card'), value: '•••• 4821' }]);
    // A genuine wallet code is a "check what this does" medium, never a high.
    assert.equal(r.level, 'medium');
  });

  test('a WhatsApp registration code', () => {
    const r = checkText(WHATSAPP, EN);
    assert.equal(r?.code?.purpose, 'register');
    assert.ok(r?.code?.facts.some((f) => f.value === 'WhatsApp'));
    assert.equal(r?.level, 'safe');
  });

  test('ordinary messages and links get no code card', () => {
    assert.equal(checkText('See you at 7, the table is booked.', EN)?.code, undefined);
    assert.equal(checkText('Use promo code 2024 for 20% off today!', EN)?.code, undefined);
    assert.equal(checkText('https://example.com/', EN)?.code, undefined);
  });

  test('only "I started this myself" matches; a fee can fit only a payment code', () => {
    for (const purpose of ['wallet', 'device-link', 'sim-change', 'register', 'sign-in', 'reset', 'generic'] as const) {
      assert.equal(judgeAnswer(purpose, 'mine'), 'match');
      for (const answer of CODE_ANSWERS.filter((a) => a !== 'mine')) assert.equal(judgeAnswer(purpose, answer), 'stop', `${purpose} ${answer}`);
    }
    assert.equal(judgeAnswer('payment', 'fee'), 'check');
    assert.equal(judgeAnswer('payment', 'asked'), 'stop');
  });

  test('the red card says what the person would give away', () => {
    assert.deepEqual(judgementText('wallet', 'stop', t), [t('code.stop'), t('code.gives.wallet')]);
    assert.deepEqual(judgementText('device-link', 'match', t), [t('code.ok')]);
    assert.equal(answerLabel('wallet', 'mine', t), t('code.a.mine.wallet'));
    assert.equal(answerLabel('sign-in', 'fee', t), t('code.a.fee'));
  });

  test('meta from the engine is checked field by field', () => {
    assert.equal(codeOf(undefined), null);
    assert.equal(codeOf({ code: 'x' }), null);
    assert.equal(codeOf({ code: { purpose: 'steal' } }), null);
    const c = codeOf({ code: { purpose: 'payment', amount: 5, merchant: '  ', issuer: 'HDFC Bank', doNotShare: 'yes' } });
    assert.deepEqual(c, { purpose: 'payment', doNotShare: false, issuer: 'HDFC Bank' });
    assert.equal(describeCode({ purpose: 'payment', doNotShare: true, amount: 'Rs 5,000.00', merchant: 'AMAZON' }, t).facts.length, 2);
  });

  test('the shared result says what the code does, never the code', async () => {
    const { buildShareText } = await import('../src/lib/share-result.ts');
    const r = checkText(WALLET, EN);
    assert.ok(r);
    const text = buildShareText(r, t);
    assert.ok(text.includes(t('code.does.wallet')), text);
    assert.ok(!text.includes('482913'), text);
  });

  test('the card is translated', () => {
    const r = checkText(WALLET, { ...EN, locale: 'es', t: makeTranslator(es) });
    assert.equal(r?.code?.does, es['code.does.wallet']);
  });
});
