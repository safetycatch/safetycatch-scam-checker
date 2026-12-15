// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// "Already clicked, paid or gave a code?": an offline step-by-step guide for the
// moment after a scam worked. It is grouped by what happened, so a person in a
// hurry reads only their part. Reporting lines come from the dated table in
// lib/report-routes.ts: the person's country first, the others folded below.
// Nothing here is opened or sent by the app.

import type { MessageKey, Translator } from '../../lib/i18n/index.ts';
import { type CountryCode, countryName, routesFor, shownCountries } from '../../lib/report-routes.ts';
import { button, h, ltrText } from '../dom.ts';

export interface HelpContext {
  t: Translator;
  /** Interface language, for country names. */
  locale: string;
  /** Country to show lines for, or null when unknown (generic line first). */
  country: CountryCode | null;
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
  // 0.8: for the relative or friend who sees the scam while the person in it still believes it (arXiv 2611.24899:
  // relatives spotted the fraud in 74.4% of posts). Steps follow the New Zealand government's "Help others" page,
  // read on 16 Dec 2026: https://www.consumerprotection.govt.nz/general-help/scamwatch/scammed-take-action/help-others
  {
    id: 'help-others',
    title: 'help.othersTitle',
    steps: ['help.others1', 'help.others2', 'help.others3', 'help.others4', 'help.others5'],
  },
];

function countryLines(t: Translator, country: CountryCode, id?: string): HTMLElement {
  return h('ul', { class: 'bullets', ...(id ? { id } : {}), attrs: { 'data-country': country } },...routesFor(country).map((line) => h('li', { attrs: { 'data-kind': line.kind } }, ...ltrText(t(line.key)))));
}

/** "Report it": the person's country first, then a folded list of the other countries with lines. */
function reportCard(ctx: HelpContext): HTMLElement {
  const { t, country } = ctx;
  const card = h('section', { class: 'card', id: 'help-report' }, h('h2', { text: t('help.reportTitle') }), h('p', { text: t('help.report1') }));
  if (country) {
    card.append(h('h3', { id: 'report-country', text: t('report.for', { country: countryName(country, ctx.locale) }) }), countryLines(t, country, 'report-lines'));
  } else {
    card.append(h('ul', { class: 'bullets', id: 'report-lines' }, h('li', { text: t('report.other') })));
  }
  card.append(h('p', { class: 'hint', text: t('report.change') }));
  const others = shownCountries().filter((c) => c !== country);
  if (others.length > 0) {
    card.append(
      h(
        'details',
        { class: 'details', id: 'report-others' },
        h('summary', { text: t('report.others') }),
        ...others.flatMap((c) => [h('h3', { text: countryName(c, ctx.locale) }), countryLines(t, c)]),
      ),
    );
  }
  return card;
}

export function renderHelp(ctx: HelpContext): HTMLElement {
  const { t } = ctx;
  return h(
    'section',
    { class: 'view help' },
    h('h1', { id: 'view-title', attrs: { tabindex: '-1' }, text: t('help.title') }),
    h('p', { class: 'intro', text: t('help.intro') }),
    ...PARTS.map((part) => h('section', { class: 'card', id: part.id }, h('h2', { text: t(part.title) }), h('ol', { class: 'steps' }, ...part.steps.map((k) => h('li', null, ...ltrText(t(k))))))),
    reportCard(ctx),
    h('p', { class: 'hint', text: t('help.calm') }),
    button(t('help.back'), 'secondary', ctx.onBack, 'message', { id: 'help-back' }),
  );
}
