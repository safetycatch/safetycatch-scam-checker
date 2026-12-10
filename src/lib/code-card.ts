// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// The code card: when a checked message is a security-code message, say what
// the code really does (from the engine's `meta.code`) and ask one question,
// "What were you doing when this arrived?". The criminal controls the story
// (a toll, a photo, a support case); the company's own message says what the
// code does. Any answer except the matching one turns the card red. Pure
// logic: no DOM.

import type { CodeMessage, CodePurpose } from 'safetycatch-engine';
import type { MessageKey, Translator } from './i18n/index.ts';
import { safeSlice } from './text.ts';

/** What the person was doing when the code arrived. */
export type CodeAnswer = 'mine' | 'fee' | 'view' | 'case' | 'asked' | 'none';
/** The question's answers, in the order shown. */
export const CODE_ANSWERS: readonly CodeAnswer[] = ['mine', 'fee', 'view', 'case', 'asked', 'none'];
/** How an answer fits the code: `match` (green), `check` (could fit: check the amount and shop) or `stop` (red). */
export type CodeJudgement = 'match' | 'check' | 'stop';

/** What the result screen shows about a code. */
export interface CodeView {
  purpose: CodePurpose;
  /** The sentence "This code ...". */
  does: string;
  /** Facts the message names: sender, card, amount, shop, site. */
  facts: Array<{ label: string; value: string }>;
}

const PURPOSES: readonly CodePurpose[] = ['wallet', 'sim-change', 'device-link', 'payment', 'reset', 'register', 'sign-in', 'generic'];

const DOES: Readonly<Record<CodePurpose, MessageKey>> = {
  wallet: 'code.does.wallet',
  'sim-change': 'code.does.sim-change',
  'device-link': 'code.does.device-link',
  payment: 'code.does.payment',
  reset: 'code.does.reset',
  register: 'code.does.register',
  'sign-in': 'code.does.sign-in',
  generic: 'code.does.generic',
};

/** The "I started this myself" answer, in the words of each purpose. */
const MINE: Readonly<Record<CodePurpose, MessageKey>> = {
  wallet: 'code.a.mine.wallet',
  'sim-change': 'code.a.mine.sim-change',
  'device-link': 'code.a.mine.device-link',
  payment: 'code.a.mine.payment',
  reset: 'code.a.mine.reset',
  register: 'code.a.mine.register',
  'sign-in': 'code.a.mine.sign-in',
  generic: 'code.a.mine.generic',
};

const OTHER_ANSWERS: Readonly<Record<Exclude<CodeAnswer, 'mine'>, MessageKey>> = {
  fee: 'code.a.fee',
  view: 'code.a.view',
  case: 'code.a.case',
  asked: 'code.a.asked',
  none: 'code.a.none',
};

/** What a person who gets the code can do, one full sentence per purpose. */
const GIVES: Readonly<Record<CodePurpose, MessageKey>> = {
  wallet: 'code.gives.wallet',
  'sim-change': 'code.gives.sim-change',
  'device-link': 'code.gives.device-link',
  payment: 'code.gives.payment',
  reset: 'code.gives.reset',
  register: 'code.gives.register',
  'sign-in': 'code.gives.sign-in',
  generic: 'code.gives.generic',
};

function isPurpose(value: unknown): value is CodePurpose {
  return typeof value === 'string' && (PURPOSES as readonly string[]).includes(value);
}

/** The code part of a message verdict's `meta`, checked field by field (the meta object is not trusted blindly). */
export function codeOf(meta: Readonly<Record<string, unknown>> | undefined): CodeMessage | null {
  const raw = meta?.['code'];
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (!isPurpose(c['purpose'])) return null;
  const out: CodeMessage = { purpose: c['purpose'], doNotShare: c['doNotShare'] === true };
  for (const key of ['issuer', 'code', 'cardEnding', 'amount', 'merchant', 'boundDomain'] as const) {
    const v = c[key];
    if (typeof v === 'string' && v.trim() !== '') out[key] = safeSlice(v, 60);
  }
  return out;
}

/** The card's content for a code message. */
export function describeCode(code: CodeMessage, t: Translator): CodeView {
  const facts: CodeView['facts'] = [];
  if (code.issuer) facts.push({ label: t('code.from'), value: code.issuer });
  if (code.cardEnding) facts.push({ label: t('code.card'), value: `•••• ${code.cardEnding}` });
  if (code.amount) facts.push({ label: t('code.amount'), value: code.amount });
  if (code.merchant) facts.push({ label: t('code.shop'), value: code.merchant });
  if (code.boundDomain) facts.push({ label: t('code.site'), value: code.boundDomain });
  return { purpose: code.purpose, does: t(DOES[code.purpose]), facts };
}

/** The label of an answer for this purpose. */
export function answerLabel(purpose: CodePurpose, answer: CodeAnswer, t: Translator): string {
  return t(answer === 'mine' ? MINE[purpose] : OTHER_ANSWERS[answer]);
}

/**
 * How an answer fits the code. Only "I started this myself" matches; paying a toll or fee could fit a
 * payment code (check the amount and the shop), but never a wallet, linking, SIM or sign-in code.
 */
export function judgeAnswer(purpose: CodePurpose, answer: CodeAnswer): CodeJudgement {
  if (answer === 'mine') return 'match';
  if (answer === 'fee' && purpose === 'payment') return 'check';
  return 'stop';
}

/** The sentences under the answer. */
export function judgementText(purpose: CodePurpose, judgement: CodeJudgement, t: Translator): string[] {
  if (judgement === 'match') return [t('code.ok')];
  if (judgement === 'check') return [t('code.okCheck')];
  return [t('code.stop'), t(GIVES[purpose])];
}
