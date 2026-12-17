// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// 0.10.4 (round 5, second revalidation, APP-F13): the frame check is tested by
// behaviour with stub windows, not only on the published copy.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isFramed, showFramedNotice } from '../src/app/frame-guard.ts';

test('0.10.4: inside a frame the app shows only the notice; as the top page it runs', () => {
  const top = {};
  assert.equal(isFramed({ top, self: top }), false);
  assert.equal(isFramed({ top: {}, self: {} }), true);
  const throwing = Object.defineProperty({ self: {} }, 'top', {
    get() {
      throw new Error('blocked');
    },
  }) as { top: unknown; self: unknown };
  assert.equal(isFramed(throwing), true);
  const main = { textContent: 'paste box and buttons' as string | null };
  showFramedNotice(main, 'Open it in its own tab.');
  assert.equal(main.textContent, 'Open it in its own tab.');
  showFramedNotice(null, 'x');
});

test('0.10.4: main.ts stops before anything else when framed', () => {
  const src = readFileSync(new URL('../src/app/main.ts', import.meta.url), 'utf8');
  const boot = src.slice(src.indexOf('async function boot()'));
  assert.match(boot, /^async function boot\(\): Promise<void> \{[\s\S]*?if \(isFramed\(globalThis\)\) \{[\s\S]*?showFramedNotice\([\s\S]*?return;\s*\}\s*void registerServiceWorker\(\);/);
});
