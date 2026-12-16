// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// The sentence shown when some shared files were checked and others were not:
// how many were left out and why, so a skipped picture is never taken for a
// checked one.

import type { Translator } from './i18n/index.ts';
import { MAX_SHARE_FILES, type SkipReasons } from './share.ts';

/** Files left out of a share, and why. */
export interface Skipped {
  count: number;
  why: SkipReasons;
}

/** One sentence; empty when nothing was skipped. */
export function skippedNote(t: Translator, skipped: Skipped | null): string {
  if (!skipped || skipped.count <= 0) return '';
  const { large, other, limit } = skipped.why;
  const parts: string[] = [];
  if (large > 0) parts.push(t('share.skipLarge', { count: large }));
  if (other > 0) parts.push(t('share.skipOther', { count: other }));
  if (limit > 0) parts.push(t('share.skipLimit', { count: limit, max: MAX_SHARE_FILES }));
  // Reasons unknown (a share stored by an older version): name the possible reasons.
  if (parts.length === 0) parts.push(t('share.skipUnknown', { max: MAX_SHARE_FILES }));
  return t('share.skippedSome', { count: skipped.count, why: parts.reduce((a, b) => t('share.skipJoin', { a, b })) });
}
