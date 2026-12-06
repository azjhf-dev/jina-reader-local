# Best-of-both build: Reader + sharp-search's Anubis fallback

Branch `build/best-of-both` on azjhf-dev/jina-reader-local.

## Pins and credit

- **Base:** jina-ai/reader (Apache-2.0), commit `a9c8d46c1e4f8a2f4a4fe19e0f154c115d2aa974`, v0.5.0, via branch `local-test-v0.5.0` (commit 88b816e).
- **Ported from:** Belluxx/sharp-search (MIT), v1.2.0, upstream commit `eaca8cd20d067f587c9cb6855facdfc3f8e76dc3`, via azjhf-dev/sharp-search branch `sanitized-v1.2.0` (commit f3eeb8d). Ported logic: the link-preview user-agent fallback in `src/fetch.py` (the `Slackbot-LinkExpanding` UA and the Anubis marker check).

## What sharp-search's Anubis win really is

The brief called it an "offline challenge solver". It is not what passes the Anubis sites. sharp's `challenge.mjs` runs the page's scripts in happy-dom with JS file loading disabled, and Anubis's solver is an external `main.mjs`, so on a real Anubis page it returns `{}` (checked 2026-12-06 on lore.kernel.org). What passes is the Slackbot UA fallback: Anubis's default policy lets link-preview bots through. The Facebot UA does not work on these sites. So only the Slackbot UA was ported, and the solver was not.

## Changes (no upstream behaviour changes for non-Anubis pages)

- `src/services/anubis-fallback.ts` (new): detects the Anubis challenge page (`id="anubis_version"` in the first 64 KB of an HTML body) and defines the fallback headers (Slackbot UA, plain Accept, no Chrome client hints).
- `src/services/curl.ts`: new optional `bareHeaders` crawl option. When set, only those headers (plus any cookie) are sent instead of the Chrome header set.
- `src/api/crawler.ts`: after Reader's normal curl fetch, if the body is an Anubis challenge, refetch once with the Slackbot headers. If that returns HTTP 200 with real content, use it and skip the browser. Otherwise carry on exactly as before (browser path). Hooked in both the default side-load path and the `engine=curl`/`direct` path. New method `anubisLinkPreviewFallback`.
- `tests/unit/anubis-fallback.test.ts` (new): 9 offline tests.
- `local-test/anubis-live-check.js` (new): live check of the 3 Anubis sites through Reader's own `CurlControl`, no Chrome.

## Supply chain

- **No new dependencies.** `package.json` and `package-lock.json` are unchanged. happy-dom, deno and the `challenge/` directory from sharp-search were not brought over.
- Still true from PIN.md: npm install scripts for `puppeteer`, `koffi` and `@nomagick/node-libcurl-impersonate` (downloads a prebuilt curl-impersonate binary). Unchanged.
- Behaviour note: the fallback sends a Slackbot user agent. That is a site-ToS and detection consideration (the same one sharp-search documents), not a security one. It only fires on a detected Anubis page. To turn it off, remove the two `blobLooksLikeAnubisChallenge` branches in `crawler.ts`.

## Test status (sandbox, 2 GB RAM, no full browser runs)

- `tsc -p .`: clean. `npm run lint`: upstream has no ESLint config, so lint cannot run (same on the base branch).
- Unit tests: 431/431 pass, including the 9 new ones.
- Live through Reader's curl stack: all 3 Anubis sites return the challenge on the Chrome-impersonating fetch, and the fallback returns real content with the pass phrase (3/3).
- Server started with real Chrome idle and queried over HTTP: all 3 Anubis URLs return 200 with the pass phrase, both with and without `X-Engine: direct` (3/3 each). Log shows `Anubis link-preview fallback worked`.
- Not run here: the 61-URL mix, any worker-count run. That needs the home box (see below).

## Home-box test steps

1. `git fetch && git checkout build/best-of-both` in the jina-reader-local checkout, then `PUPPETEER_SKIP_DOWNLOAD=1 npm ci`.
2. Build: `npm run build` (if it stops on the missing `gsa_useragents.txt`, run `touch licensed/gsa_useragents.txt` first, as in PIN.md).
3. Start: `OVERRIDE_CHROME_EXECUTABLE_PATH=/usr/bin/google-chrome PORT=3000 node build/stand-alone/crawl.js` (HTTP/1 on port 3001).
4. Anubis check, no browser: `node local-test/anubis-live-check.js`. Expect `3/3`.
5. Unit tests: `npm run test:unit`. Expect all pass.
6. Full mix, 1 worker: `python3 local-test/runner.py --mode reader --workers 1`. Baseline was 44/61. Expect about 47/61 (44 + 3 Anubis), with the same stable fails/flips otherwise.
7. Full mix, 3 workers: `python3 local-test/runner.py --mode reader --workers 3`. Same expectation.
8. Repeat step 6 once more to check stability, and compare per-site against the earlier 4-repeat run: only the 3 Anubis sites should change.
