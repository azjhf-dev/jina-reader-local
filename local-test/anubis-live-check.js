// Live check of the Anubis fallback through Reader's own CurlControl (no Chrome needed).
// Run after `npm run build`:  node local-test/anubis-live-check.js
// For each of the 3 Anubis sites: first fetch (Chrome-impersonating) should hit the challenge
// page, the link-preview refetch should return real content containing the pass phrase.
require('reflect-metadata');
const { CurlControl } = require('../build/services/curl');
const { blobLooksLikeAnubisChallenge, linkPreviewHeaders } = require('../build/services/anubis-fallback');

const SITES = [
    ['https://lore.kernel.org/lkml/', 'PATCH'],
    ['https://sourceware.org/bugzilla/describecomponents.cgi?product=glibc', 'libc'],
    ['https://trac.ffmpeg.org/wiki/Encode/H.264', 'libx264'],
];
const logger = { info() {}, warn() {}, error() {}, debug() {} };

async function main() {
    // Minimal stand-in for the DI container: only what urlToStream/sideLoadBlob touch.
    const curl = Object.create(CurlControl.prototype);
    Object.assign(curl, { asyncLocalContext: { ctx: {}, bridge: (_c, fn) => fn() }, blackHoleDetector: { itWorked() {} }, lifeCycleTrack: new WeakMap(), logger });
    curl.impersonateChrome(`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36`);
    let pass = 0;
    for (const [url, phrase] of SITES) {
        const a = await curl.sideLoadBlob(new URL(url)).catch((e) => ({ err: String(e) }));
        const firstIsChallenge = a.file ? await blobLooksLikeAnubisChallenge(a.file) : false;
        const b = await curl.sideLoadBlob(new URL(url), { bareHeaders: linkPreviewHeaders() }).catch((e) => ({ err: String(e) }));
        const text = b.file ? await b.file.text() : '';
        const ok = b.status === 200 && !(await blobLooksLikeAnubisChallenge(b.file)) && text.includes(phrase);
        pass += ok ? 1 : 0;
        console.log(ok ? 'PASS' : 'FAIL', url, '| first status', a.status ?? a.err, 'challenge:', firstIsChallenge, '| fallback status', b.status ?? b.err, 'bytes', text.length);
        await new Promise((r) => setTimeout(r, 3000));
    }
    console.log(`${pass}/${SITES.length}`);
    process.exit(pass === SITES.length ? 0 : 1);
}
setInterval(() => {}, 1000); // keep the loop alive: the libcurl binding does not
main().catch((e) => { console.error('ERR', e); process.exit(2); });
