// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// The shared colour tokens are a byte-identical copy of the suite's
// design/safetycatch-tokens.css. The lock file next to the copy records its
// SHA-256, so a copy edited by hand fails here even in CI, where the suite is
// not checked out. When the suite sits next to this repository (the local
// workspace), the copy must also equal the suite's file.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const copy = readFileSync(path.join(ROOT, 'src', 'app', 'safetycatch-tokens.css'));
const lock = JSON.parse(readFileSync(path.join(ROOT, 'src', 'app', 'safetycatch-tokens.lock.json'), 'utf8')) as { source: string; sha256: string };
const SUITE = path.join(ROOT, '..', 'design', 'safetycatch-tokens.css');

test('the tokens copy matches the SHA-256 in its lock file', () => {
  assert.equal(lock.source, 'safetycatch/design/safetycatch-tokens.css');
  assert.equal(createHash('sha256').update(copy).digest('hex'), lock.sha256, 'run the suite\'s design/sync-tokens.ts --write instead of editing the copy');
});

test('the tokens copy is identical to the suite file when the suite is next to this repository', { skip: existsSync(SUITE) ? false : 'suite not checked out next to this repository' }, () => {
  assert.ok(readFileSync(SUITE).equals(copy), 'copy differs from design/safetycatch-tokens.css: run design/sync-tokens.ts --write');
});

test('the style sheet loads the copy first and maps its colours onto it', () => {
  const css = readFileSync(path.join(ROOT, 'src', 'app', 'styles.css'), 'utf8');
  const firstRule = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.ok(firstRule.startsWith('@import "./safetycatch-tokens.css";'), 'the import must come before any rule');
  const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.doesNotMatch(root, /#[0-9a-fA-F]{3,8}\b/, 'no hand-copied colour values in :root');
  assert.doesNotMatch(css, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root/, 'dark values come from the tokens file');
});

