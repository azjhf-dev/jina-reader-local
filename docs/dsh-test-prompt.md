TASK: Set up the local Jina Reader fork and score it against sharp-search on the 61 bot-detection sites.

You are on Ash's home Linux box (4 GB+ RAM free; Chrome or Chromium and Docker available). Work in a fresh directory.

Repo: https://github.com/azjhf-dev/jina-reader-local, branch local-test-v0.5.0, pinned to upstream jina-ai/reader commit a9c8d46c1e4f8a2f4a4fe19e0f154c115d2aa974 (v0.5.0). Read PIN.md first; do not change pinned upstream code.

1. Clone and set up Reader (stand-alone crawler):
   - git clone the repo, checkout local-test-v0.5.0
   - PUPPETEER_SKIP_DOWNLOAD=1 npm ci
   - bash download-external-assets.sh   (gsa_useragents.txt 404s; that only affects the SERP/search half, ignore it)
   - npm run build
   - Run it: OVERRIDE_CHROME_EXECUTABLE_PATH=<path to chrome or chromium> PORT=3000 node build/stand-alone/crawl.js
   - The HTTP/1 endpoint is port 3001 (3000 is HTTP/2). Sanity check: curl http://127.0.0.1:3001/https://example.com returns clean markdown.
   - Alternative: build the repo Dockerfile (node:24 + Chrome + LibreOffice). docker compose is optional; it only adds a MinIO cache.
   - Keep at most 3 concurrent requests against Reader; each one is a headless-Chrome page load.

2. Score both tools with local-test/runner.py (one request per URL, no retries, 1 s gap):
   - Reader: python3 local-test/runner.py --mode reader --workers 1, then --workers 3
   - sharp-search baseline: inside sharp-search's own image, SHARP_SEARCH_PATH=<its checkout> python3 local-test/runner.py --mode sharp --workers 1, then --workers 3. If that import path does not work in the image, run sharp-search's own bots test instead and record that score.
   - Reference scores from a datacenter IP on 2026-12-06: sharp-search 36-37/61 (~60%), r.jina.ai hosted 45/61 (74%).

3. Report:
   - The full score table for each run (per system, plus the failure list with reasons).
   - The egress IP the runner prints and whether it is a home or datacenter IP.
   - Reader's peak RAM use during the 3-worker run.
   - Anything you could not verify. Do not claim a check passed unless you ran it.
