// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Turns what `phone.ts` found out about a phone number into facts for the
// result screen and reasons for the verdict. This file has no number data of
// its own: the phone module is loaded separately and passed in.

import { maxLevel, type RiskLevel } from 'safetycatch-engine';
import type { Reason } from './check.ts';
import type { MessageKey, Translator } from './i18n/index.ts';
import type { NumberKind, PhoneInfo } from './phone.ts';
import type { Fact } from './qr-view.ts';

/** The phone module (`phone.ts`), loaded only when a text may hold a number. */
export type PhoneModule = typeof import('./phone.ts');

/** One phone number on the result screen. */
export interface NumberResult {
  /** The number in international form, or as written when the country is not known. */
  shown: string;
  /** The most severe level of the reasons about this number. */
  level: RiskLevel;
  facts: Fact[];
}

export interface NumberContext {
  locale: string;
  t: Translator;
  /** The device's country (ISO 3166), when known. */
  region?: string | undefined;
  phone: PhoneModule;
}

const KIND_KEYS: Readonly<Record<NumberKind, MessageKey>> = {
  mobile: 'number.kind.mobile',
  fixed: 'number.kind.fixed',
  'fixed-or-mobile': 'number.kind.fixedOrMobile',
  'toll-free': 'number.kind.tollFree',
  premium: 'number.kind.premium',
  'shared-cost': 'number.kind.sharedCost',
  voip: 'number.kind.voip',
  personal: 'number.kind.personal',
  pager: 'number.kind.pager',
  uan: 'number.kind.uan',
  voicemail: 'number.kind.voicemail',
  unknown: 'number.kind.unknown',
};

type ReasonId = 'premium' | 'network' | 'abroad';
const REASON_KEYS: Readonly<Record<ReasonId, { title: MessageKey; detail: MessageKey }>> = {
  premium: { title: 'reason.number.premium.title', detail: 'reason.number.premium.detail' },
  network: { title: 'reason.number.network.title', detail: 'reason.number.network.detail' },
  abroad: { title: 'reason.number.abroad.title', detail: 'reason.number.abroad.detail' },
};

function countryName(region: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale, 'en'], { type: 'region' }).of(region) ?? region;
  } catch {
    return region;
  }
}

/**
 * Facts and reasons for one number. `alone` is true when the person checked just this number (or a
 * QR code that calls or texts it): only then is "a number in another country" a reason, because that
 * is the missed-call case; in a message it is only shown as a fact.
 */
export function describeNumber(info: PhoneInfo, c: NumberContext, alone: boolean): { result: NumberResult; reasons: Reason[] } {
  const { t } = c;
  const name = info.region ? countryName(info.region, c.locale) : '';
  const country = info.network
    ? t('fact.countryNone')
    : name
      ? `${name} (+${info.callingCode})`
      : info.callingCode
        ? `+${info.callingCode}`
        : t('fact.countryUnknown');
  const facts: Fact[] = [
    { label: t('fact.number'), value: info.shown, code: true },
    { label: t('fact.country'), value: country },
    { label: t('fact.numberKind'), value: t(KIND_KEYS[info.kind]) },
  ];
  const reasons: Reason[] = [];
  const reason = (id: ReasonId, severity: RiskLevel, params?: Record<string, string>): void => {
    reasons.push({
      id: `app.number.${id}`,
      severity,
      title: t(REASON_KEYS[id].title),
      detail: t(REASON_KEYS[id].detail, params),
      origin: 'app',
      about: info.shown,
    });
  };
  if (info.network) reason('network', 'medium');
  else if (info.kind === 'premium') reason('premium', 'low');
  if (alone && name && c.phone.isAbroad(info, c.region)) reason('abroad', 'low', { country: name });
  const level = reasons.length > 0 ? maxLevel(...reasons.map((r) => r.severity)) : 'safe';
  return { result: { shown: info.shown, level, facts }, reasons };
}
