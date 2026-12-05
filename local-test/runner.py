#!/usr/bin/env python3
"""Score a fetch tool against the 61 bot-detection sites in sites.py.

Modes:
  reader  GET http://127.0.0.1:3001/<url> on the locally running Jina Reader
          stand-alone crawler (see PIN.md for setup).
  sharp   sharp-search's own fetch.fetch(url)["text"]. Needs SHARP_SEARCH_PATH
          pointing at a checkout of azjhf-dev/sharp-search and must run where
          sharp-search's node/deno challenge wrapper works (its Docker image).

One request per URL, no retries, --gap seconds between submissions (default 1).
A page passes when the fetched text contains the page's own phrase.

Examples:
  python3 local-test/runner.py --mode reader --workers 1
  python3 local-test/runner.py --mode reader --workers 3
  SHARP_SEARCH_PATH=/opt/sharp-search python3 local-test/runner.py --mode sharp --workers 1
"""

import argparse
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sites import SITES

MAX_REASON = 76


def fetch_reader(url, base, timeout):
    req = Request(base.rstrip("/") + "/" + url, headers={"User-Agent": "curl/8.5"})
    with urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "replace")


def make_sharp_fetch():
    path = os.environ.get("SHARP_SEARCH_PATH")
    if not path:
        sys.exit("sharp mode needs SHARP_SEARCH_PATH=<checkout of azjhf-dev/sharp-search>")
    sys.path.insert(0, path)
    import fetch  # noqa: F401  sharp-search's own module

    def fetch_sharp(url, timeout):
        return fetch.fetch(url)["text"]

    return fetch_sharp


def failure(fetch_text, url, phrase):
    """Why the fetch failed, or None if the page's text has the phrase."""
    try:
        text = fetch_text(url)
    except HTTPError as error:
        try:
            body = error.read().decode("utf-8", "replace")
        except Exception:
            body = ""
        snippet = " ".join(body.split())[:MAX_REASON]
        return f"HTTP {error.code}" + (f': got "{snippet}"' if snippet else "")
    except URLError as error:
        return f"URL error: {error.reason}"
    except Exception as error:
        return (str(error) or repr(error)).removeprefix("could not load the page: ")
    if phrase.lower() in text.lower():
        return None
    return f'got "{" ".join(text.split())}"' if text.strip() else "empty page"


def egress_ip():
    try:
        with urlopen("https://api.ipify.org", timeout=10) as resp:
            return resp.read().decode().strip()
    except Exception:
        return "unknown (ipify unreachable)"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--mode", choices=["reader", "sharp"], default="reader")
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--base", default="http://127.0.0.1:3001", help="Reader HTTP/1 endpoint (reader mode)")
    parser.add_argument("--timeout", type=float, default=120, help="per-URL seconds (reader mode)")
    parser.add_argument("--gap", type=float, default=1.0, help="seconds between submissions")
    args = parser.parse_args()

    if args.mode == "reader":
        fetch_text = lambda url: fetch_reader(url, args.base, args.timeout)  # noqa: E731
    else:
        fetch_text = make_sharp_fetch()

    total = sum(len(sites) for sites in SITES.values())
    widest = max(len(sites) for sites in SITES.values())
    print(f"Egress IP: {egress_ip()}  (note whether this is a home or datacenter IP)")
    print(f"Mode: {args.mode}, workers: {args.workers}, gap: {args.gap}s, 1 request/URL, no retries")
    print(f"Fetching {total} pages behind bot detection\n")

    tasks = [(system, url, phrase) for system, sites in SITES.items() for url, phrase in sites]
    with ThreadPoolExecutor(args.workers) as pool:
        pending = []
        for system, url, phrase in tasks:
            pending.append((system, url, pool.submit(failure, fetch_text, url, phrase)))
            time.sleep(args.gap)
        results = {(system, url): fetched.result() for system, url, fetched in pending}

    failed = []
    for system, sites in SITES.items():
        print(f"  {system:<12}", end="", flush=True)
        passed = 0
        for url, _phrase in sites:
            reason = results[(system, url)]
            if reason is None:
                passed += 1
            else:
                failed.append((system, urlsplit(url).hostname.removeprefix("www."), reason))
            print("\u2713" if reason is None else "\u2717", end="", flush=True)
        print(f"{'':{widest - len(sites)}}  {passed}/{len(sites)}")

    if failed:
        print(f"\nFailed ({len(failed)})\n")
        for system, site, reason in failed:
            print(f"  {system:<12}{site:<20}{reason if len(reason) <= MAX_REASON else reason[:MAX_REASON - 2] + '...'}")

    passed = total - len(failed)
    print(f"\nScore: {passed}/{total} ({passed * 100 // total}%)")


if __name__ == "__main__":
    main()
