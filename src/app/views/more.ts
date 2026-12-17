// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// "More": language, the optional history, how to install, privacy, limits.

import type { HistoryEntry } from '../../lib/history.ts';
import { LOCALES, type MessageKey, type Translator } from '../../lib/i18n/index.ts';
import { countryName, shownCountries } from '../../lib/report-routes.ts';
import { journalExport, type JournalEntry } from '../../lib/journal.ts';
import { copyText } from '../clipboard.ts';
import { button, h, svgIcon } from '../dom.ts';

export interface MoreContext {
  t: Translator;
  /** Language in use. */
  locale: string;
  /** The saved choice, or null when following the device. */
  localeChoice: string | null;
  onLocale: (choice: string | null) => void;
  /** Saved country for the reporting lines ('other' for none of them), or null when following the device. */
  countryChoice: string | null;
  onCountry: (choice: string | null) => void;
  historyOn: boolean;
  history: readonly HistoryEntry[];
  onHistoryToggle: (on: boolean) => void;
  onHistoryClear: () => void;
  /** Notes kept with "Was this result wrong?" (newest first). */
  journal: readonly JournalEntry[];
  onJournalClear: () => void;
  /** Say something to screen-reader users and show it briefly. */
  announce: (text: string) => void;
  /** True when the browser offered to install the app. */
  canInstall: boolean;
  onInstall: () => void;
  installed: boolean;
  offlineReady: boolean;
  updateReady: boolean;
  onUpdate: () => void;
  version: string;
  engineVersion: string;
}

const KIND_KEY: Readonly<Record<HistoryEntry['kind'], MessageKey>> = { message: 'history.message', link: 'history.link', qr: 'history.qr', number: 'history.number' };

/**
 * Notes on results that seemed wrong. The export is shown in full first; only
 * then can it be copied or shared, by the person, with any app they choose.
 */
function journalCard(ctx: MoreContext): HTMLElement {
  const { t } = ctx;
  const card = h('section', { class: 'card', attrs: { id: 'journal' } }, h('h2', { text: t('journal.title') }));
  if (ctx.journal.length === 0) {
    card.append(h('p', { class: 'hint', id: 'journal-empty', text: t('journal.empty') }));
    return card;
  }
  card.append(h('p', { id: 'journal-count', text: t('journal.count', { count: ctx.journal.length }) }), h('p', { class: 'hint', text: t('journal.limit') }));
  const preview = h('div', { class: 'journal-preview', attrs: { hidden: true } });
  const show = button(t('journal.preview'), 'secondary', () => {
    // Editable: the person can delete a name or address the redaction missed;
    // Copy and Share send exactly what the box holds.
    const text = journalExport(ctx.journal);
    const area = h('textarea', { class: 'share-text ltr', attrs: { id: 'journal-text', rows: '12', spellcheck: 'false', dir: 'ltr', 'aria-label': t('journal.title') } });
    area.value = text;
    const copy = button(t('journal.copy'), 'secondary', () => {
      void copyText(area.value).then((ok) => ctx.announce(t(ok ? 'journal.copied' : 'result.copyFailed')));
    }, 'copy', { id: 'journal-copy' });
    const share = button(t('journal.share'), 'secondary', () => {
      if (typeof navigator.share !== 'function') {
        area.focus();
        area.select();
        return;
      }
      void navigator.share({ text: area.value }).catch(() => undefined);
    }, 'share', { id: 'journal-share' });
    preview.replaceChildren(h('p', { class: 'hint', text: t('journal.previewHint') }), area, h('div', { class: 'actions' }, copy, share));
    preview.hidden = false;
    show.hidden = true;
    area.focus();
  }, undefined, { id: 'journal-preview' });
  card.append(show, preview, button(t('journal.clear'), 'quiet', ctx.onJournalClear, undefined, { id: 'journal-clear' }));
  return card;
}

function steps(t: Translator, keys: readonly MessageKey[]): HTMLElement {
  return h('ol', { class: 'steps' }, ...keys.map((k) => h('li', { text: t(k) })));
}

function bullets(t: Translator, keys: readonly MessageKey[]): HTMLElement {
  return h('ul', { class: 'bullets' }, ...keys.map((k) => h('li', { text: t(k) })));
}

function historyList(ctx: MoreContext): HTMLElement {
  const { t } = ctx;
  if (ctx.history.length === 0) return h('p', { class: 'hint', id: 'history-empty', text: t('more.historyEmpty') });
  let when: Intl.DateTimeFormat | null = null;
  try {
    when = new Intl.DateTimeFormat(ctx.locale, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    when = null;
  }
  const list = h('ul', { class: 'history', id: 'history-list' });
  for (const entry of ctx.history) {
    const label = entry.label ? h('bdi', { class: 'ltr history-label', text: entry.label }) : null;
    list.append(
      h(
        'li',
        { class: `history-item level-${entry.level}` },
        svgIcon(entry.level),
        h(
          'div',
          null,
          h('p', { class: 'history-main' }, h('span', { text: `${t(KIND_KEY[entry.kind])}: ${t(`level.${entry.level}`)}` })),
          label ? h('p', null, label) : null,
          h('p', { class: 'history-time', text: when ? when.format(new Date(entry.at)) : new Date(entry.at).toISOString() }),
        ),
      ),
    );
  }
  return list;
}

export function renderMore(ctx: MoreContext): HTMLElement {
  const { t } = ctx;

  // Language picker.
  const select = h('select', { id: 'language', class: 'input' });
  select.append(h('option', { attrs: { value: '' }, text: t('more.languageAuto') }));
  for (const info of LOCALES) select.append(h('option', { attrs: { value: info.code, lang: info.code }, text: info.name }));
  select.value = ctx.localeChoice ?? '';
  select.addEventListener('change', () => ctx.onLocale(select.value === '' ? null : select.value));

  // Country for "Report it". Names come from the browser in the interface language.
  const country = h('select', { id: 'country', class: 'input' });
  country.append(h('option', { attrs: { value: '' }, text: t('more.countryAuto') }));
  for (const code of shownCountries()) country.append(h('option', { attrs: { value: code }, text: countryName(code, ctx.locale) }));
  country.append(h('option', { attrs: { value: 'other' }, text: t('more.countryOther') }));
  country.value = ctx.countryChoice ?? '';
  country.addEventListener('change', () => ctx.onCountry(country.value === '' ? null : country.value));

  // History.
  const toggle = h('input', { id: 'history-toggle', attrs: { type: 'checkbox' } });
  toggle.checked = ctx.historyOn;
  toggle.addEventListener('change', () => ctx.onHistoryToggle(toggle.checked));

  const install = h('section', { class: 'card' }, h('h2', { text: t('more.install') }));
  if (ctx.installed) install.append(h('p', { class: 'ok', text: t('more.installed') }));
  else if (ctx.canInstall) install.append(button(t('more.installButton'), 'primary', ctx.onInstall, undefined, { id: 'install-button' }));
  install.append(
    h('h3', { text: t('more.android') }),
    steps(t, ['more.android1', 'more.android2', 'more.android3']),
    h('h3', { text: t('more.ios') }),
    steps(t, ['more.ios1', 'more.ios2']),
    h('p', { class: 'hint', text: t('more.ios3') }),
  );

  const about = h(
    'section',
    { class: 'card' },
    h('h2', { text: t('more.about') }),
    h('p', { id: 'about-version', text: t('more.version', { version: ctx.version, engine: ctx.engineVersion }) }),
    h('p', { id: 'offline-state', text: t(ctx.offlineReady ? 'more.offlineReady' : 'more.offlineNotReady') }),
    h('p', { text: t('more.license') }),
    // A file of this app itself, stored for offline use like everything else.
    h('p', null, h('a', { class: 'text-link', attrs: { href: './licenses.txt', target: '_blank', rel: 'noopener' }, text: t('more.licenses') })),
  );
  if (ctx.updateReady) about.append(h('p', { class: 'notice', text: t('more.update') }), button(t('more.updateButton'), 'primary', ctx.onUpdate, undefined, { id: 'update-button' }));

  return h(
    'section',
    { class: 'view more' },
    h('h1', { id: 'view-title', attrs: { tabindex: '-1' }, text: t('more.title') }),
    h('section', { class: 'card' }, h('h2', null, h('label', { attrs: { for: 'language' }, text: t('more.language') })), select, h('p', { class: 'hint', text: t('more.reviewNote') })),
    h('section', { class: 'card' }, h('h2', null, h('label', { attrs: { for: 'country' }, text: t('more.country') })), country, h('p', { class: 'hint', text: t('more.countryHint') })),
    h(
      'section',
      { class: 'card' },
      h('h2', { text: t('more.history') }),
      h('label', { class: 'check-row', attrs: { for: 'history-toggle' } }, toggle, h('span', { text: t('more.historyToggle') })),
      h('p', { class: 'hint', text: t('more.historyHint') }),
      ctx.historyOn ? historyList(ctx) : null,
      ctx.historyOn && ctx.history.length > 0 ? button(t('more.historyClear'), 'secondary', ctx.onHistoryClear, undefined, { id: 'history-clear' }) : null,
    ),
    journalCard(ctx),
    install,
    h('section', { class: 'card' }, h('h2', { text: t('more.privacy') }), bullets(t, ['more.privacy1', 'more.privacy2', 'more.privacy3'])),
    h('section', { class: 'card' }, h('h2', { text: t('more.limits') }), bullets(t, ['more.limits1', 'more.limits2', 'more.limits3', 'more.limits4'])),
    about,
  );
}
