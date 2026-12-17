// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

/** Copy text to the clipboard. False when the browser refuses (no permission, not focused). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
