// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// "Someone is asking me for a code": for the moment a caller, a chat or a web
// page wants a code and there is no message to paste yet. A security code only
// does what the company's own message says; the person asking tells another
// story (a toll, a photo, a support case). Offline, nothing is sent.

import type { MessageKey, Translator } from '../../lib/i18n/index.ts';
import { button, h } from '../dom.ts';

export interface CodeContext {
  t: Translator;
  /** Go to the message check (to paste the code message). */
  onCheck: () => void;
  /** Open the guide for after a code was given. */
  onHelp: () => void;
}

const RULES: readonly MessageKey[] = ['codeask.rule1', 'codeask.rule2', 'codeask.rule3', 'codeask.rule4'];

export function renderCode(ctx: CodeContext): HTMLElement {
  const { t } = ctx;
  return h(
    'section',
    { class: 'view codeask' },
    h('h1', { id: 'view-title', attrs: { tabindex: '-1' }, text: t('codeask.title') }),
    h('p', { class: 'intro', text: t('codeask.intro') }),
    h('section', { class: 'card' }, h('h2', { text: t('codeask.rulesTitle') }), h('ul', { class: 'bullets', id: 'codeask-rules' }, ...RULES.map((k) => h('li', { text: t(k) })))),
    h('section', { class: 'card' }, h('h2', { text: t('codeask.checkTitle') }), h('p', { text: t('codeask.check1') }), button(t('codeask.checkCta'), 'primary', ctx.onCheck, 'message', { id: 'codeask-check' })),
    button(t('codeask.gave'), 'secondary', ctx.onHelp, undefined, { id: 'codeask-help' }),
  );
}
