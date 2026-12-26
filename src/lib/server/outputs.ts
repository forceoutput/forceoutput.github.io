import { error } from '@sveltejs/kit';
import { parseHttpUrl } from './url';

/** How long a rendered page is reused before Apps Script is asked again. */
const CACHE_TTL_SECONDS = 60;
// When Apps Script fails, the last good page is served for this long after the TTL.
// Do not add s-maxage or must-revalidate: either one turns stale-if-error off.
const STALE_IF_ERROR_SECONDS = 60 * 60 * 24;
const FETCH_TIMEOUT_MS = 10_000;

// Read by Workers Cache only (see `cache` in wrangler.jsonc) and not sent to browsers.
// Do not use `cache-control` here: the adapter would then also put the page into the
// Cache API, which has no stale-if-error.
export const CACHE_HEADERS = {
	'cloudflare-cdn-cache-control': `public, max-age=${CACHE_TTL_SECONDS}, stale-if-error=${STALE_IF_ERROR_SECONDS}`
};

type Outputs = {
	status: 'success';
	data: {
		id: number;
		name: string;
		profileUrl?: string;
		blogTitle: string;
		blogUrl?: string;
	}[];
	release: {
		id: number;
		name: string;
		profileUrl?: string;
		releaseTitle: string;
		releaseUrl?: string;
	}[];
};

/** Spreadsheet cells can hold anything. Without a URL, the entry is shown without a link. */
function httpUrlOrNothing(value: unknown) {
	return parseHttpUrl(String(value).trim())?.href;
}

/** The posts and releases in the spreadsheet of one year */
export async function loadOutputs(
	url: string,
	fetch: typeof globalThis.fetch,
	setHeaders: (headers: Record<string, string>) => void
) {
	let outputs: Outputs;

	try {
		const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
		if (!res.ok) throw new Error(`Apps Script responded with ${res.status}`);
		outputs = await res.json();
		// Apps Script can report a failure with status 200
		if (!Array.isArray(outputs.data) || !Array.isArray(outputs.release)) {
			throw new Error('Apps Script responded with an unexpected body');
		}
	} catch (cause) {
		console.error(cause);
		// A 5xx makes Workers Cache fall back to the last good page, if it has one
		error(503, 'Woops! Kleshas are still there. Please try again later.');
	}

	for (const blog of outputs.data) {
		blog.profileUrl = httpUrlOrNothing(blog.profileUrl);
		blog.blogUrl = httpUrlOrNothing(blog.blogUrl);
	}
	for (const release of outputs.release) {
		release.profileUrl = httpUrlOrNothing(release.profileUrl);
		release.releaseUrl = httpUrlOrNothing(release.releaseUrl);
	}

	setHeaders(CACHE_HEADERS);

	return { responseData: outputs };
}
