# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.10.5] - 2026-12-17

### Changed

- Built with detection engine 0.1.38 (`engine.lock.json` pins its commit; 0.10.4 used 0.1.37). What changes for checked messages: every link in a message gets the full check (up to 200), and a message with more than 200 links gets a medium warning, "Too many links to check"; more pages that anyone can write on a brand host count as user content (Google AMP and Maps contributions, Colab notebooks, LinkedIn profiles and company pages, X/Twitter profiles, YouTube posts and channels); a download link is "official" only from the maker's own site or project path, never from a host anyone can publish on; a pasted command counts as an official installer only when every host it fetches from is a listed installer address. Checked with the unit tests (361 pass), the type check, knip, the build and the 102 real-browser smoke checks on the local build.

## [0.10.4] - 2026-12-17

Fixes from the second independent review of round 5.

### Fixed

- **"Was this result wrong?" notes still kept some names and numbers.** The 0.10.2 notes said "the whole name after a greeting or a title"; the review showed that was not true for several cases. Now also removed:
  - names after a title in any letter case, with or without a dot or a space ("M. Laurent Girard", "Mr.John Smith", "MRS. ANNA BELL", "Sra. de la Cruz"), including French and Portuguese titles (M., Mme, Mlle, Dª) and names with an initial ("Ravi K. Sharma");
  - the name after an honorific in Hindi, Urdu and Arabic (श्री, श्रीमती, جناب, السيد, السيدة, …), which used to be taken for the name, leaving the surname;
  - names after sign-offs with a comma ("Thanks, Daniel Okafor", "Atentamente, Ana Torres", "Cordialement, Hélène Moreau") and self-introductions in all 8 languages ("soy", "Je suis", "Meu nome é", "Saya", मेरा नाम, میرا نام, اسمي);
  - digit groups split by the Arabic comma, thousands or decimal sign, middle dots, bullets, bars, colons, tildes or a minus sign (so a time such as 10:30 is also masked);
  - codes of letters and digits with 4 or more digits ("AB12-CD34-EF56", "ABC12DEF34"), `@name` handles, and addresses that start with the street word ("Rua das Flores, 120", "Jl. Sudirman No. 5").
- Still not found, and still said in the preview: lower-case names, names with no greeting, sign-off or title before them, and addresses such as "17 Kingsway". The cleaning is best effort; the person reads and can edit the whole text before sharing.

### Tests

- `test/journal-0.10.4.test.ts`: every case the review listed, new cases in all 8 languages, and ordinary text that must stay readable ("Best Buy gift card", "Dear customer").
- `test/frame-guard-0.10.4.test.ts`: the "do not run inside another page" check is now a small module (`src/app/frame-guard.ts`) tested with stub windows, instead of only on the published copy.

## [0.10.3] - 2026-12-17

### Changed

- Detection engine 0.1.37 (`engine.lock.json` pins commit `a471234`; deploys check out exactly that commit). What changes in this app: in a pasted message, every link (up to 200, was 40) is now checked for device-code sign-ins and consent links, not only the first five, so a Microsoft device-login link after five other links gets its warning; a message with more than 200 links says the check is incomplete instead of showing "safe". The engine's page, download and command changes do not affect this app.

## [0.10.2] - 2026-12-17

Fixes from the independent review of round 5.

### Fixed

- **"Was this result wrong?" notes kept parts of names and some identifiers** (the review found them on its own samples). The cleaning now also removes:
  - the whole name after a greeting or a title ("Dear Mr. John Smith" becomes "Dear [name]"; before, "Dear [name] Smith");
  - names after "This is", "My name is", "From:" and after Hindi, Urdu and Arabic greetings (प्रिय, नमस्ते, عزيزي, جناب, …);
  - payment handles without a dot after the @ (UPI style `name@bank`);
  - digit groups split by commas, en or em dashes and underscores, and words that mix letters with 6 or more digits;
  - street addresses and UK-style postcodes (best effort);
  - the user name in a link (`https://user:pass@host`), dropped before anything else.
- **The notes' wording promised more than the cleaning does.** The intro now says most names and addresses are removed, and the preview says some may still be there. The preview box can now be edited: delete anything that should not be shared, and Copy and Share send exactly what the box holds. All 8 languages; the 7 non-English ones are machine translations.
- Known limit, tested and documented: a name written in lower case ("Hi john") is not found.

### Documentation

- README status line names the release; `scripts/check-docs.ts` now fails when the README "Status:" line differs from package.json and when a link leaves the repository. README, SECURITY and CONTRIBUTING links to the engine and the suite are now full GitHub URLs.
- ROADMAP: first deployment, text from screenshots, the faster start and the report hand-off moved to "Done"; the old "0.2" label is gone. ARCHITECTURE: the engine start-up time measured again with engine 0.1.36 (first check about 15 to 25 ms on a desktop; it was about 0.9 s when the app was first built).
- THREAT_MODEL: the shared-address residual risk now also names unregistering the app's service worker and scripting an app window.
- libphonenumber's size is given the same way in both README tables (56.6 kB gzip).


## [0.10.1] - 2026-12-17

### Changed

- Detection engine 0.1.36 (`engine.lock.json` pins commit `1f65daf`; deploys check out exactly that commit). What changes in this app: a message with more than five links is no longer judged by its first five only, so a look-alike link after five real `usps.com` links is found (before: a medium warning about the fee, now critical with the look-alike named); every link gets the official-site and brand-mismatch checks.

## [0.10.0] - 2026-12-17

### Added

- **"Was this result wrong?"** (innov-03). Under every result a closed section lets you keep a private note that the result seemed wrong ("It is a scam" / "It is not a scam"). Nothing is stored until you press one of the buttons. The text is cleaned in the background worker before it is stored: secrets the engine's scanner finds are replaced (if the scanner fails, the text is dropped), links are cut to scheme and website, e-mail addresses, runs of 4 or more digits and names after a greeting are replaced. At most 50 notes and 50 kB, stored under this app's own key, with a **Delete all notes** button under More. To pass the notes on you must first press **Show what would be shared** and see the full text; only then can you copy or share it. Nothing is sent by the app and the notes never change how it checks. Tested on 116 honest messages from the engine's benchmark data and on 5,808 development-split messages (UCI SMS, Mishra-Soni, Mozilla smishing, IMC25): no run of 4 or more digits, no link path and no secret-scanner hit survives. The new strings are machine translations in the seven other languages.
- `scripts/check-docs.ts`, run by `pnpm run check` and therefore in CI: the version has a CHANGELOG heading, SECURITY.md names the supported line, and every repo-relative link in the Markdown files resolves.
- `AGENTS.md` with the exact commands and rules for coding agents.

### Changed

- **The app's service worker no longer trusts its stored copies** (APP-F1). The site shares its web address (`safetycatch.github.io`) with the other SafetyCatch apps, so another page there could change the app's cache. The build now records the SHA-256 of every file; a stored file is served only if it matches, otherwise it is deleted and downloaded again, and a download is stored only if it matches. THREAT_MODEL.md describes what is still shared (history, notes, settings, a waiting share) and that real separation needs a separate web address per app.
- **The published copy is built with a pinned engine** (APP-F3): `engine.lock.json` names the engine version and commit, and the deploy workflow checks out exactly that commit and stops if the version differs.
- **A stuck check is ended properly** (APP-F4): after the 45-second limit the background worker is stopped, every waiting check ends with the "checker could not load" message (never a verdict), and the next check starts a fresh worker.
- **A shared picture with text**: when the text could not be checked, the result says so and is never shown as a calm result (APP-F5).
- **History stores less** (APP-F6): a phone-number check is saved only as "Phone number" with its verdict, never the number. Number labels saved by older versions are dropped when the history is read. The test that expected the number in the history now expects it to be absent.
- With a phone number in the text, the advice list keeps the phone advice when it is cut to its maximum length (APP-F2).
- README, ARCHITECTURE and DEPLOY: sizes measured again for this build, the worker policy on GitHub Pages (APP-F9), the engine lock, the shared web address (APP-F11).
- SECURITY.md names 0.10.x as the supported line (it still named 0.5.x).
- The test that pinned the result screen's share note was updated for the added "text could not be checked" note.

### Tests

- New: worker timeout and restart with a stand-in worker, the advice cap, the shared-answer choice, the history change, the service-worker hash checks, the lock file and workflow, and the notes (redaction on real messages, limits, untrusted storage, export, no network API in the module).
- Checked: 353 unit tests, 102 smoke checks in Chrome (local build), docs check, knip.
- Smoke test: the notes (nothing stored before a tap, the stored note is cleaned, no copy or share before the full preview, delete), and the frame check (locally the frame-ancestors header refuses the frame; against the published copy, which has no headers, the script check must show "does not run inside another page").

## [0.9.1] - 2026-12-17

### Changed

- Detection engine 0.1.35. What changes in this app: a UPI payment code whose payee name is the lure ("Refund Desk", "KYC Update", "Cashback Team") still gets the high warning, but the reason now names the payee ("The payee is called "Refund Desk", but this code sends money from your account to that payee") instead of calling the name "the payment note". Shop and personal names stay at the low "UPI payment" note. The engine's benchmark counts are unchanged.

## [0.9.0] - 2026-12-17

### Added

- **Skipped shared files are named when the rest was checked.** When a share mixes things that were checked (text, a link, a picture) with files that were not, the result now says how many were left out and why, for example "Shared files not checked: 1 (not a picture: 1)." The reasons are counted separately: over 25 MB, not a picture, or beyond the first 4 pictures. A share stored by an older version, or a stored record whose reasons do not add up, says the possible reasons instead of guessing. When no QR code is found in a shared picture, the same sentence is added to the "no code" message. In all 8 languages (the 7 non-English texts are machine translations, like the rest of the interface). New files: `src/lib/skipped-note.ts`; the service worker's stored record gains a `why` field.

### Changed

- **Colours come from the shared SafetyCatch tokens.** `src/app/safetycatch-tokens.css` is a byte-identical copy of the suite's `design/safetycatch-tokens.css`, bundled into `app.css` (no extra request, the CSP is unchanged), and the app's colour names now point at it (`--bg: var(--sc-bg)` and so on), so the app no longer keeps its own light and dark hex values. Nothing looks different: the computed colours of every element and screenshots in light and dark are identical before and after. `src/app/safetycatch-tokens.lock.json` records the copy's SHA-256; a test fails if the copy is edited by hand, and, when the suite sits next to this repository, if it differs from the suite's file. The build fails if `app.css` does not carry the tokens. Update the copy with the suite's `node design/sync-tokens.ts --write`.

### Checked

- 336 unit tests (new `test/skipped-0.9.test.ts`, `test/tokens-copy.test.ts`; `test/contrast.test.ts` now resolves the colours through the tokens file), 95 smoke checks (new: text shared with a text file).

## [0.8.1] - 2026-12-16

### Changed

- Detection engine 0.1.34. What changes in this app: a scam text that puts "don't worry", "don't panic" or "don't tell anyone" before the request for gift cards, a code or crypto, or breaks the sentences with a line break, is no longer quietened; scam texts written in small-capital "font" letters are read like plain letters, so their phrases and look-alike addresses (a small-capital first letter in a bank or shop name) are caught; everyday requests for a gate, door or wifi code, a map pin, a promo code, a code review or an Indian postal PIN code no longer count as a one-time-code request; a gift card given as a present, "safe account" without a money move and Western Union without a send verb are no longer flagged; a lure word in a UPI payee name is caught. On the engine's benchmark (test split, run once): IMC25 real scam texts warned 4,344 -> 4,338 of 12,307, honest Portuguese texts (MOZ) false alarms 10 -> 8 of 887.

## [0.8.0] - 2026-12-16

### Added

- **"Worried someone you know is being scammed?"** A fifth card on the after-a-scam page, for the relative or friend who sees the scam while the person in it still believes it (in a study of 17,000 posts, relatives were the ones who spotted the fraud in 74% of cases: arXiv 2611.24899). Five steps, in all 8 languages: look at the very first contact together, search the name with the word "scam" together, ask what has been given, stop contact and make no more payments (including to anyone promising to recover the money for a fee), and call the bank, then report it. The steps follow the New Zealand government's "Help others" page, read on 16 December 2026. Australia's Scamwatch page on the same topic refused automated reads, so nothing from it is used. A test keeps blaming words out of these steps in every language.

### Fixed

- **Phone numbers in Arabic and Urdu showed their digit groups in reverse order** on the after-a-scam page ("0300 123 2040" read as "2040 123 0300"), because of how the Unicode bidi algorithm orders numbers inside right-to-left text. Every phone number and web address in those steps and report lines is now shown in its own left-to-right isolate (`<bdi dir="ltr">`, `src/lib/bidi.ts`). The smoke test measures the rendered order in Arabic.
- **An update could store the previous release's entry files.** The service worker's install step now asks the server for every file (`cache: 'reload'`) instead of taking a copy from the browser's 10-minute HTTP cache, and so does the text-reader download.
- **A shared file that was skipped** (over 25 MB, or not a picture) now gets "A shared file could not be checked: it was over 25 MB or was not a picture." instead of "Nothing that can be checked was shared."
- The small "Show" button is 44 px tall like the other controls (was 40 px).
- README and THREAT_MODEL now name all three stored settings (language, history switch, country).

### Checked

- 328 unit tests (new `test/round4-0.8.test.ts`), 94 smoke checks.
- Not done: when some shared pictures were checked and others skipped, the skipped ones are still not mentioned.

## [0.7.0] - 2026-12-16

### Changed

- **"Report it" shows your country first.** The lines now come from one table (`src/lib/report-routes.ts`), one list per country: what to do first, then calls and websites, then where to forward scam texts. The country is the region of the browser's language (`en-GB`, `hi-IN`), or the one chosen under **More → Your country**; it stays on the device. A region without lines gets "call your bank first, then report it to the police". The other countries are folded under "Other countries".
- **Where every line was read, and when, is recorded** in `src/lib/report-sources.ts` (tests and build only, so the app still names no web address). The build fails when a shown line has no verified source on an official host or was read more than 365 days ago.
- Lines read on the live official pages on 16 December 2026: United Kingdom 159 (Stop Scams UK), Report Fraud at reportfraud.police.uk or 0300 123 2040 and 7726 (GOV.UK); United States ReportFraud.ftc.gov and 7726 (FTC), ic3.gov; **Canada (new)**: tell the bank and the local police, the Canadian Anti-Fraud Centre at reportcyberandfraud.canada.ca or 1-888-495-8501, and 7726 (Get Cyber Safe); Australia ReportCyber (AFP: Scamwatch does not answer reports) and IDCARE 1800 595 160; **New Zealand (new)**: Netsafe 0508 638 723, Police 105 (Serious Fraud Office) and 7726 (Department of Internal Affairs). India 1930 / cybercrime.gov.in keeps its reading of 12 December 2026: Indian government sites refused automated reads on 16 December, so the planned note that Chakshu is not for lost money was **left out**.
- **Check screen:** "Already clicked, paid or gave a code?" stays in sight as the urgent path; scanning a QR code, "someone is asking me for a code" and the call guide fold under **"Something else is happening?"** (a native disclosure: keyboard and screen-reader friendly, 3:1 edge, 44 px targets).

### Checked

- 319 unit tests (new `test/report-routes.test.ts`), 92 smoke checks.

## [0.6.1] - 2026-12-15

Design fixes from the third audit's design review.

### Changed

- **The text box can be seen.** The border of the box where a message is pasted was 1.6:1 against the white card (1.7:1 in dark mode), so low-vision users could hardly tell where to paste. Text boxes, the shared-text box and the quiet and small buttons now use a stronger border colour that reaches 4.6:1 in both themes (WCAG 1.4.11 asks 3:1). Decorative card lines keep the light colour.
- **"Checking…" shows inside the button** while a check runs, not only in the line below it.

### Checked

- 306 unit tests (a contrast test for the control borders).

## [0.6.0] - 2026-12-15

### Fixed

- **The right recovery step after a WhatsApp registration code was passed on.** The help page only said to log out unknown linked devices. After a registration code is passed on, the other phone is the account's main device, not a linked one, and the person's own WhatsApp is already logged out, so that step could not help. A new first step (in all eight languages) follows WhatsApp's own help page: register again with your number and the 6-digit SMS code, which logs the other phone out; if it asks for a two-step PIN you never set, wait the time it shows (up to 7 days); and warn your contacts. Found by the third audit.

### Changed

- Detection engine 0.1.33 (through 0.1.31 and 0.1.32): install commands from addresses that only use a project's name, rebuilt download addresses, CAPTCHA words in a trailing comment, more pipe-to-shell forms and wildcard PowerShell calls are caught in pasted text; accents laid over Latin letters no longer hide words from the message rules.

### Checked

- 305 unit tests (2 new); the browser smoke checks the new step on the help page.

## [0.5.4] - 2026-12-15

Built with detection engine 0.1.30: scam texts that carry no link.

### Added

- **Fraud alert that asks for a reply and promises a call.** "Did you attempt $1,249? Reply YES or NO. A fraud specialist will call you" is a warning (medium). A real card alert, which has only the first half, is not.
- **A fine or toll paid by QR code** is a high warning: "outstanding traffic violation, scan the QR code to pay". A QR code on a menu or a parcel locker is not.
- **Dial codes that forward your calls** (`*21*number#`, `*401*number`). The warning says what the code does and how to switch it off again (`##002#`, on most networks). High when it comes with a parcel, blocked-account or prize story.
- **"My phone is broken, send me 400".** A broken, stolen or borrowed phone together with a request for money is a high warning that says to call the person on the number you already have.
- The new warnings are explained in all eight languages (machine-written, flagged for native review like the rest).
- 7 new tests (303).

### Limits

- These patterns were written from published alerts and tested on texts written for the tests, not on a collection of real messages. The reply-and-call and broken-phone patterns are English (reply and call also Spanish).

## [0.5.3] - 2026-12-15

### Fixed

- **"Report it" was out of date for the United Kingdom and unhelpful for Australia.** The UK line now names Report Fraud (reportfraud.police.uk, 0300 123 2040), which replaced Action Fraud on 4 December 2025 (GOV.UK). The Australia line now says to call the bank first, report to ReportCyber and names IDCARE; it pointed only at Scamwatch, which collects reports and does not answer them (Australian Federal Police). The United States line adds forwarding scam texts to 7726 (FTC). Each fact was read on the official page on 2026-12-15. All eight languages.
- Fewer false alarms through engine 0.1.29: a toll tag named in passing, a bank's own safety advice ("we never ask customers to buy gift cards"), and real government links no longer raise a warning.
- Documents that had fallen behind: SECURITY.md named 0.1.x as the supported version, ROADMAP.md said nothing was deployed, and the README gave three different test counts and an old engine version.

### Changed

- Built with SafetyCatch engine 0.1.29.

## [0.5.2] - 2026-12-11

### Changed

- **Detection engine 0.1.28.** The family-emergency scam is now a high warning ("Grandma, I had an accident, I am at the police station, I need bail money": an emergency story together with a request for bail or money; FBI notice PSA250515), with the advice to hang up and call the person on the number you already have. Messages in Spanish, Portuguese, French and other languages are matched when typed without accents ("numero", "nao"), and more wording is known for unpaid tolls, traffic fines, job offers with daily pay, "write to me on WhatsApp" and "this is my new number". On reported scam texts the engine was not tuned on, Spanish went from 30.9% to 37.8% flagged and Portuguese from 28.9% to 35.5%; no honest set got worse. See the engine's changelog and BENCHMARKS.md.
- **A parcel notice that only says where to collect the parcel is no longer a warning.** "We could not deliver your parcel, collect it tomorrow at the post office", with no link, fee, address to confirm or number to call, is shown as a low note.
- Tests: 5 new (296).

## [0.5.1] - 2026-12-11

### Changed

- **Phone numbers written in Arabic, Urdu, Hindi or Bengali digits are read.** A number such as +٤٤ ٩٠٩ ٨٧٩ ٠٠٠٠ was skipped, because the app only loaded its number data when it saw Western digits. Digits are now read one character for one, so the number is still shown as it was written.
- **Detection engine 0.1.27.** Native digits count in the message rules too (a scare plus a number to call in Arabic digits is now a callback scam), `call 888.555.0199` with dots counts as a number to call, and the command rules know 2026 tricks (MSBuild running a downloaded project, tar unpacking a file named like a document, curly quotes). See the engine's changelog.

## [0.5.0] - 2026-12-11

Warnings that are easier to act on. The changes follow published research on security warnings and what families and fraud services advise most often.

### Added

- **"Ask someone you trust"** is the main button on every warning (medium, high or critical risk). It sends the result, never the message or code, starting with "Can you look at this with me before I reply?". "Check something else" becomes the second button. "Check with someone first" (a family member, or a call to a number you already know) is the advice families, police and AARP repeat most. Results without warning signs keep "Check something else" first and "Share this result" second.
- **What we saw, in the short list of reasons.** The words that raised each top reason ("parcel is on hold", "within 24 hours") now show right under it, not only under "Details". People judge a warning better when it points at their own message than when it gives a general reason (PhishXplain, 2025).
- 3 new interface strings in all eight languages (machine translations, like the rest).
- 1 new unit test (288). The smoke check for the after-a-scam guide also checks the new order on a warning.

### Changed

- **On a warning, the buttons come before the link details**, right after "What to do", so they are seen without scrolling. "Already clicked, paid or gave a code? What to do now" follows them as a full button (it was a quiet link at the very end).
- **Larger text.** Body text is 17 px (was 16 px) and small labels are 16 px (were 14 to 15 px). Older readers are better served by text well above 16 px.

## [0.4.0] - 2026-12-11

### Added

- **What this code does.** When the checked message is a security-code message (a bank's wallet code, a WhatsApp or Signal code, an Apple, Google or Microsoft code, a payment approval code), the result shows a card that says what the code really does, in large text: "This code adds a bank card to a phone wallet", "This code links another phone, computer or browser to your account", "This code moves your phone number to a new SIM". It also shows the sender, the card ending, the amount, the shop and the website the message names. Toll, parcel, "view this photo" and "close your case" scams all end with a genuine code typed into the criminal's page; the company's own message says what that code really does.
- **"What were you doing when this arrived?"** Six answers under the card: the one that fits the code (for example "Adding this card to my phone wallet myself"), paying a toll, fine or parcel fee, viewing a photo or voting, closing a support case, someone on the phone or in a chat asked for it, and "I did not ask for a code". Only the first matches (a fee can fit a payment-approval code, with "check the amount and the shop"). Any other answer turns the card red: "Stop. Someone else started this", what the code would give away ("puts your card into their phone wallet"), and a button to the steps. The answer is judged on the device and is not stored.
- **"Someone is asking me for a code"** on the first screen: a short guide for when a caller, a chat or a page wants a code and there is no message to paste yet, with a button to check the code message.
- **Steps for after a code was typed or read out** in the after-a-scam guide: call the number on the back of the card and remove unknown phone wallets; log out unknown devices under WhatsApp or Telegram Linked devices; remove unknown devices from an Apple, Google or Microsoft account; call the mobile network from another phone if the signal suddenly goes.
- "Share this result" includes what the code does (never the code itself).
- 57 new interface strings in all eight languages (machine translations, like the rest).
- 8 new unit tests (287) and 3 new smoke checks (87).

### Changed

- Engine 0.1.25 (code-purpose reader, code-relay page rules, and a genuine "add your card to Apple Pay / Google Wallet" code with "if you did not request this, call ..." is no longer "high risk" with advice about relatives: it is medium with "call the number printed on your card").
- The detection engine in the background worker grew from 907 kB (286 kB gzip) to 982 kB (307 kB gzip), mostly phrase tables and their translations.

## [0.3.0] - 2026-12-10

### Added

- **Check a phone number.** Paste a number on its own (for example one that gave you a missed call) and SafetyCatch says which country it is in and what kind of number it is: mobile, landline, free-phone, premium-rate or service, shared-cost, internet phone, personal number and others. Phone numbers in a message, and the number a QR code would call or text, are described the same way under "Phone numbers".
  - **Premium-rate and service numbers** ("Calls to this number cost more", low): calls and texts cost more than normal and part of the money goes to whoever runs the number.
  - **Satellite and international network numbers** (+870, +881, +882, +883 and the international premium rate +979; "Satellite or international network number", medium): these belong to no country and can cost several euros or dollars a minute.
  - **A number in another country**, for a number checked on its own or a QR code that calls or texts it (low): explains the "one-ring" (Wangiri) missed-call scam. The country of the phone is taken from its language settings (`en-GB` gives the United Kingdom); when they name no country, this warning is not given. The United States and Canada are not counted as abroad from each other; the Caribbean +1 countries (such as Jamaica, +1 876) are.
  - A number on its own always comes with the note that SafetyCatch can tell where a number is and what kind it is, not who uses it.
  - Numbers in an ordinary message never raise the verdict unless they are premium-rate or satellite numbers.
- The numbers come from [libphonenumber-js](https://gitlab.com/catamphetamine/libphonenumber-js) 1.13.18 (MIT) with the full number data of Google's libphonenumber (Apache-2.0). It is a separate file of 56.5 kB (gzip) that the background worker loads only when a text holds six or more digits close together; it is stored for offline use with the rest of the app.
- All new text in the eight languages (machine translations, like the rest).
- Two new smoke checks (84): a phone number on its own gives a result, and a premium-rate number checked offline is named as one, with its country.

### Changed

- Built with detection engine 0.1.24: "tap your card on your phone" (NFC relay) texts that also ask you to install an app, type your PIN, call a number or that threaten your account now get "Stop".
- The text box now says it also takes a phone number.

## [0.2.3] - 2026-12-10

### Added

- **"Already clicked, paid or gave a code?"**: an offline guide for after a scam worked, opened from the first screen and from every warning ("Be careful", "Stop"). Steps are grouped by what happened: money paid or sent, a code / password / PIN given, an app installed or the screen shared. It ends with official reporting lines (United Kingdom 159 and 7726, India 1930 and cybercrime.gov.in, United States reportfraud.ftc.gov and ic3.gov, Australia scamwatch.gov.au). In all eight languages (machine translations, like the rest). Nothing on the page is opened or sent by the app. One new smoke check (82).

### Changed

- Built with detection engine 0.1.23. Newly recognised: fake "official app" updates sent with a link (Italy's fake INPS app, November 2026), zip or program files sent as a bank or tax notice, "pay one cent to verify", parcel-reshipping job offers, fake "duplicate charge, call within 35 minutes" alerts, pension and benefit threats, and fake iDEAL-to-Wero messages.

## [0.2.2] - 2026-12-10

### Changed

- Built with detection engine 0.1.22. Fake police or government agents who give a number to call ("This is Agent Miller from the Federal Trade Commission. Your phone number has been linked to fraudulent activity overseas … call us back at …") now get "Stop" instead of "Be careful". The same goes for other threats with a number to call, such as an arrest warrant, missed jury duty or a parcel seized in your name. Without a number to call they stay at "Be careful".

## [0.2.1] - 2026-12-10

### Changed

- Built with detection engine 0.1.21. Two kinds of scam text that were reported in late 2026 are now recognised:
  - fake government agents ("your phone number has been linked to fraudulent activity overseas and will be deactivated") now get "Be careful" (also when they give a number to call);
  - "fraud recovery" offers that ask for a fee ("the FTC Fraud Recovery Unit can return your lost funds for a small processing fee") now get "Stop". Real agencies never charge to return money.

## [0.2.0] - 2026-12-09

### Added

- **Read the text in a screenshot.** When a picture (chosen on the scan screen or shared to the app) has no QR code, the app offers "Read the text in this picture". The text is read on the device by Tesseract (WebAssembly, tesseract.js 7.0.0) in the app's language plus English, then checked like a pasted message. The result says that the text came from a picture, and the text is put in the box on the first screen so it can be compared and corrected.
  - The reader (about 4 MB) and the language data (0.7 to 3 MB per language) are **not** part of the app's first download. They are fetched from the app's own site the first time a picture is read (7 to 9 MB in total, said on the screen before the tap), stored in their own cache that survives app updates, and work offline after that.
  - The page still cannot make any network request and still cannot run WebAssembly. The service worker downloads the files (only the file names it knows), and the reader runs in a separate worker whose network and storage functions are removed before its code starts (`src/app/ocr-guard.ts`). That worker is closed after every picture.
  - Measured in the smoke test (headless Chrome, clean black-on-white text drawn by the browser): an English scam SMS was read and rated high; an Urdu one was read 26 of 26 words correct and rated critical. **Not measured:** real phone screenshots, photos of a screen, Nastaliq Urdu fonts, dark mode, iPhone and Firefox.

- **"Is this call real?"** A short offline guide for the moment of a suspicious phone call, opened from the first screen: seven things a real bank, police officer or relative does not ask for on the phone (codes, a "safe account", installing an app, staying on a video call, secrecy, gift cards or crypto, urgent money for a relative), four steps (hang up, call back on a number you already know, talk to someone, call the bank if you already paid) and how a family code word works. In all eight languages (machine translations, like the rest). The app cannot hear or check a call, and the page says so. One new smoke check.
- With safetycatch-engine 0.1.6 the message check also recognises "pay a fee to withdraw", "safe account", "what to tell your bank", task scams and app files sent by chat, and has Urdu and Arabic patterns.

### Changed

- Built with detection engine 0.1.20. New warnings people will see (translated in all seven languages): a fake support number placed inside a real brand's web page ("…netflix.com/search?q=Call support +1-888…"), a QR code that installs an eSIM phone line, a job interview that asks you to download and run a code project, a hotel booking that "will be cancelled" unless you confirm your card, and "I reported your Discord / Steam account by mistake".
- Built with detection engine 0.1.19. The 0.1.18 warnings now also work in the app's other languages: a fake renewal or invoice with a number to call ("Su suscripción ha sido renovada … para cancelar, llame al …"), "your storage is full, your photos will be deleted", "I have a video of you" blackmail and paid offers to recover lost money are recognised in Spanish, Portuguese, French, German, Dutch, Italian, Indonesian, Hindi, Arabic and Urdu (machine-written patterns, need native review). No new screen text. On the IMC25 test half, 4,217 of 12,307 reported scam texts are flagged (was 4,215); public data in these languages has few of these scams, so the change is mostly tested on written examples.
- Built with detection engine 0.1.18. New warnings people will see (with translations in all seven languages): a fake renewal or invoice with a number to call ("Your Norton subscription was renewed … to cancel, call …", high); "I have a video of you" blackmail (high); offers to recover lost money for a fee (high); "your storage is full, your photos will be deleted" (medium); toll and fine links with a fake ".gov-" or ".com-" address (high) or a Japanese "ん" posing as a slash (critical). Traffic-fine texts in Spanish, Portuguese, Italian, German, Dutch and Arabic, UK penalty notices, "you missed jury duty", "Apple Pay suspended" and stimulus "rebates" are recognised too. On the IMC25 test half, 4,215 of 12,307 reported scam texts are flagged (was 4,206); most of the new warnings are for scams the public data does not contain, so they are tested only on written examples.
- Built with detection engine 0.1.17. New warning people will see: "Account scare that sends you to a link", for texts such as "Your account has been locked, recover it immediately, click the link below" or "Si no reconoce este acceso verifique inmediatamente:", in seven languages. These were low before when the link itself looked harmless. Links such as `amazn-verify.<tld>` (a misspelt brand next to "verify" or "login") are now high. On the IMC25 test half, 4,206 of 12,307 reported scam texts are flagged (was 3,886); no honest message in the benchmark sets is newly flagged.
- Built with detection engine 0.1.16: "your bank account is blocked, send your ATM card number and PIN to this number" is now high risk in every app language ("Asks for your card number together with its PIN or security code"). Before, only the Urdu version was flagged; the other seven were low. A bank's own warning ("never share your card number and PIN") is not flagged.
- Built with detection engine 0.1.15. New warnings people will see in the app:
  - a scanned QR code whose link goes through someone else's redirect, a translation proxy or IPFS, or carries an email address ("This code hides where it really goes"; high when both);
  - texts that ask you to "reply Y and reopen this message to activate the link";
  - fake DMV and traffic-ticket texts that threaten your licence or credit score;
  - recruiter messages that promise a daily pay figure.
  New warnings come with translations in all seven languages (machine translation).
- **Published for testing** at https://safetycatch.github.io/safetycatch-scam-checker/ (GitHub Pages). The deploy workflow moved from `docs/workflows/` to `.github/workflows/deploy-pages.yml`; it runs by hand or on a version tag, never on an ordinary push. `SMOKE_URL=<address> pnpm run smoke` runs the real-browser smoke test against a published copy (offline mode in the browser instead of stopping the server); 81 of 81 checks passed on the published site. Still not tested on a real phone.
- Built with detection engine 0.1.14 (no change for this app: the new engine change is for pasted commands).
- Built with detection engine 0.1.13. More French and Spanish scam texts are recognised: fake Chronopost and Correos parcel texts, fake ANTAI fines, refund lures, "an unknown device is connected to your account", "from [date] you cannot use your account", Colombian "clave dinámica" texts. On real reported scam texts the engine now warns on about 36% in French (was 22%) and 28% in Spanish (was 23%). Genuine Spanish card alerts ("si no la reconoces, llama al 900 ...") are left alone on purpose. False alarms on real French and Spanish SMS are not measured (no public set exists).
- Built with detection engine 0.1.12. Three scams common in India now get a warning: "your bank account is blocked, update your KYC / PAN card", "your electricity will be cut tonight, call the officer" and "your reward points worth Rs …, redeem in cash". Honest FASTag toll messages, UIDAI's "your Aadhaar was used for authentication" and honest reward-point reminders are no longer warned on. On real reported English scam texts the engine now warns on about one in three (was about one in four); the false-alarm rate on real Indian bank SMS is not measured (no public set exists).
- Built with detection engine 0.1.11. "Send the money to this number, it is in the name of ..." on its own now gives only a low-level note; it becomes a warning when the message also gives an excuse for the new number ("my account has a problem", "do not send it to the old number"). That halves the false alarms on real honest Portuguese SMS from Mozambique (1.8 to 1.1 in 100) but warns on fewer of the scams (81% to 55%). Every message warning is now shown in all the app's languages; 33 of them were still in English.
- Built with detection engine 0.1.10. Pasted or scanned messages in **Dutch, German and Italian** are now checked for the common scam texts (bank card "expires", fake bailiff, customs fee, "Hi Mum, new number"), with more patterns for Portuguese, Arabic and Indonesian. A message that speaks as a known company ("DHL: ...") but links to another site now gets a warning of its own; 25 Dutch, Belgian, German, Swiss, Italian, Portuguese and Brazilian companies were added for that check. A message that says "send the money to this number, it is in the name of ..." now gets a warning to call back first (Portuguese and Indonesian); about 1 to 2 honest messages in 100 of that kind are flagged too. The app's own screens are not translated into Dutch, German or Italian. On real reported scam texts the engine warns on about one in four (see the engine's `BENCHMARKS.md`); the false-alarm rate in the new languages is not measured. The engine worker grew to about 199 kB compressed.
- Switched from npm to pnpm 11 (`packageManager: pnpm@11.29.0`, `pnpm-lock.yaml`). pnpm keeps one shared copy of each package on disk and hard-links it into every project, which cut the suite's dependency footprint on a development PC. pnpm 11 is used because it is plain JavaScript; pnpm 12 ships an unsigned native executable. Dependency install scripts are not allowed to run (`pnpm-workspace.yaml`). Package scripts chain with `node --run`. The engine is now linked live (`link:../safetycatch-engine`) instead of copied.
- CI uses `pnpm/action-setup` and current pinned versions of `actions/checkout` and `actions/setup-node`.
- The HTTP header policy now has `script-src 'self' 'wasm-unsafe-eval'` so that the text reader's worker can run WebAssembly. The page's own `<meta>` policy is unchanged (`script-src 'self'`), and both apply to the page.
- The engine's start-up now waits for the browser's "first paint" report (with a 1.5 second fallback) instead of an animation frame, which could fire a few milliseconds early.
- The detection engine's worker (about 170 kB compressed) now starts after the first screen is painted instead of before it, and choosing a language no longer starts it. The smoke test checks this (`docs/PERFORMANCE.md`).
- Requires safetycatch-engine 0.1.1 or later. App links in messages (`tg://login`, `sgnl://linkdevice`, wallet links...) are found by the engine (`extractUrls(text, limit, { appLinks: true })`) instead of the app's own pattern. A sign-in code link in a message is rated by the engine (`auth.device-code.from-message`); the app's own rule and its "A sign-in code link that someone sent you" reason are gone, and the link's sign-in check is no longer listed twice.
- The smoke test uses the shared browser helper (`scripts/browser.ts`): the whole headless browser tree is closed and its temporary profile deleted also after a failure or Ctrl+C, and leftovers of a killed run are removed at the next start.

### Removed

- Unused code: the app's app-link pattern and scheme list, the worker `start()` method, and 9 exports only used inside their own module. `noUnusedLocals` and `noUnusedParameters` are on, and `pnpm run knip` (Knip, run in CI on Linux) checks for unused files, exports and dependencies.

## [0.1.0] - 2026-11-26

First version. Not yet released or deployed; not yet tested on real phones (see [docs/MANUAL_TEST.md](docs/MANUAL_TEST.md)).

### Added

- **Share to check (Android):** Web Share Target in the manifest. "Share, then SafetyCatch" from any app sends text, links and pictures to the app; the service worker receives them and never forwards them.
- **Paste or type to check:** a large text box with a Paste button (clipboard, with a "paste by hand" fallback). Works on iPhone.
- **Safe QR scanner:** camera scanning and "scan from a picture", using the browser's `BarcodeDetector` where it exists and the bundled pure-JavaScript `qr` decoder otherwise. Every decoded code is shown as "What this QR code does" (link a device, connect a wallet, pay someone, join Wi-Fi, sign-in code page, app file, and more) and is never opened automatically.
- **One result screen:** a verdict as icon + words + colour, the top reasons, what to do, the website of every link shown prominently (with the decoded and the real form of international names), expandable details, and "Share this result" as text with untappable links.
- **Friction before opening:** a tap for clean links, a confirmation for medium results, and a tick box plus a five-second wait for high and critical results. "Link a device" codes, wallet links and code-running links are never opened from the app.
- **App-level rules on top of the engine:** a device sign-in code link inside a message is at least high; a partly checked text is never "safe"; a failed check shows "Could not check"; dangerous link schemes in QR codes are also run through the link analyzer; app links such as `tg://login` inside messages are found and classified.
- **Languages:** English, plus Spanish, French, Portuguese, Arabic, Hindi, Urdu and Indonesian as machine translations that need native review. Right-to-left layout for Arabic and Urdu. Automatic choice from the browser language, and a picker.
- **Privacy and offline:** everything runs on the device. Strict Content Security Policy (the page cannot make network connections; Trusted Types required), service worker precache with a versioned cache, no telemetry. Network use: none.
- **Optional local history:** off by default; stores the time, the kind of check, the verdict and the website name only; "Clear the history" button.
- **Install help** for Android (Chrome) and iPhone (Safari), with an honest note that sharing to the app needs Android.
- Detection engine and QR decoding run in a background worker so the screen never freezes. The QR decoder and the camera code are separate files that load only when they are needed.
- Tests with Node's test runner, a real-browser smoke test over the Chrome DevTools Protocol (including a fake camera), and docs: architecture, deployment, manual phone test checklist, QR decoder evaluation.
