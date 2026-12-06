/**
 * Anubis bot-wall fallback (best-of-both build).
 *
 * Ported from the user-agent fallback in Belluxx/sharp-search v1.2.0 (src/fetch.py, MIT):
 * Anubis (https://anubis.techaro.lol) answers HTTP 200 with a proof-of-work page to browser-like
 * clients, but its default policy lets link-preview bots such as Slackbot through. When Reader's
 * first (Chrome-impersonating) fetch lands on an Anubis page, we refetch once with the Slackbot
 * link-expander UA and use that page if it is real content.
 *
 * No new dependencies. Not a solver: nothing from the challenge page is executed.
 */

export const ANUBIS_MARKER = 'id="anubis_version"';

// Same string sharp-search uses.
export const LINK_PREVIEW_UA = 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)';

// The Anubis challenge page is small (~7 KB); real pages that merely mention the marker are rare,
// and are not 200-OK pages with the marker inside a <script> tag at the top.
const SCAN_BYTES = 64 * 1024;

export function looksLikeAnubisChallenge(html: string | undefined | null): boolean {
    if (!html) {
        return false;
    }

    return html.slice(0, SCAN_BYTES).includes(ANUBIS_MARKER);
}

// Structural type: Node's buffer.Blob and the DOM Blob are not assignable to each other.
interface BlobLike {
    size: number;
    type: string;
    slice(start?: number, end?: number): { text(): Promise<string> };
}

export async function blobLooksLikeAnubisChallenge(blob: BlobLike | undefined | null): Promise<boolean> {
    if (!blob || !blob.size) {
        return false;
    }
    const type = (blob.type || '').toLowerCase();
    if (type && !type.startsWith('text/html') && !type.startsWith('application/xhtml+xml')) {
        return false;
    }

    return looksLikeAnubisChallenge(await blob.slice(0, SCAN_BYTES).text());
}

/** Header set for the fallback fetch: just the bot UA, none of the Chrome client hints. */
export function linkPreviewHeaders(): Record<string, string> {
    return {
        'User-Agent': LINK_PREVIEW_UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };
}
