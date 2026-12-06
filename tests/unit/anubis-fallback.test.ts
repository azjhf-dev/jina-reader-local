/**
 * Tests for the Anubis link-preview fallback helpers. Pure logic, no network.
 * Imports from the compiled build/ output like the other unit tests.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
    ANUBIS_MARKER, LINK_PREVIEW_UA, blobLooksLikeAnubisChallenge, linkPreviewHeaders, looksLikeAnubisChallenge
} from '../../build/services/anubis-fallback';

const CHALLENGE = `<!doctype html><html><head><title>Making sure you're not a bot!</title><script ${ANUBIS_MARKER} type="application/json">"v1.28.2"</script><script id="anubis_challenge" type="application/json">{}</script></head><body></body></html>`;
const REAL = '<!doctype html><html><head><title>PATCH list</title></head><body><h1>lkml</h1></body></html>';

describe('looksLikeAnubisChallenge', () => {
    it('detects the Anubis challenge page', () => {
        assert.strictEqual(looksLikeAnubisChallenge(CHALLENGE), true);
    });
    it('ignores normal pages and empty input', () => {
        assert.strictEqual(looksLikeAnubisChallenge(REAL), false);
        assert.strictEqual(looksLikeAnubisChallenge(''), false);
        assert.strictEqual(looksLikeAnubisChallenge(undefined), false);
    });
    it('ignores a marker that appears only after the scan window', () => {
        assert.strictEqual(looksLikeAnubisChallenge('x'.repeat(70 * 1024) + ANUBIS_MARKER), false);
    });
});

describe('blobLooksLikeAnubisChallenge', () => {
    it('detects a challenge in an HTML blob', async () => {
        assert.strictEqual(await blobLooksLikeAnubisChallenge(new Blob([CHALLENGE], { type: 'text/html' }) as any), true);
    });
    it('passes a real HTML blob', async () => {
        assert.strictEqual(await blobLooksLikeAnubisChallenge(new Blob([REAL], { type: 'text/html' }) as any), false);
    });
    it('skips non-HTML blobs even if they contain the marker', async () => {
        assert.strictEqual(await blobLooksLikeAnubisChallenge(new Blob([CHALLENGE], { type: 'application/pdf' }) as any), false);
    });
    it('handles missing and empty blobs', async () => {
        assert.strictEqual(await blobLooksLikeAnubisChallenge(undefined), false);
        assert.strictEqual(await blobLooksLikeAnubisChallenge(new Blob([], { type: 'text/html' }) as any), false);
    });
});

describe('linkPreviewHeaders', () => {
    it('sends only the link-preview UA and a plain Accept, with no Chrome client hints', () => {
        const h = linkPreviewHeaders();
        assert.strictEqual(h['User-Agent'], LINK_PREVIEW_UA);
        assert.ok(LINK_PREVIEW_UA.startsWith('Slackbot-LinkExpanding'));
        assert.deepStrictEqual(Object.keys(h).sort(), ['Accept', 'User-Agent']);
    });
});
