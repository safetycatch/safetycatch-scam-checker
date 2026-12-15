// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Where and when each line of report-routes.ts was read. Only the tests and the
// build read this file, so the app itself names no web address. A line ships
// only with a 'verified' record here: read on the live official page on
// `checkedOn`. The build fails when a record is older than MAX_AGE_DAYS.

import type { MessageKey } from './i18n/index.ts';
import { allLines, type CountryCode, ROUTE_COUNTRIES } from './report-routes.ts';

interface Source {
  readonly key: MessageKey;
  /** The official page the line was read on. */
  readonly source: string;
  /** Day the line was read there, YYYY-MM-DD. */
  readonly checkedOn: string;
  /** 'verified': read on the live official page. 'archive' or 'summary' never ship. */
  readonly status: 'verified' | 'archive' | 'summary';
}

/** A record older than this many days fails the tests and the build. */
export const MAX_AGE_DAYS = 365;

/** Hosts a source may be on: government, police and the bodies they name. */
export const OFFICIAL_HOSTS: readonly string[] = [
  'stopscamsuk.org.uk',
  'www.gov.uk',
  'consumer.ftc.gov',
  'www.ic3.gov',
  'antifraudcentre-centreantifraude.ca',
  'www.getcybersafe.gc.ca',
  'www.afp.gov.au',
  'www.idcare.org',
  'www.dia.govt.nz',
  'www.sfo.govt.nz',
  'www.pmindia.gov.in',
];

const SOURCES: Readonly<Record<CountryCode, readonly Source[]>> = {
  GB: [
    { key: 'report.gb.159', source: 'https://stopscamsuk.org.uk/159', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.gb.police', source: 'https://www.gov.uk/government/news/report-fraud-new-service-from-city-of-london-police', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.text7726', source: 'https://www.gov.uk/report-suspicious-emails-websites-phishing', checkedOn: '2026-12-16', status: 'verified' },
  ],
  US: [
    { key: 'report.us.ftc', source: 'https://consumer.ftc.gov/articles/how-recognize-and-report-spam-text-messages', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.us.ic3', source: 'https://www.ic3.gov/', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.text7726', source: 'https://consumer.ftc.gov/articles/how-recognize-and-report-spam-text-messages', checkedOn: '2026-12-16', status: 'verified' },
  ],
  CA: [
    { key: 'report.ca.police', source: 'https://antifraudcentre-centreantifraude.ca/scams-fraudes/victim-victime-eng.htm', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.ca.cafc', source: 'https://antifraudcentre-centreantifraude.ca/report-signalez-eng.htm', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.text7726', source: 'https://www.getcybersafe.gc.ca/en/blogs/reporting-spam-text-messages-7726', checkedOn: '2026-12-16', status: 'verified' },
  ],
  AU: [
    { key: 'report.au.cyber', source: 'https://www.afp.gov.au/crimes/cybercrime', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.au.idcare', source: 'https://www.idcare.org/', checkedOn: '2026-12-16', status: 'verified' },
  ],
  NZ: [
    { key: 'report.nz.netsafe', source: 'https://www.sfo.govt.nz/report/report-a-concern', checkedOn: '2026-12-16', status: 'verified' },
    { key: 'report.text7726', source: 'https://www.dia.govt.nz/Spam-Report-TXT-Spam', checkedOn: '2026-12-16', status: 'verified' },
  ],
  IN: [
    // Read live on 2026-12-12 (round-2 research); Indian government sites refused automated reads on 2026-12-16.
    { key: 'report.in.1930', source: 'https://www.pmindia.gov.in/en/news_updates/pms-address-in-the-115th-episode-of-mann-ki-baat/', checkedOn: '2026-12-12', status: 'verified' },
  ],
};

export interface SourcedLine {
  country: CountryCode;
  key: MessageKey;
  source: Source | undefined;
}

/** Every shown line with its record (undefined when it has none). */
export function sourcedLines(): SourcedLine[] {
  return allLines().map(({ country, line }) => ({ country, key: line.key, source: SOURCES[country].find((s) => s.key === line.key) }));
}

/** Records nothing in the app shows (left behind after a line was removed). */
export function orphanSources(): string[] {
  const shown = new Set(allLines().map(({ country, line }) => `${country} ${line.key}`));
  return ROUTE_COUNTRIES.flatMap((c) => SOURCES[c].map((s) => `${c} ${s.key}`)).filter((k) => !shown.has(k));
}

/** Shown lines that may not ship on `today`: no record, not verified, a bad date, or read more than MAX_AGE_DAYS ago. */
export function blockedLines(today: Date): string[] {
  const limit = today.getTime() - MAX_AGE_DAYS * 86_400_000;
  return sourcedLines()
    .filter(({ source }) => {
      if (!source || source.status !== 'verified' || !/^\d{4}-\d{2}-\d{2}$/.test(source.checkedOn)) return true;
      const at = Date.parse(`${source.checkedOn}T00:00:00Z`);
      return Number.isNaN(at) || at < limit;
    })
    .map(({ country, key, source }) => `${country} ${key} (${source ? `${source.status}, ${source.checkedOn}` : 'no source'})`);
}
