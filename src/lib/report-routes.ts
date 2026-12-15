// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Where to report a scam, per country. Where each line was read, and when, is
// kept in report-sources.ts, which only the tests and the build read (the app
// itself names no web address). The build fails when a line here has no
// verified source there, or when that source was read more than a year ago.
//
// Deliberately absent until read on a live official page (third audit, round 2):
// a Pakistan helpline number, PTA short code 9000, an Irish text-forwarding
// number, Argentina line 134, Belgium's Safeonweb addresses, anything for
// Portugal beyond "any police station", any Zelle refund promise, and India's
// Chakshu note (sancharsaathi.gov.in refused automated reads on 2026-12-16).

import type { MessageKey } from './i18n/index.ts';

/** What a line asks the person to do. */
type RouteKind = 'first-step' | 'call' | 'text-forward' | 'web' | 'email';
export interface RouteLine {
  readonly kind: RouteKind;
  readonly key: MessageKey;
}

/** Countries with their own lines, in the order the picker shows them. */
export const ROUTE_COUNTRIES = ['GB', 'US', 'CA', 'AU', 'NZ', 'IN'] as const;
export type CountryCode = (typeof ROUTE_COUNTRIES)[number];

// In each country: what to do first, then calls and websites, then where to forward texts.
const ROUTES: Readonly<Record<CountryCode, readonly RouteLine[]>> = {
  GB: [
    { kind: 'call', key: 'report.gb.159' },
    { kind: 'web', key: 'report.gb.police' },
    { kind: 'text-forward', key: 'report.text7726' },
  ],
  US: [
    { kind: 'web', key: 'report.us.ftc' },
    { kind: 'web', key: 'report.us.ic3' },
    { kind: 'text-forward', key: 'report.text7726' },
  ],
  CA: [
    { kind: 'first-step', key: 'report.ca.police' },
    { kind: 'web', key: 'report.ca.cafc' },
    { kind: 'text-forward', key: 'report.text7726' },
  ],
  AU: [
    { kind: 'web', key: 'report.au.cyber' },
    { kind: 'call', key: 'report.au.idcare' },
  ],
  NZ: [
    { kind: 'web', key: 'report.nz.netsafe' },
    { kind: 'text-forward', key: 'report.text7726' },
  ],
  IN: [
    { kind: 'call', key: 'report.in.1930' },
  ],
};

/** Every line of the table, with its country (for the tests and the build check). */
export function allLines(): { country: CountryCode; line: RouteLine }[] {
  return ROUTE_COUNTRIES.flatMap((country) => ROUTES[country].map((line) => ({ country, line })));
}

/** The lines to show for a country, in table order (a first step first, text forwarding last; checked by the tests). */
export function routesFor(country: CountryCode): readonly RouteLine[] {
  return ROUTES[country];
}

/** Countries that have at least one line to show. */
export function shownCountries(): CountryCode[] {
  return ROUTE_COUNTRIES.filter((c) => routesFor(c).length > 0);
}

const ALIASES: Readonly<Record<string, CountryCode>> = { UK: 'GB' };

/** A country code ('GB', 'gb', 'UK') or a language tag with a region ('en-GB', 'hi_IN') to a supported country, or undefined. */
export function matchCountry(value: unknown): CountryCode | undefined {
  if (typeof value !== 'string' || value.length > 35) return undefined;
  const parts = value.trim().replace(/_/g, '-').split('-');
  // A bare code, or the region subtag of a language tag (two letters, after the language and an optional script).
  const candidates = parts.length === 1 ? parts : parts.slice(1).filter((p) => /^[A-Za-z]{2}$/.test(p));
  for (const raw of candidates) {
    const code = raw.toUpperCase();
    const known = ALIASES[code] ?? (ROUTE_COUNTRIES as readonly string[]).find((c) => c === code);
    if (known) return known as CountryCode;
  }
  return undefined;
}

/** True when the tag names a region (any region, supported or not). */
function hasRegion(tag: unknown): boolean {
  return typeof tag === 'string' && tag.replace(/_/g, '-').split('-').slice(1).some((p) => /^[A-Za-z]{2}$/.test(p));
}

/**
 * The country to show lines for: the saved choice ('other' means none), else
 * the region of the first browser language that names one. A first region we
 * have no lines for gives null, so a person in Ireland is not shown UK lines.
 */
export function pickCountry(browserLanguages: readonly unknown[], saved: string | null): CountryCode | null {
  if (saved === 'other') return null;
  const stored = matchCountry(saved);
  if (stored) return stored;
  for (const tag of browserLanguages) {
    if (!hasRegion(tag)) continue;
    return matchCountry(tag) ?? null;
  }
  return null;
}

/** The country's name in the interface language, or its code when the browser cannot name it. */
export function countryName(code: CountryCode, locale: string): string {
  try {
    return new Intl.DisplayNames([locale, 'en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

