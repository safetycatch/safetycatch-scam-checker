// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// Request policy of the service worker, kept pure so it can be unit-tested.
// The app never talks to any other server: every cross-origin request is
// refused, as a second layer behind the Content Security Policy. The only
// non-GET request it accepts is a share from another app, which it handles
// itself and never forwards.

/**
 * - `block`: refuse the request.
 * - `navigate`: answer with the app's page from the offline copy.
 * - `cache-first`: answer with the stored file (download it from the app's own
 *   site only if it is somehow missing).
 * - `share`: a share from another app; read it locally and redirect to the app.
 */
export type RequestDecision = 'block' | 'navigate' | 'cache-first' | 'share';

/** Last path segment of the share target declared in the manifest ("./share-target"). */
export const SHARE_ACTION = 'share-target';

/**
 * Decide what to do with a request.
 * @param url       request URL
 * @param scopeUrl  the service worker's scope (the folder the app is served from)
 * @param method    HTTP method
 * @param mode      `Request.mode`
 */
export function classifyRequest(url: string, scopeUrl: string, method: string, mode: string): RequestDecision {
  let u: URL;
  let scope: URL;
  try {
    u = new URL(url);
    scope = new URL(scopeUrl);
  } catch {
    return 'block';
  }
  if (u.origin !== scope.origin) return 'block';
  const verb = method.toUpperCase();
  const base = scope.pathname.replace(/\/+$/, '');
  if (verb === 'POST') return u.pathname === `${base}/${SHARE_ACTION}` ? 'share' : 'block';
  if (verb !== 'GET') return 'block';
  if (mode !== 'navigate') return 'cache-first';
  // The app itself is a single page. Any other file that is opened directly
  // (the licence notices) is served as that file.
  const page = u.pathname.startsWith(base) ? u.pathname.slice(base.length) : u.pathname;
  return page === '/' || page === '' || page === '/index.html' || page === `/${SHARE_ACTION}` ? 'navigate' : 'cache-first';
}

import { OCR_DIR, OCR_VERSION } from './ocr-plan.ts';

const CACHE_PREFIX = 'safetycatch-scam-checker-';
/** Private cache where a share waits until the page reads it. It is never part of the offline copy of the app. */
export const SHARE_CACHE = 'safetycatch-scam-checker-share-v1';
/** Cache keys (relative to the scope) used for a stored share. */
export const SHARE_META_KEY = '__share__/meta.json';

export function shareFileKey(index: number): string {
  return `__share__/file-${index}`;
}

export function cacheName(version: string): string {
  return `${CACHE_PREFIX}app-${version}`;
}

/**
 * Cache of the text reader's files (see ocr-plan.ts). It is filled only when a
 * person asks for a picture to be read, and it survives app updates, so the
 * several megabytes are downloaded once and not again with every new version.
 */
export function ocrCacheName(): string {
  return `${CACHE_PREFIX}ocr-${OCR_VERSION}`;
}

/** Is this address one of the text reader's files (inside the app's own `ocr/` folder)? */
export function isOcrAsset(url: string, scopeUrl: string): boolean {
  try {
    const u = new URL(url);
    const scope = new URL(scopeUrl);
    return u.origin === scope.origin && u.pathname.startsWith(`${scope.pathname.replace(/\/+$/, '')}/${OCR_DIR}/`);
  } catch {
    return false;
  }
}

/** Caches from older versions of this app (to delete on activation). The share stash and the current text reader are kept. */
export function staleCaches(keys: readonly string[], current: string): string[] {
  return keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== current && k !== SHARE_CACHE && k !== ocrCacheName());
}

/**
 * Requests for the install step that skip the browser's HTTP cache. GitHub
 * Pages sends max-age=600, and the entry files (app.js, index.html) keep their
 * names across releases, so a plain addAll could store the previous release's
 * entry file next to this release's chunks. `cache: 'reload'` always asks the
 * server (MDN Request.cache).
 */
export function freshRequests(files: readonly string[]): Request[] {
  return files.map((file) => new Request(file, { cache: 'reload' }));
}

/**
 * The app shares its web origin (safetycatch.github.io) with the photo app and
 * the website, and Cache Storage belongs to the origin, not to the app. Script
 * on another page of that origin could therefore overwrite a stored file. The
 * build records the SHA-256 of every file the service worker stores, and a
 * stored copy is served only when it still has that hash.
 * @param url      request address
 * @param scopeUrl the service worker's scope
 * @param table    path relative to the scope (no leading "./") -> lower-case hex SHA-256
 * @returns the expected hash, or null when the file is not one the build made
 */
export function expectedHash(url: string, scopeUrl: string, table: Readonly<Record<string, string>>): string | null {
  try {
    const u = new URL(url);
    const scope = new URL(scopeUrl);
    if (u.origin !== scope.origin) return null;
    const base = scope.pathname.endsWith('/') ? scope.pathname : `${scope.pathname}/`;
    if (!u.pathname.startsWith(base)) return null;
    let rel = decodeURIComponent(u.pathname.slice(base.length));
    if (rel === '') rel = 'index.html';
    return Object.hasOwn(table, rel) ? (table[rel] as string) : null;
  } catch {
    return null;
  }
}

/** Lower-case hex of a digest. */
export function toHex(digest: ArrayBuffer): string {
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Is a stored copy safe to serve? Files the build did not make (the share
 * stash) are not judged here; a file with a known hash must match it.
 */
export async function storedCopyMatches(body: ArrayBuffer, expected: string | null, digest: (data: ArrayBuffer) => Promise<ArrayBuffer>): Promise<boolean> {
  if (expected === null) return true;
  return toHex(await digest(body)) === expected;
}
