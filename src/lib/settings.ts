// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// The things the app remembers: the chosen language, the country for the
// reporting lines, and whether the optional history is on. Stored text is untrusted and is validated when read.

import { matchLocale } from './i18n/index.ts';
import { matchCountry } from './report-routes.ts';

export interface Settings {
  /** Chosen interface language, or null to follow the device. */
  locale: string | null;
  /** Keep a local history of checks. Off unless the person turns it on. */
  history: boolean;
  /** Country for the reporting lines ('GB', ...), 'other' for none of them, or null to follow the device. */
  country: string | null;
}

export const DEFAULT_SETTINGS: Settings = Object.freeze({ locale: null, history: false, country: null });

/** Read stored settings; anything malformed falls back to the defaults. */
export function parseSettings(json: string | null | undefined): Settings {
  if (typeof json !== 'string' || json.length === 0 || json.length > 2000) return { ...DEFAULT_SETTINGS };
  try {
    const data: unknown = JSON.parse(json);
    if (typeof data !== 'object' || data === null) return { ...DEFAULT_SETTINGS };
    const v = data as Record<string, unknown>;
    const country = v['country'] === 'other' ? 'other' : (matchCountry(v['country']) ?? null);
    return { locale: matchLocale(v['locale']) ?? null, history: v['history'] === true, country };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ locale: settings.locale, history: settings.history, country: settings.country });
}
