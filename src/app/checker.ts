// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// The page's side of the background worker: sends requests, matches answers,
// and turns silence or a crash into a clear failure ("could not check")
// instead of a hanging screen.

import type { CheckResult, CheckSource } from '../lib/check.ts';
import type { Catalog } from '../lib/i18n/index.ts';
import type { WorkerRequest, WorkerResponse } from '../lib/protocol.ts';
import { TRUSTED_TYPES_POLICY } from './csp.ts';

/** The app's own scripts that may be started as workers. */
type ScriptPath = './sw.js' | './checker.js' | './ocr/worker.js';

interface TrustedTypesLike {
  createPolicy(name: string, rules: { createScriptURL(input: string): string }): { createScriptURL(input: string): unknown };
}

let policy: { createScriptURL(input: string): unknown } | null | undefined;

/**
 * Address of one of the app's own worker scripts. Where the browser enforces
 * Trusted Types, the single policy below is the only way to name a script, and
 * it accepts nothing but these three fixed paths.
 */
export function scriptUrl(path: ScriptPath): string {
  if (policy === undefined) {
    const tt = (globalThis as { trustedTypes?: TrustedTypesLike }).trustedTypes;
    try {
      policy = tt
        ? tt.createPolicy(TRUSTED_TYPES_POLICY, {
            createScriptURL: (input) => {
              if (input === './sw.js' || input === './checker.js' || input === './ocr/worker.js') return input;
              throw new TypeError('not an app script');
            },
          })
        : null;
    } catch {
      policy = null;
    }
  }
  return (policy ? policy.createScriptURL(path) : path) as string;
}

/** What a check gives back: the result (null when there was nothing) and how many QR codes were found. */
export interface Answer {
  result: CheckResult | null;
  count: number;
  /** Redacted text (for a `redact` request only). */
  text?: string;
}

type Outgoing = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;

interface Waiting {
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** How long to wait for an answer. The very first check can take several seconds on a slow phone. */
const TIMEOUT_MS = 45_000;

/** Test seams: how the worker is started and how long an answer may take. */
export interface CheckerOptions {
  createWorker?: () => Worker;
  timeoutMs?: number;
}

export class Checker {
  private worker: Worker | null = null;
  private readonly createWorker: () => Worker;
  private readonly timeoutMs: number;

  constructor(options: CheckerOptions = {}) {
    // A module worker: it can load the QR decoder later, only if it is needed.
    this.createWorker = options.createWorker ?? (() => new Worker(scriptUrl('./checker.js'), { type: 'module' }));
    this.timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
  }

  private nextId = 1;
  private readonly waiting = new Map<number, Waiting>();
  private locale: { locale: string; catalog: Partial<Catalog>; region?: string } | null = null;

  private fail(reason: string): void {
    const worker = this.worker;
    this.worker = null;
    if (worker) worker.terminate();
    for (const [, w] of this.waiting) {
      clearTimeout(w.timer);
      w.reject(new Error(reason));
    }
    this.waiting.clear();
  }

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.addEventListener('message', (event: MessageEvent) => {
      const res = event.data as WorkerResponse;
      const w = this.waiting.get(res.id);
      if (!w) return;
      this.waiting.delete(res.id);
      clearTimeout(w.timer);
      if (res.ok) w.resolve(res.text === undefined ? { result: res.result, count: res.count } : { result: res.result, count: res.count, text: res.text });
      else w.reject(new Error('check failed'));
    });
    worker.addEventListener('error', () => this.fail('worker error'));
    worker.addEventListener('messageerror', () => this.fail('worker message error'));
    this.worker = worker;
    // A fresh worker starts in English: tell it the current language again.
    if (this.locale) void this.send({ type: 'locale', ...this.locale }).catch(() => undefined);
    return worker;
  }

  private send(request: Outgoing, transfer: Transferable[] = []): Promise<Answer> {
    return new Promise<Answer>((resolve, reject) => {
      let worker: Worker;
      try {
        worker = this.ensure();
      } catch {
        reject(new Error('worker could not start'));
        return;
      }
      const id = this.nextId++;
      // The worker answers one request after another, so a check that hangs
      // would block every later one. On a timeout the worker is stopped (every
      // waiting check gets "could not check") and the next check starts a
      // fresh one (APP-F4).
      const timer = setTimeout(() => {
        if (this.waiting.has(id)) this.fail('timeout');
      }, this.timeoutMs);
      this.waiting.set(id, { resolve, reject, timer });
      try {
        worker.postMessage({ id, ...request }, transfer);
      } catch {
        this.waiting.delete(id);
        clearTimeout(timer);
        reject(new Error('could not send'));
      }
    });
  }

  setLocale(locale: string, catalog: Partial<Catalog>): void {
    const region = deviceRegion();
    this.locale = region ? { locale, catalog, region } : { locale, catalog };
    // A worker that is not running yet gets the language when it starts (see ensure()),
    // so choosing the language never starts the engine on its own.
    if (this.worker) void this.send({ type: 'locale', ...this.locale }).catch(() => undefined);
  }

  /** Ask the worker to prepare the engine while the person is still reading the screen. */
  warm(): void {
    void this.send({ type: 'warm' }).then(() => this.send({ type: 'warm' })).catch(() => undefined);
  }

  /** Redact a text for the journal. Rejects when the worker cannot answer: then nothing is saved. */
  async redact(input: string): Promise<string> {
    const answer = await this.send({ type: 'redact', input });
    if (typeof answer.text !== 'string') throw new Error('not redacted');
    return answer.text;
  }

  checkText(input: string, source: CheckSource): Promise<Answer> {
    return this.send({ type: 'text', input, source });
  }

  checkCodes(inputs: string[], source: CheckSource): Promise<Answer> {
    return this.send({ type: 'codes', inputs, source });
  }

  /** Look for a QR code in one camera frame. The pixel buffer is handed over, not copied. */
  checkFrame(image: ImageData, source: CheckSource): Promise<Answer> {
    const pixels = image.data.buffer as ArrayBuffer;
    return this.send({ type: 'frame', width: image.width, height: image.height, pixels, source }, [pixels]);
  }

  /** Look thoroughly for QR codes in a still picture. */
  checkStill(image: ImageData, source: CheckSource): Promise<Answer> {
    const pixels = image.data.buffer as ArrayBuffer;
    return this.send({ type: 'still', width: image.width, height: image.height, pixels, source }, [pixels]);
  }
}

/**
 * The device's country from its language settings ("en-GB" gives "GB"), used to read phone
 * numbers written without "+". Undefined when no setting names a country.
 */
export function deviceRegion(languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages): string | undefined {
  for (const tag of languages) {
    try {
      const region = new Intl.Locale(tag).region;
      if (region && /^[A-Z]{2}$/.test(region)) return region;
    } catch {
      // not a language tag
    }
  }
  return undefined;
}
