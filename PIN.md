# PIN - what this fork is and what it is pinned to

- **Upstream:** https://github.com/jina-ai/reader - the official open-source branch of r.jina.ai, maintained by Jina AI.
- **License:** Apache-2.0.
- **Upstream health at fork time (2026-12-06):** 12,311 stars, 904 forks, created 2024-04-10, last push 2026-12-01. Meets the "1k+ stars base" rule.
- **Pinned commit:** `a9c8d46c1e4f8a2f4a4fe19e0f154c115d2aa974` (2026-12-01, "Add Dependabot configuration (#1280)"), version **0.5.0**.
- **Fork:** https://github.com/azjhf-dev/jina-reader-local. Branch `local-test-v0.5.0` adds only this file, `local-test/`, `docs/dsh-test-prompt.md` and a note at the top of README.md. No upstream code changed.
- **Why:** test a self-hosted Jina Reader against sharp-search on the same 61 bot-detection URLs, from a home IP.

Alternatives checked and rejected: intergalacticalvariable/reader (312 stars, archived 2025-07), hargup/reader (53 stars, dead since 2024), xixu-me/xread (1 star).

## Supply-chain notes (checked 2026-12-06, NOT a full audit)

- No GitHub Actions workflows, no odd repo scripts.
- npm install scripts only in: `puppeteer` (skip its Chromium download with `PUPPETEER_SKIP_DOWNLOAD=1` and use system Chrome), `koffi`, and `@nomagick/node-libcurl-impersonate`, which downloads a prebuilt curl-impersonate binary from github.com/nomagick/node-libcurl-impersonate releases (third-party binary, same maintainer family as Jina).
- `download-external-assets.sh` pulls data only: GeoLite2 mmdb files, a CJK font (Source Han Sans) and a user-agent list from raw.githubusercontent/jsdelivr. One of those (`gsa_useragents.txt`, from SearXNG) 404s; that only affects the SERP/search half, not the crawler.
- Code references to OpenAI/Gemini/Slack/thordata are optional and need keys; without keys they are inert.

## Run steps (needs 4 GB+ free RAM; 2 GB OOM-kills the headless Chrome)

```sh
PUPPETEER_SKIP_DOWNLOAD=1 npm ci
bash download-external-assets.sh   # gsa_useragents.txt 404s; SERP only, ignore
npm run build
OVERRIDE_CHROME_EXECUTABLE_PATH=/usr/bin/google-chrome PORT=3000 node build/stand-alone/crawl.js
```

- HTTP/1 endpoint is port **3001** (3000 is HTTP/2). Fetch with `GET http://127.0.0.1:3001/<url>`.
- Sanity check: `curl http://127.0.0.1:3001/https://example.com` returns clean markdown.
- Alternative: build the repo `Dockerfile` (node:24 + Chrome + LibreOffice). `docker compose` is optional; it only adds a MinIO cache.
- Keep Reader workers low: each request is a headless-Chrome page load.

## Baselines measured from a datacenter IP (2026-12-06)

| Tool | Score |
| --- | --- |
| sharp-search | 36-37/61 (~60%) |
| r.jina.ai (hosted) | 45/61 (74%) |
| local Reader | no valid score yet (sandbox OOM) |

Scores depend on the egress IP, so a home-IP run is the point of this fork.
