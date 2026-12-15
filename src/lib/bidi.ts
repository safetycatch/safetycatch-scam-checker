// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Phone numbers and web addresses inside right-to-left sentences.
//
// In Arabic or Urdu text the Unicode bidi algorithm (UAX #9, rules W2, N1, I2)
// shows the digit groups of a number like "0300 123 2040" in reverse order:
// "2040 123 0300". A person dialling from the help page would call the wrong
// number. Each such run is rendered in its own left-to-right isolate (<bdi
// dir="ltr">), which the W3C names as the fix for phone numbers:
// https://www.w3.org/International/articles/inline-bidi-markup/

export interface TextRun {
  text: string;
  /** True for a phone number or web address that must be shown left to right. */
  ltr: boolean;
}

// A phone number: digits with spaces, hyphens or brackets between them, at
// least three digits in all; or a web address with a letter-only last label.
const LTR_RUN_RE = /\+?\d[\d \-()]*\d|\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b(?:\/[\w\-./]*\w)?/giu;

/** Split text into plain runs and left-to-right runs (phone numbers, web addresses). */
export function splitLtrRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  let last = 0;
  for (const match of text.matchAll(LTR_RUN_RE)) {
    const value = match[0];
    const start = match.index;
    if (/\d/u.test(value[0] ?? '') || value[0] === '+') {
      // A number needs at least three digits ("1 of 3" stays plain).
      if ((value.match(/\d/gu)?.length ?? 0) < 3) continue;
    }
    if (start > last) runs.push({ text: text.slice(last, start), ltr: false });
    runs.push({ text: value, ltr: true });
    last = start + value.length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), ltr: false });
  return runs;
}
