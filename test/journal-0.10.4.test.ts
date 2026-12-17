// Copyright 2026 The SafetyCatch Authors
// SPDX-License-Identifier: Apache-2.0

// 0.10.4 (round 5, second revalidation): the journal redaction bypasses the
// reviewer found after 0.10.2, plus new cases in all 8 app languages. Names and
// numbers are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scanSecrets } from 'safetycatch-engine';
import { redactForReport } from '../src/lib/journal.ts';

const redact = (text: string): string => redactForReport(text, (t) => scanSecrets(t));

/** Each case: input, the words that must be gone, and the text that must stay. */
const LEAKS: [string, RegExp, string][] = [
  // Titles: French/Portuguese, any letter case, with or without a dot or space.
  ['Bonjour M. Laurent Girard, votre colis', /Laurent|Girard/, 'votre colis'],
  ['Cher M. Jean-Luc Picard', /Jean|Luc|Picard/, 'Cher'],
  ['Dear Mr.John Smith', /John|Smith/, 'Dear'],
  ['Hello MRS. ANNA BELL', /ANNA|BELL/, 'Hello'],
  ['Dear DR. Raj Mehta', /Raj|Mehta/, 'Dear'],
  ['Madame Mme Claire Dubois', /Claire|Dubois/, 'Madame'],
  ['Prezada Dª Maria Souza', /Maria|Souza/, 'Prezada'],
  // An initial continues a name, and particles stay inside it.
  ['Hi Ravi K. Sharma, pay now', /Ravi|Sharma/, 'pay now'],
  ['Estimada Sra. de la Cruz', /Cruz/, 'Estimada'],
  ['Halo Bapak Ahmad bin Yusuf', /Ahmad|Yusuf/, 'Halo'],
  // Honorifics in Hindi, Urdu and Arabic are skipped before the name is taken.
  ['प्रिय श्री अमित कुमार', /अमित|कुमार/, 'प्रिय'],
  ['प्रिय श्रीमती सीता देवी', /सीता|देवी/, 'प्रिय'],
  ['आदरणीय श्री राम प्रसाद जी', /राम|प्रसाद/, 'आदरणीय'],
  ['عزيزي السيد محمد علي، حسابك', /محمد|علي/, 'حسابك'],
  ['عزيزتي السيدة ليلى حسن', /ليلى|حسن/, 'عزيزتي'],
  ['محترم جناب علی رضا صاحب', /علی|رضا/, 'صاحب'],
  // Sign-offs and self-introductions in the app languages.
  ['Thanks, Daniel Okafor', /Daniel|Okafor/, 'Thanks,'],
  ['Atentamente, Ana Torres', /Ana|Torres/, 'Atentamente,'],
  ['Cordialement, Hélène Moreau', /Hélène|Moreau/, 'Cordialement,'],
  ['soy Lucía Fernández del banco', /Lucía|Fernández/, 'del banco'],
  ['Me llamo Pedro Ruiz', /Pedro|Ruiz/, 'Me llamo'],
  ['Je suis Claire Martin de la banque', /Claire|Martin/, 'banque'],
  ['Meu nome é João Silva', /João|Silva/, 'Meu nome é'],
  ['Saya Dewi Lestari dari bank', /Dewi|Lestari/, 'dari bank'],
  ['Terima kasih, Budi Santoso', /Budi|Santoso/, 'Terima kasih,'],
  ['मेरा नाम अमित है', /अमित/, 'मेरा नाम'],
  ['میرا نام علی ہے', /علی/, 'میرا نام'],
  ['اسمي خالد من البنك', /خالد/, 'اسمي'],
  // Codes, handles and addresses.
  ['Ref: ABC12DEF34', /ABC12|DEF34/, 'Ref:'],
  ['account AB12-CD34-EF56', /AB12|CD34|EF56/, 'account'],
  ['message @john_doe99 now', /john_doe99/, 'message'],
  ['Rua das Flores, 120', /Flores|120/, ''],
  ['Jl. Sudirman No. 5', /Sudirman/, ''],
];

test('0.10.4: every reviewer bypass and new case in 8 languages is masked', () => {
  for (const [input, gone, stays] of LEAKS) {
    const out = redact(input);
    assert.doesNotMatch(out, gone, `${input} => ${out}`);
    if (stays) assert.ok(out.includes(stays), `${input} => ${out} (lost "${stays}")`);
  }
});

test('0.10.4: digit groups split by Arabic separators, dots, bars, colons, tildes or a minus sign are masked', () => {
  for (const input of ['١٢٣، ٤٥٦، ٧٨٩', '١٢٣٬٤٥٦', '١٢٣٫٤٥٦', '12·34·56', '12•34•56', '12|34|56', '12:34:56:78', '12~34~56', '12−34', '۱۲۳۴']) {
    const out = redact(input);
    assert.ok([...out.matchAll(/\p{Nd}/gu)].length < 4, `${input} => ${out}`);
  }
});

test('0.10.4: ordinary words, brands and greetings without a name stay readable', () => {
  for (const input of [
    'Best Buy gift card',
    'Hello, your parcel is waiting',
    'Dear customer, your account is locked',
    'Hi there',
    'COVID-19 test',
    'Your appointment is on Monday',
    'Bonjour, votre colis attend',
    'Hola, tu cuenta',
  ]) {
    assert.equal(redact(input), input);
  }
});
