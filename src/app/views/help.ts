// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// "Already clicked, paid or gave a code?": an offline step-by-step guide for the
// moment after a scam worked. It is grouped by what happened, so a person in a
// hurry reads only their part. Reporting lines are limited to official numbers
// and sites that the guide names with their country; nothing here is opened or
// sent by the app.

import type { MessageKey, Translator } from '../../lib/i18n/index.ts';
import { button, h } from '../dom.ts';

export interface HelpContext {
  t: Translator;
  onBack: () => void;
}

interface Part {
  id: string;
  title: MessageKey;
  steps: readonly MessageKey[];
}

const PARTS: readonly Part[] = [
  { id: 'help-paid', title: 'help.paidTitle', steps: ['help.paid1', 'help.paid2', 'help.paid3'] },
  { id: 'help-code', title: 'help.codeTitle', steps: ['help.code1', 'help.code2', 'help.code3'] },
  // 0.4: a code typed into a page or read out for someone (wallet, WhatsApp linking, account sign-in, SIM).
  // 0.6: after a WhatsApp registration code is passed on, the other phone is the main device, not a linked one; the
  // only way back is to register again with the SMS code (WhatsApp help, third audit).
  { id: 'help-relay', title: 'help.relayTitle', steps: ['help.relay1', 'help.relay2b', 'help.relay2', 'help.relay3', 'help.relay4'] },
  { id: 'help-app', title: 'help.appTitle', steps: ['help.app1', 'help.app2', 'help.app3'] },
];

/** Official reporting channels (UK: Stop Scams UK 159 and the 7726 text service; India: I4C; US: FTC and FBI IC3; Australia: Scamwatch). */
const REPORT_LINES: readonly MessageKey[] = ['help.reportUk', 'help.reportIn', 'help.reportUs', 'help.reportAu', 'help.reportOther'];

export function renderHelp(ctx: HelpContext): HTMLElement {
  const { t } = ctx;
  return h(
    'section',
    { class: 'view help' },
    h('h1', { id: 'view-title', attrs: { tabindex: '-1' }, text: t('help.title') }),
    h('p', { class: 'intro', text: t('help.intro') }),
    ...PARTS.map((part) => h('section', { class: 'card', id: part.id }, h('h2', { text: t(part.title) }), h('ol', { class: 'steps' }, ...part.steps.map((k) => h('li', { text: t(k) }))))),
    h(
      'section',
      { class: 'card', id: 'help-report' },
      h('h2', { text: t('help.reportTitle') }),
      h('p', { text: t('help.report1') }),
      h('ul', { class: 'bullets' }, ...REPORT_LINES.map((k) => h('li', { text: t(k) }))),
    ),
    h('p', { class: 'hint', text: t('help.calm') }),
    button(t('help.back'), 'secondary', ctx.onBack, 'message', { id: 'help-back' }),
  );
}
