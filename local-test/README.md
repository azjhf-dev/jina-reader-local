# local-test - the 61-URL bot-detection test rig

- `sites.py` - the 61 test URLs and pass phrases, copied verbatim from
  azjhf-dev/sharp-search branch `sanitized-v1.2.0` `tests/bots.py` (2026-12-06).
  Do not edit here; update sharp-search and re-copy.
- `runner.py` - scores one fetch tool against those sites. One request per URL,
  no retries, `--gap` seconds between submissions (default 1). A page passes when
  its fetched text contains its phrase.

Runs:

```sh
# local Jina Reader (stand-alone crawler must be running, see PIN.md)
python3 local-test/runner.py --mode reader --workers 1
python3 local-test/runner.py --mode reader --workers 3

# sharp-search baseline (inside its own image, where its challenge wrapper works)
SHARP_SEARCH_PATH=/path/to/sharp-search python3 local-test/runner.py --mode sharp --workers 1
SHARP_SEARCH_PATH=/path/to/sharp-search python3 local-test/runner.py --mode sharp --workers 3
```

The runner prints the egress IP; record whether it is a home or datacenter IP -
scores differ between networks.

Anubis fallback check (branch `build/best-of-both`, no Chrome needed, run after build):

```sh
node local-test/anubis-live-check.js   # expect 3/3
```
