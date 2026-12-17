// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Messages between the page and its background worker, and the worker's
// request handler. Everything heavy or hostile is handled in the worker: the
// engine (whose first runs take a second or more while its rules are prepared)
// and the decoding of QR pictures. The page only draws the result.
//
// The handler is a plain function so it can be tested in Node without a worker.

import { analyzeMessage, analyzeQrPayload, analyzeUrl, scanSecrets } from 'safetycatch-engine';
import { checkQr, type CheckResult, type CheckSource, checkText } from './check.ts';
import { type Catalog, en, makeTranslator, type Translator } from './i18n/index.ts';
import { redactForReport } from './journal.ts';
import type { PhoneModule } from './number-view.ts';
import { severityRank } from './open-policy.ts';
import { MAX_CODES } from './still-plan.ts';

/**
 * The QR decoder is loaded only when a picture or a camera frame has to be
 * decoded here. On phones whose browser has its own detector (Chrome on
 * Android) it is never loaded at all.
 */
let decoder: Promise<typeof import('./qr-decode.ts')> | undefined;
function loadDecoder(): Promise<typeof import('./qr-decode.ts')> {
  // If loading fails (offline before the app was stored), try again next time.
  decoder ??= import('./qr-decode.ts').catch((error: unknown) => {
    decoder = undefined;
    throw error;
  });
  return decoder;
}

/**
 * The phone-number data (about 50 kB compressed) is loaded only when a text or code may hold a
 * phone number. If it cannot be loaded, the check goes on without it.
 */
let phoneModule: Promise<PhoneModule | undefined> | undefined;
// Digits as written in Arabic, Urdu/Persian, Hindi and Bengali count too (0.5.1).
const PHONE_HINT = /[\d\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef](?:[\s().\/-]{0,3}[\d\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef]){5,}/;
async function phoneFor(texts: readonly string[]): Promise<PhoneModule | undefined> {
  if (!texts.some((t) => PHONE_HINT.test(t.slice(0, 100_000)))) return undefined;
  phoneModule ??= import('./phone.ts').catch(() => {
    phoneModule = undefined;
    return undefined;
  });
  return phoneModule;
}

/** A request from the page. `id` is echoed in the response. */
export type WorkerRequest =
  /** Set the language. `catalog` holds the app's own strings for that language. */
  | { id: number; type: 'locale'; locale: string; catalog: Partial<Catalog>; region?: string }
  /** Prepare the engine in the background so that the first real check is quick. */
  | { id: number; type: 'warm' }
  /** Check a pasted or shared text. */
  | { id: number; type: 'text'; input: string; source: CheckSource }
  /** Check QR payloads that the browser's own detector already decoded. */
  | { id: number; type: 'codes'; inputs: string[]; source: CheckSource }
  /** Look for a QR code in one camera frame (fast) and check it. */
  | { id: number; type: 'frame'; width: number; height: number; pixels: ArrayBuffer; source: CheckSource }
  /** Look for QR codes in a still picture (thorough) and check them. */
  | { id: number; type: 'still'; width: number; height: number; pixels: ArrayBuffer; source: CheckSource }
  /** Redact a text for the "Was this result wrong?" journal (secrets, numbers, link paths, e-mail addresses, names). */
  | { id: number; type: 'redact'; input: string };

/** The worker's answer. */
export type WorkerResponse =
  | {
      id: number;
      ok: true;
      /** The result to show, or null when there was nothing to check or no code was found. */
      result: CheckResult | null;
      /** Number of QR codes found (0 for text). When above 1, `result` is the riskiest one. */
      count: number;
      /** The redacted text, for a `redact` request only. */
      text?: string;
    }
  | { id: number; ok: false };

/** What the worker remembers between requests. */
export interface WorkerState {
  locale: string;
  t: Translator;
  /** The device's country (ISO 3166), for phone numbers written without "+". */
  region?: string;
  /** How many times the engine's message rules have run (they are slow the first two times). */
  passes: number;
}

export function initialState(): WorkerState {
  return { locale: 'en', t: makeTranslator(en), passes: 0 };
}

/**
 * Run the engine once on a harmless sentence. A JavaScript engine prepares
 * each rule's pattern the first time it runs and again, into a faster form,
 * the second time, so two passes make later checks quick.
 */
export function warmEngine(state: WorkerState): void {
  analyzeMessage('Hello, are we still on for lunch tomorrow at one? See example.com/menu');
  analyzeUrl('https://example.com/');
  analyzeQrPayload('https://example.com/');
  state.passes++;
}

/** The most worrying of several results (the first one on a tie), or null for none. */
export function pickRiskiest(results: readonly CheckResult[]): CheckResult | null {
  let best: CheckResult | null = null;
  for (const r of results) if (best === null || severityRank(r.display) > severityRank(best.display)) best = r;
  return best;
}

async function checkCodes(codes: readonly string[], source: CheckSource, state: WorkerState): Promise<{ result: CheckResult | null; count: number }> {
  const unique = [...new Set(codes.filter((c) => typeof c === 'string'))].slice(0, MAX_CODES);
  const phone = await phoneFor(unique);
  const results = unique.map((code) => checkQr(code, { locale: state.locale, t: state.t, source, region: state.region, phone }));
  return { result: pickRiskiest(results), count: unique.length };
}

/** Handle one request. Never throws: a failure becomes `{ ok: false }` ("could not check"). */
export async function handleRequest(req: WorkerRequest, state: WorkerState): Promise<WorkerResponse> {
  try {
    switch (req.type) {
      case 'locale':
        state.locale = req.locale;
        state.t = makeTranslator(req.catalog);
        if (typeof req.region === 'string' && /^[A-Z]{2}$/.test(req.region)) state.region = req.region;
        else delete state.region;
        return { id: req.id, ok: true, result: null, count: 0 };
      case 'warm':
        if (state.passes < 2) warmEngine(state);
        return { id: req.id, ok: true, result: null, count: 0 };
      case 'text': {
        const phone = await phoneFor([req.input]);
        const result = checkText(req.input, { locale: state.locale, t: state.t, source: req.source, region: state.region, phone });
        // Checking a message runs the slow message rules, so it counts as a warm-up pass.
        if (result?.kind === 'message') state.passes++;
        return { id: req.id, ok: true, result, count: 0 };
      }
      case 'codes':
        return { id: req.id, ok: true, ...(await checkCodes(req.inputs, req.source, state)) };
      case 'frame': {
        const { decodeFrame } = await loadDecoder();
        const code = decodeFrame({ width: req.width, height: req.height, data: new Uint8ClampedArray(req.pixels) });
        return { id: req.id, ok: true, ...(await checkCodes(code === null ? [] : [code], req.source, state)) };
      }
      case 'still': {
        const { decodeStillPixels } = await loadDecoder();
        const codes = await decodeStillPixels({ width: req.width, height: req.height, data: new Uint8ClampedArray(req.pixels) });
        return { id: req.id, ok: true, ...(await checkCodes(codes, req.source, state)) };
      }
      case 'redact':
        return { id: req.id, ok: true, result: null, count: 0, text: redactForReport(String(req.input), (text) => scanSecrets(text)) };
      default:
        return { id: (req as { id: number }).id, ok: false };
    }
  } catch {
    return { id: req.id, ok: false };
  }
}
