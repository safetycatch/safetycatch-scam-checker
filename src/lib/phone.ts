// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Phone numbers: which country a number is in and what kind of number it is
// (mobile, landline, premium-rate, personal number, satellite...). Uses
// libphonenumber-js (MIT) with the full metadata from Google's libphonenumber
// (Apache-2.0), all on the device.
//
// This file is loaded by the worker only when the text holds something that
// looks like a phone number (see `PHONE_HINT` in protocol.ts), because the number data adds
// about 50 kB compressed.

import { findPhoneNumbersInText, parsePhoneNumberFromString, type CountryCode, type NumberType, type PhoneNumber } from 'libphonenumber-js/max';

/** What kind of number it is, in the app's own words. */
export type NumberKind =
  | 'mobile'
  | 'fixed'
  | 'fixed-or-mobile'
  | 'toll-free'
  | 'premium'
  | 'shared-cost'
  | 'voip'
  | 'personal'
  | 'pager'
  | 'uan'
  | 'voicemail'
  | 'unknown';

export interface PhoneInfo {
  /** The number as written in the text (trimmed). */
  raw: string;
  /** E.164 form ("+449098790000"), or '' when the country is not known. */
  e164: string;
  /** International form for display ("+44 909 879 0000"), or the raw text. */
  shown: string;
  /** Country calling code without "+" ("44"), or ''. */
  callingCode: string;
  /** ISO 3166 country code ("GB"), when the number belongs to one country. */
  region?: string;
  kind: NumberKind;
  /** A satellite phone, an international network or international premium rate (+870, +881, +882, +883, +979). */
  network: boolean;
  /** True when the number data says the number can exist. */
  valid: boolean;
}

/** At most this many numbers are described for one text. */
export const MAX_NUMBERS = 5;

/**
 * Codes that belong to no country (ITU-T E.164 "global services"): Inmarsat (+870), the global mobile
 * satellite system (+881), international networks (+882, +883) and international premium rate (+979).
 * Calls to them are usually charged at very high rates.
 */
const NETWORK_CODES: ReadonlySet<string> = new Set(['870', '881', '882', '883', '979']);

const KINDS: Readonly<Partial<Record<NumberType & string, NumberKind>>> = {
  MOBILE: 'mobile',
  FIXED_LINE: 'fixed',
  FIXED_LINE_OR_MOBILE: 'fixed-or-mobile',
  TOLL_FREE: 'toll-free',
  PREMIUM_RATE: 'premium',
  SHARED_COST: 'shared-cost',
  VOIP: 'voip',
  PERSONAL_NUMBER: 'personal',
  PAGER: 'pager',
  UAN: 'uan',
  VOICEMAIL: 'voicemail',
};

/** A whole input that is just one phone number, perhaps with a tel: prefix. No "/", so dates are not numbers. */
const SINGLE = /^(?:(?:tel|callto):)?\s*\+?[\s(]*\d[\d\s().-]{4,24}$/i;

/** Dates such as 2026-12-10 or 10.12.2026, which are not phone numbers. */
const DATE = /^(?:\d{4}[-.]\d{1,2}[-.]\d{1,2}|\d{1,2}[-.]\d{1,2}[-.]\d{2,4})$/;

/** A number on a satellite or international network, which the number data may not list as valid. */
const NETWORK_IN_TEXT = /(?:\+|(?<!\d)00)\s?(?:870|881|882|883|979)(?:[\s().-]{0,2}\d){5,13}(?!\d)/g;

function digitCount(s: string): number {
  return s.replace(/\D/g, '').length;
}

function asRegion(region: string | undefined): CountryCode | undefined {
  return region !== undefined && /^[A-Z]{2}$/.test(region) ? (region as CountryCode) : undefined;
}

function infoOf(p: PhoneNumber, raw: string): PhoneInfo {
  const valid = p.isValid();
  const type = p.getType();
  const info: PhoneInfo = {
    raw,
    e164: p.number,
    shown: p.formatInternational(),
    callingCode: p.countryCallingCode,
    kind: (valid && type !== undefined && KINDS[type]) || 'unknown',
    network: NETWORK_CODES.has(p.countryCallingCode),
    valid,
  };
  if (p.country) info.region = p.country;
  return info;
}

/**
 * The input as one phone number, or null when it is something else. A number written without
 * "+" is read as a number of `region` (the device's country), when it is known.
 */
/**
 * Arabic-Indic, Extended Arabic-Indic (Urdu, Persian), Devanagari and Bengali digits as 0-9, one character for one,
 * so positions in the result are positions in the original text (0.5.1).
 */
export function foldDigits(text: string): string {
  return text.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef]/g, (ch) => {
    const c = ch.charCodeAt(0);
    return String.fromCharCode(0x30 + (c >= 0x9e6 ? c - 0x9e6 : c >= 0x966 ? c - 0x966 : c >= 0x6f0 ? c - 0x6f0 : c - 0x660));
  });
}

export function singleNumber(text: string, region?: string): PhoneInfo | null {
  const raw = text.trim();
  const folded = foldDigits(raw);
  if (!SINGLE.test(folded) || DATE.test(folded)) return null;
  const digits = digitCount(folded);
  if (digits < 6 || digits > 17) return null;
  const bare = folded.replace(/^(?:tel|callto):\s*/i, '');
  const p = parsePhoneNumberFromString(bare, asRegion(region));
  if (p && (p.isValid() || p.isPossible() || NETWORK_CODES.has(p.countryCallingCode))) return infoOf(p, raw);
  return { raw, e164: '', shown: bare, callingCode: '', kind: 'unknown', network: false, valid: false };
}

/**
 * The phone numbers in a message (at most {@link MAX_NUMBERS}). Only numbers the number data
 * says can exist are taken, so dates, amounts and codes are left alone; numbers on satellite and
 * international networks are taken when their length is possible.
 */
export function findNumbers(original: string, region?: string): PhoneInfo[] {
  const text = foldDigits(original);
  const found: { at: number; info: PhoneInfo }[] = [];
  const seen = new Set<string>();
  const add = (at: number, info: PhoneInfo): void => {
    if (seen.has(info.e164)) return;
    seen.add(info.e164);
    found.push({ at, info });
  };
  const defaultCountry = asRegion(region);
  for (const m of findPhoneNumbersInText(text, defaultCountry ? { defaultCountry } : undefined)) {
    add(m.startsAt, infoOf(m.number, original.slice(m.startsAt, m.endsAt)));
  }
  for (const m of text.matchAll(NETWORK_IN_TEXT)) {
    const raw = m[0].trim();
    const p = parsePhoneNumberFromString(raw.startsWith('+') ? raw : `+${raw.slice(2)}`);
    if (p && (p.isValid() || p.isPossible())) add(m.index, infoOf(p, raw));
  }
  // In the order they appear in the text.
  return found
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_NUMBERS)
    .map((f) => f.info);
}

/** The number in a QR code's tel:, sms: or similar link (already taken out of the link). */
export function numberFromLink(number: string, region?: string): PhoneInfo | null {
  const raw = number.trim();
  if (raw === '' || digitCount(raw) < 3) return null;
  const p = parsePhoneNumberFromString(raw, asRegion(region));
  return p ? infoOf(p, raw) : null;
}

/**
 * True when the number is in another country than `region`. The United States and Canada share
 * +1 and are not counted as abroad from each other; the Caribbean +1 countries are.
 */
export function isAbroad(info: PhoneInfo, region: string | undefined): boolean {
  if (!region || !info.region || info.network) return false;
  if (info.region === region) return false;
  const northAmerica = new Set(['US', 'CA']);
  return !(northAmerica.has(info.region) && northAmerica.has(region));
}
