// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Parsing of what other apps share to SafetyCatch (Web Share Target), kept
// pure so it can be unit-tested. Two entry routes exist:
//
// 1. POST multipart (the route in the web app manifest). The service worker
//    reads the form, stores it in a private cache and redirects to
//    "./?share-target=1"; the page then reads that "stash". Nothing is put in
//    the address and nothing is sent to a server.
// 2. GET with "?title=...&text=...&url=..." in the address, for links made by
//    other tools and for tests.

/** The three text fields of a share. */
export interface SharedFields {
  title: string;
  text: string;
  url: string;
}

/** Form field names declared in the manifest's `share_target.params`. */
export const SHARE_FIELD = { title: 'title', text: 'text', url: 'url', files: 'image' } as const;

/** Query parameter the service worker adds after it stored a share. */
export const SHARE_FLAG = 'share-target';

/** Longest text taken from one shared field (the engine checks at most 100,000 characters anyway). */
export const MAX_SHARE_CHARS = 100_000;
/** At most this many shared pictures are scanned for QR codes. */
export const MAX_SHARE_FILES = 4;
/** Shared pictures larger than this are skipped. */
export const MAX_SHARE_FILE_BYTES = 25 * 1024 * 1024;
/** A stored share older than this is ignored and deleted. */
export const SHARE_STASH_MAX_AGE_MS = 10 * 60 * 1000;

/** How the app was opened. */
export type Launch =
  | { kind: 'none' }
  /** Shared text arrived in the address (`?text=...`). */
  | { kind: 'query'; fields: SharedFields }
  /** The service worker stored a share; read it from the stash. */
  | { kind: 'stash' }
  /** The service worker could not read the share. */
  | { kind: 'error' };

function cap(value: string): string {
  return value.length > MAX_SHARE_CHARS ? value.slice(0, MAX_SHARE_CHARS) : value;
}

/** Work out how the app was opened from the query string of its address. */
export function parseLaunch(search: string): Launch {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return { kind: 'none' };
  }
  if (params.has(SHARE_FLAG)) return params.get(SHARE_FLAG) === 'error' ? { kind: 'error' } : { kind: 'stash' };
  const fields: SharedFields = {
    title: cap(params.get(SHARE_FIELD.title) ?? ''),
    text: cap(params.get(SHARE_FIELD.text) ?? ''),
    url: cap(params.get(SHARE_FIELD.url) ?? ''),
  };
  if (fields.title.trim() === '' && fields.text.trim() === '' && fields.url.trim() === '') return { kind: 'none' };
  return { kind: 'query', fields };
}

/**
 * Join the shared fields into one text to check. Apps fill these fields in
 * different ways: Android has no separate link field, so the link usually
 * arrives inside `text`; browsers put the page title in `title`; some apps
 * repeat the same link in two fields. Repeats are removed.
 */
export function combineShare(fields: SharedFields): string {
  const title = fields.title.trim();
  const text = fields.text.trim();
  const url = fields.url.trim();
  const lines: string[] = [];
  if (title !== '' && title !== url && !text.includes(title)) lines.push(title);
  if (text !== '') lines.push(text);
  if (url !== '' && !text.includes(url)) lines.push(url);
  return cap(lines.join('\n'));
}

/** The part of a shared file the logic needs (matches `File`). */
export interface SharedFileLike {
  readonly type: string;
  readonly size: number;
}

/** Result of {@link collectShare}. */
export interface CollectedShare<F extends SharedFileLike> {
  fields: SharedFields;
  /** Accepted pictures, in the order they were shared. */
  files: F[];
  /** Files that were not pictures, were too large, or were over the limit. */
  skipped: number;
  /** Why they were skipped (the counts add up to `skipped`). */
  why: SkipReasons;
}

/** Why shared files were not checked. */
export interface SkipReasons {
  /** Pictures larger than {@link MAX_SHARE_FILE_BYTES}. */
  large: number;
  /** Files that are not pictures, or are empty. */
  other: number;
  /** Pictures after the first {@link MAX_SHARE_FILES}. */
  limit: number;
}

/**
 * Read the entries of a shared multipart form. Only pictures are kept (they
 * are scanned for QR codes); everything else is counted as skipped.
 */
export function collectShare<F extends SharedFileLike>(entries: Iterable<[string, string | F]>): CollectedShare<F> {
  const fields: SharedFields = { title: '', text: '', url: '' };
  const files: F[] = [];
  const why: SkipReasons = { large: 0, other: 0, limit: 0 };
  for (const [name, value] of entries) {
    if (typeof value === 'string') {
      if ((name === SHARE_FIELD.title || name === SHARE_FIELD.text || name === SHARE_FIELD.url) && fields[name] === '') fields[name] = cap(value);
      continue;
    }
    const isPicture = typeof value.type === 'string' && value.type.toLowerCase().startsWith('image/');
    if (!isPicture || !(value.size > 0)) why.other++;
    else if (value.size > MAX_SHARE_FILE_BYTES) why.large++;
    else if (files.length >= MAX_SHARE_FILES) why.limit++;
    else files.push(value);
  }
  return { fields, files, skipped: why.large + why.other + why.limit, why };
}

/** What the service worker stores next to the shared pictures. */
export interface ShareStashMeta {
  v: 1;
  /** When the share arrived (milliseconds since 1970). */
  at: number;
  fields: SharedFields;
  /** Number of stored pictures. */
  files: number;
  /** Number of shared files that were not stored. */
  skipped: number;
  /** Why they were not stored. All zero in a record written by an older version (reason unknown). */
  why: SkipReasons;
}

/** Build the record the service worker stores. */
export function makeStashMeta(share: CollectedShare<SharedFileLike>, now: number): ShareStashMeta {
  return { v: 1, at: now, fields: share.fields, files: share.files.length, skipped: share.skipped, why: { ...share.why } };
}

/**
 * Validate a stored share record read back by the page. Returns null when it
 * is malformed or too old (a stale share must never be checked by surprise).
 */
export function readStashMeta(value: unknown, now: number): ShareStashMeta | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const f = v['fields'];
  const at = v['at'];
  if (v['v'] !== 1 || typeof at !== 'number' || typeof f !== 'object' || f === null) return null;
  const fields = f as Record<string, unknown>;
  const { title, text, url } = fields;
  if (typeof title !== 'string' || typeof text !== 'string' || typeof url !== 'string') return null;
  const age = now - at;
  if (!Number.isFinite(age) || age < -60_000 || age > SHARE_STASH_MAX_AGE_MS) return null;
  const count = (n: unknown, max: number): number => (typeof n === 'number' && Number.isInteger(n) ? Math.min(Math.max(n, 0), max) : 0);
  const skipped = count(v['skipped'], 1000);
  const w = typeof v['why'] === 'object' && v['why'] !== null ? (v['why'] as Record<string, unknown>) : {};
  let why: SkipReasons = { large: count(w['large'], 1000), other: count(w['other'], 1000), limit: count(w['limit'], 1000) };
  // Reasons that do not add up to the count are not trusted: say "reason unknown" instead.
  if (why.large + why.other + why.limit !== skipped) why = { large: 0, other: 0, limit: 0 };
  return { v: 1, at, fields: { title: cap(title), text: cap(text), url: cap(url) }, files: count(v['files'], MAX_SHARE_FILES), skipped, why };
}
