// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Kept apart from check.ts on purpose: the page imports this, and check.ts
// pulls in the engine, which must stay in the background worker.
import type { CheckResult } from './check.ts';
import { severityRank } from './open-policy.ts';

/**
 * A shared picture held a QR code and text came with it: which result to show.
 * The more worrying one is shown, so a harmless code cannot hide a scam text
 * (or the other way round). When the text could not be checked, the code's
 * result is shown but marked incomplete, so a calm code result never looks
 * like the whole share was checked (APP-F5). The display level follows the
 * same rule as `displayLevel` in check.ts: below medium becomes "unknown".
 */
export function pickSharedAnswer(code: CheckResult, text: CheckResult | 'failed' | null): { show: 'code' | 'text'; result: CheckResult; textUnchecked: boolean } {
  if (text === 'failed') {
    const display = severityRank(code.level) < severityRank('medium') ? 'unknown' : code.level;
    return { show: 'code', result: { ...code, incomplete: true, display }, textUnchecked: true };
  }
  if (text && severityRank(text.display) > severityRank(code.display)) return { show: 'text', result: text, textUnchecked: false };
  return { show: 'code', result: code, textUnchecked: false };
}
