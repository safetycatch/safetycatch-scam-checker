# Instructions for coding agents: safetycatch-scam-checker (SafetyCatch Mobile)

This file is for AI coding agents and the people who direct them. [CONTRIBUTING.md](CONTRIBUTING.md) has the full guide; this page lists the rules that most often go wrong.

## Commands

```bash
pnpm install --frozen-lockfile        # the engine must sit next to this folder and be built (see CONTRIBUTING.md)
pnpm run check                        # typecheck, all tests, docs check, build: must pass
node --test --test-concurrency=2 "test/**/*.test.ts"   # tests only; never a bare `node --test`
pnpm run knip                         # unused files, exports, dependencies (CI runs it)
pnpm run smoke                        # real-browser test (Chrome or Edge); run it when you touch src/app/ or scripts/
SMOKE_URL=https://safetycatch.github.io/safetycatch-scam-checker/ pnpm run smoke   # after a deploy
node ../safetycatch/design/sync-tokens.ts --check   # when the suite repo sits next to this one
```

Run only one browser smoke test at a time on a machine.

## Rules for every change

- Read the files you change and their callers first. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) is the map; [THREAT_MODEL.md](THREAT_MODEL.md) says what must stay true.
- The page never imports the engine. Everything that needs `safetycatch-engine` (including `src/lib/check.ts`) runs in the background worker; the build fails if the page code holds a network call or a remote address.
- No network use, no telemetry, no third-party code at run time. Never write a working attack payload, real credential or real victim data to disk; use reserved hosts such as `example.test`.
- A check that fails must never look "safe": show "could not check" or an error, never a calm verdict.
- Never weaken or delete a test to make a change pass. A test that encodes old behaviour may change only with a CHANGELOG line that says why.
- **Strings:** every new key goes into all 8 catalogs in `src/lib/i18n/` (en, es, fr, pt, id, hi, ur, ar); `test/i18n.test.ts` checks that they are complete, keep the same placeholders and are really translated. Say in the CHANGELOG when translations are machine translations.
- **Colours:** `src/app/safetycatch-tokens.css` is a copy of the suite's `design/safetycatch-tokens.css`; change it only with `sync-tokens.ts --write` from the suite.
- **Storage** names start with `safetycatch-scam-checker` (the published copy shares its web address with other apps); read storage as untrusted input.
- Every user-visible change gets a CHANGELOG entry, updated README/docs where they describe the behaviour, and tests. When it adds or changes a requirement, update the matching `SCM-` requirement in the suite's SRS (https://github.com/safetycatch/safetycatch/tree/main/docs) or say in the pull request that it needs one.
- The engine version used for the published copy is pinned in `engine.lock.json`; do not change the engine from here. Do not tag, deploy or release unless the maintainer asked for it.
