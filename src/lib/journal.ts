// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// "Was this result wrong?" journal (round 5, innov-03).
//
// A person who thinks a result is wrong can keep a private note of it on this
// phone. The note holds the verdict that was shown, what the person says it
// really is, the kind of check, and a REDACTED copy of the text: numbers of 4 or
// more digits, link paths, e-mail addresses, secrets and names after greetings
// are removed before anything is stored. Nothing is sent anywhere. The person
// can later read the whole export and then copy or share it themselves.
//
// The journal never changes how the app judges anything. A scammer on the
// phone could coach a victim to press "not a scam", so the notes are data for
// people to look at, never an automatic threshold.
//
// This module is pure (no DOM, no storage, no network) so it can be tested in
// Node. The engine's secret scanner is passed in, because the engine runs only
// in the background worker.

import type { CheckKind } from './check.ts';
import type { DisplayLevel } from './open-policy.ts';

/** Newest notes kept. */
export const JOURNAL_MAX = 50;
/** Largest stored journal, in characters of its JSON form. */
export const JOURNAL_BYTES = 50_000;
/** Longest redacted text kept per note. */
export const JOURNAL_TEXT_MAX = 2_000;

/** What the person says the thing really is. */
export type JournalSays = 'scam' | 'not-scam';

/** One note. */
export interface JournalEntry {
  /** When the note was saved (milliseconds since 1970). */
  at: number;
  kind: CheckKind;
  /** The verdict the app showed. */
  shown: DisplayLevel;
  says: JournalSays;
  /** The checked text after {@link redactForReport}. */
  text: string;
  /** Version of the app that showed the verdict. */
  app: string;
}

/** The part of the engine's secret scanner this module needs. */
export type SecretRedactor = (text: string) => { redacted: string };

const KINDS: readonly string[] = ['message', 'link', 'qr', 'number'];
const LEVELS: readonly string[] = ['safe', 'low', 'medium', 'high', 'critical', 'unknown'];
const SAYS: readonly string[] = ['scam', 'not-scam'];

// Links with a scheme, cut to scheme://host. Userinfo ("user:pass@") is dropped too.
const SCHEME_LINK = /\b([a-z][a-z0-9+.-]{1,15}):\/\/(?:[^\s/?#@]*@)?([^\s/?#:]+)(?::\d+)?[^\s]*/giu;
// Bare host names followed by a path ("example.com/abc"): keep the host only.
const BARE_LINK = /\b((?:[a-z0-9-]+\.)+[a-z]{2,24})(?:[/?#][^\s]*)/giu;
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
// Payment handles without a dot after the @ ("ravi.k@okaxis", UPI style).
const HANDLE = /[\p{L}\p{N}._-]{2,}@[\p{L}][\p{L}\p{N}]{1,30}(?![\p{L}\p{N}.@])/gu;
// Userinfo in a link ("https://user:pass@host"): dropped before anything else.
const USERINFO = /\b([a-z][a-z0-9+.-]{1,15}:\/\/)[^\s/?#@]*@/giu;
// A run of digits (any script) with spaces, dots, commas (also the Arabic
// comma, thousands and decimal signs), dashes, minus signs, slashes,
// underscores, brackets, colons, bars, tildes or middle dots between them.
const DIGIT_RUN = /\p{Nd}(?:[\s().,\/_\u2010-\u2015\-\u2212\u060C\u066B\u066C\u00B7\u2022|:~]{0,3}\p{Nd})*/gu;
// A word that mixes letters and 6 or more digits ("98a76b54c32"): an identifier.
const MIXED_ID = /\b(?=(?:[\p{L}_]*\p{Nd}){6})[\p{L}\p{Nd}_]{6,}\b/gu;
// A code made of letters and digits, maybe in dashed or slashed groups, with 4
// or more digits in all ("AB12-CD34-EF56", "ABC12DEF34").
const GROUPED_ID = /\b(?=[\p{L}\p{Nd}_\/-]*\p{L})(?=(?:[\p{L}_\/-]*\p{Nd}){4})[\p{L}\p{Nd}][\p{L}\p{Nd}_\/-]{3,}[\p{L}\p{Nd}]\b/gu;
// Telegram/Instagram style "@name".
const AT_HANDLE = /(?<![\p{L}\p{N}._%+-])@[A-Za-z0-9_]{3,32}\b/gu;
// Best effort street addresses and UK-style postcodes.
const STREET = /\b\p{Nd}{1,5}[A-Za-z]?\s+(?:\p{Lu}[\p{L}'’-]*\s+){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Boulevard|Blvd|Way|Close|Court|Ct|Place|Pl|Square|Sq|Terrace|Crescent|Highway|Hwy|Marg|Nagar|Calle|Rua|Avenida|Rue|Straße|Strasse|Jalan|Jl\.?)\b\.?/gu;
// Street word first, house number after ("Rua das Flores, 120", "Jl. Sudirman No. 5").
const STREET_FIRST = /\b(?:Rua|Avenida|Av\.|Calle|Carrera|Rue|Avenue|Jalan|Jl\.|Gang|Via)\s+[^\n,;]{1,40}?(?:,\s*|\s+(?:No\.?|Nº|n[º°]\.?)\s*|\s+)\p{Nd}{1,5}\b/gu;
const POSTCODE = /\b[A-Z]{1,2}\p{Nd}[A-Z\p{Nd}]?\s*\p{Nd}[A-Z]{2}\b/gu;

/** "mr" -> "[Mm][Rr]": titles are matched in any letter case without the
 * whole pattern being case-insensitive (that would make \p{Lu} match lower case). */
function anyCase(word: string): string {
  return [...word].map((c) => (c.toLowerCase() !== c.toUpperCase() ? '[' + c.toUpperCase() + c.toLowerCase() + ']' : c)).join('');
}
// Titles in English, Spanish, French, Portuguese, Indonesian and Hindi
// transliteration, any letter case. Longer ones first.
const TITLES = ['mrs', 'mr', 'ms', 'miss', 'mx', 'dr', 'prof', 'sir', 'madam', 'mme', 'mlle', 'me', 'm', 'sra', 'srta', 'sr', 'dña', 'dª', 'don', 'doña', 'shri', 'smt', 'bapak', 'ibu', 'pak', 'bu'];
const TITLE_WORD = '(?:' + TITLES.map(anyCase).join('|') + ')';
// A title inside a name run: an optional dot, then optional space ("Mr.John", "M. Laurent").
const TITLE = TITLE_WORD + '(?:\\.\\s*|\\s+)';
// Particles inside names ("de la Cruz", "van Dijk", "bin Ahmad").
const PARTICLE = '(?:de|del|da|das|do|dos|di|la|le|van|von|der|den|bin|binti|al|el)';
// One name word: a capitalised (or all-capital) word, or an initial when
// another name word follows ("Ravi K. Sharma").
const NAME_WORD = "(?:\\p{Lu}\\.(?=\\s*\\p{Lu})|\\p{Lu}[\\p{L}\\p{M}'’-]*)";
const NAME_RUN = '(?:' + TITLE + ')?(?:' + PARTICLE + '\\s+)*' + NAME_WORD + '(?:(?:[ \\t]+|(?<=\\.))(?:' + PARTICLE + '[ \\t]+)*' + NAME_WORD + '){0,3}';
// Greetings and self-introductions in the app's languages written in Latin
// script, and sign-offs (only with their comma, so "Best Buy" stays).
const LEAD = [
  'Dear', 'Hi', 'Hello', 'Hey', 'Hiya', 'Good (?:morning|afternoon|evening)', 'This is', 'My name is', 'I am', "I'm", 'From:', 'Attn:?',
  'Thanks,', 'Thank you,', 'Regards,', 'Best regards,', 'Kind regards,', 'Best,', 'Sincerely,', 'Cheers,', 'Yours,',
  'Hola', 'Estimad[oa]', 'Querid[oa]', 'Señor[a]?', 'Soy', 'Me llamo', 'Mi nombre es', 'Atentamente,', 'Saludos,', 'Gracias,',
  'Bonjour', 'Bonsoir', 'Salut', 'Cher', 'Chère', 'Madame', 'Monsieur', 'Je suis', "Je m'appelle", 'Je m’appelle', 'Cordialement,', 'Merci,',
  'Olá', 'Oi', 'Prezad[oa]', 'Caro', 'Cara', 'Meu nome é', 'Sou', 'Atenciosamente,', 'Obrigad[oa],',
  'Halo', 'Hai', 'Saya', 'Nama saya', 'Salam', 'Hormat saya,', 'Terima kasih,',
  'Namaste',
];
/** "Soy" -> "[Ss]oy": a greeting may start a sentence or not. */
function firstAnyCase(lead: string): string {
  const c = lead.charAt(0);
  return c.toLowerCase() !== c.toUpperCase() ? '[' + c.toUpperCase() + c.toLowerCase() + ']' + lead.slice(1) : lead;
}
// Best effort names: the capitalised words after a greeting, introduction,
// sign-off or title. Lower-case names are not found.
const NAME_AFTER = new RegExp('(?<![\\p{L}\\p{N}])(' + LEAD.map(firstAnyCase).join('|') + '|' + TITLE_WORD + '\\.?)(,?[ \\t]+|,?[ \\t]*\\n[ \\t]*|(?<=\\.))' + NAME_RUN, 'gu');
// Greetings and introductions in scripts without capital letters (Hindi, Urdu,
// Arabic): an honorific is skipped, then the next one or two words are taken.
const HONORIFIC_UNCASED = '(?:(?:श्रीमती|श्रीमान|श्री|सुश्री|डॉ\\.?|डॉक्टर|जनाब|جناب|محترمہ|محترم|السيدة|السيد|الأستاذة|الأستاذ|الدكتور|د\\.)\\s+)?';
const NAME_AFTER_UNCASED = new RegExp('(प्रिय|नमस्ते|नमस्कार|श्रीमती|श्री|सुश्री|आदरणीय|मेरा नाम|मैं|عزيزي|عزيزتي|السيد|السيدة|الأستاذ|مرحبا|محترم|محترمہ|جناب|السلام علیکم|السلام عليكم|میرا نام|اسمي|أنا|شکریہ|شكرا)(\\s+)' + HONORIFIC_UNCASED + '[\\p{L}\\p{M}]+(?:[ \\t]+[\\p{L}\\p{M}]+)?', 'gu');

function countDigits(s: string): number {
  let n = 0;
  for (const ch of s) if (/\p{Nd}/u.test(ch)) n++;
  return n;
}

/**
 * Remove what could identify a person or open an account from a text before it
 * is kept or shared. Order matters: secrets first (the engine's scanner on the
 * raw text), then links, e-mail addresses, numbers and names.
 */
export function redactForReport(text: string, redactSecrets: SecretRedactor): string {
  let out = String(text).slice(0, JOURNAL_TEXT_MAX * 2).replace(USERINFO, '$1');
  try {
    out = redactSecrets(out).redacted;
  } catch {
    out = '[REDACTED:unscanned]';
  }
  out = out.replace(SCHEME_LINK, (_m, scheme: string, host: string) => `${scheme.toLowerCase()}://${host.toLowerCase()}`);
  out = out.replace(BARE_LINK, (_m, host: string) => host.toLowerCase());
  out = out.replace(EMAIL, '[e-mail]');
  out = out.replace(HANDLE, '[handle]');
  out = out.replace(AT_HANDLE, '[handle]');
  out = out.replace(STREET, '[address]');
  out = out.replace(STREET_FIRST, '[address]');
  out = out.replace(POSTCODE, '[postcode]');
  out = out.replace(MIXED_ID, '[number]');
  out = out.replace(GROUPED_ID, '[number]');
  out = out.replace(DIGIT_RUN, (run) => (countDigits(run) >= 4 ? '[number]' : run));
  out = out.replace(NAME_AFTER, (_m, greeting: string, space: string) => `${greeting}${space}[name]`);
  out = out.replace(NAME_AFTER_UNCASED, (_m, greeting: string, space: string) => `${greeting}${space}[name]`);
  // Once more: a link whose host was a number ("http://0000 000//https://...")
  // only becomes one piece after the numbers are masked.
  out = out.replace(SCHEME_LINK, (_m, scheme: string, host: string) => `${scheme.toLowerCase()}://${host.toLowerCase()}`);
  return out.slice(0, JOURNAL_TEXT_MAX);
}

/**
 * Add a note at the front. The oldest notes are dropped to keep at most
 * {@link JOURNAL_MAX} notes and {@link JOURNAL_BYTES} characters. Returns a new list.
 */
export function addJournalEntry(list: readonly JournalEntry[], entry: JournalEntry): JournalEntry[] {
  const out = [entry, ...list].slice(0, JOURNAL_MAX);
  while (out.length > 1 && JSON.stringify(out).length > JOURNAL_BYTES) out.pop();
  return out;
}

function isEntry(value: unknown): value is JournalEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['at'] === 'number' &&
    Number.isFinite(v['at']) &&
    typeof v['kind'] === 'string' &&
    KINDS.includes(v['kind']) &&
    typeof v['shown'] === 'string' &&
    LEVELS.includes(v['shown']) &&
    typeof v['says'] === 'string' &&
    SAYS.includes(v['says']) &&
    typeof v['text'] === 'string' &&
    typeof v['app'] === 'string'
  );
}

/**
 * Read a stored journal. Storage is shared with other pages of the same web
 * address and can be changed by them, so anything malformed is dropped and
 * every text is cut to its limit.
 */
export function parseJournal(json: string | null | undefined): JournalEntry[] {
  if (typeof json !== 'string' || json.length === 0 || json.length > JOURNAL_BYTES * 2) return [];
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: JournalEntry[] = [];
  for (const item of data) {
    if (!isEntry(item)) continue;
    out.push({ at: item.at, kind: item.kind, shown: item.shown, says: item.says, text: item.text.slice(0, JOURNAL_TEXT_MAX), app: item.app.slice(0, 20) });
    if (out.length >= JOURNAL_MAX) break;
  }
  return out;
}

/** Text form for storage. */
export function serializeJournal(list: readonly JournalEntry[]): string {
  return JSON.stringify(list.slice(0, JOURNAL_MAX));
}

/**
 * The export the person reads in full before copying or sharing it. Plain
 * text, one block per note, newest first. It holds nothing that is not in the
 * stored notes.
 */
export function journalExport(list: readonly JournalEntry[]): string {
  const blocks = list.map((e) =>
    [`date: ${new Date(e.at).toISOString().slice(0, 10)}`, `app: ${e.app}`, `kind: ${e.kind}`, `shown: ${e.shown}`, `person says: ${e.says}`, 'text:', e.text].join('\n'),
  );
  return [`SafetyCatch Mobile: notes on results that seemed wrong (${list.length})`, ...blocks].join('\n\n---\n\n');
}
