// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Local storage for the settings and the optional history. Storage can be
// missing or full (private browsing, quota), so every call is guarded and the
// app keeps working without it.

import { type HistoryEntry, parseHistory, serializeHistory } from '../lib/history.ts';
import { type JournalEntry, parseJournal, serializeJournal } from '../lib/journal.ts';
import { parseSettings, serializeSettings, type Settings } from '../lib/settings.ts';

const SETTINGS_KEY = 'safetycatch-scam-checker.settings.v1';
const HISTORY_KEY = 'safetycatch-scam-checker.history.v1';
// Every key starts with the app's name: the web address is shared with the
// photo app and the website, whose keys start with their own names (APP-F1).
const JOURNAL_KEY = 'safetycatch-scam-checker.journal.v1';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the setting simply does not persist */
  }
}

export function loadSettings(): Settings {
  return parseSettings(read(SETTINGS_KEY));
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, serializeSettings(settings));
}

export function loadHistory(): HistoryEntry[] {
  return parseHistory(read(HISTORY_KEY));
}

export function saveHistory(list: readonly HistoryEntry[]): void {
  write(HISTORY_KEY, serializeHistory(list));
}

export function clearHistory(): void {
  write(HISTORY_KEY, null);
}

export function loadJournal(): JournalEntry[] {
  return parseJournal(read(JOURNAL_KEY));
}

export function saveJournal(list: readonly JournalEntry[]): boolean {
  write(JOURNAL_KEY, serializeJournal(list));
  return read(JOURNAL_KEY) !== null;
}

export function clearJournal(): void {
  write(JOURNAL_KEY, null);
}
