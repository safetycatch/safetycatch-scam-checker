// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0
//
// 0.6.0: after a WhatsApp registration code was passed on, the help page must give the step that works (register
// again with the SMS code; wait up to 7 days if a PIN was set), not only "log out linked devices" (third audit).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ar } from '../src/lib/i18n/ar.ts';
import { es } from '../src/lib/i18n/es.ts';
import { fr } from '../src/lib/i18n/fr.ts';
import { hi } from '../src/lib/i18n/hi.ts';
import { id } from '../src/lib/i18n/id.ts';
import { en } from '../src/lib/i18n/index.ts';
import { pt } from '../src/lib/i18n/pt.ts';
import { ur } from '../src/lib/i18n/ur.ts';

test('every language has the re-register step with the 6-digit code and the 7-day wait', () => {
  for (const [lang, catalog] of Object.entries({ en, es, fr, pt, ar, hi, ur, id })) {
    const step = catalog['help.relay2b'];
    assert.match(step, /WhatsApp|واتساب/, lang);
    assert.match(step, /6/, lang);
    assert.match(step, /7/, lang);
  }
  assert.match(en['help.relay2b'], /register again with your own number/);
});

test('the help page lists the step before the linked-devices step', () => {
  const view = readFileSync(new URL('../src/app/views/help.ts', import.meta.url), 'utf8');
  assert.match(view, /'help\.relay1', 'help\.relay2b', 'help\.relay2'/);
});
