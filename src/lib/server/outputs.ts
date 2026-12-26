import type { D1Database } from '@cloudflare/workers-types';
import { error } from '@sveltejs/kit';
import { listApproved } from './submissions';
import { blogUrlKey, parseHttpUrl } from './url';

/** How long a rendered page is reused before Apps Script is asked again. */
const CACHE_TTL_SECONDS = 60;
// When Apps Script fails, the last good page is served for this long after the TTL.
// Do not add s-maxage or must-revalidate: either one turns stale-if-error off.
const STALE_IF_ERROR_SECONDS = 60 * 60 * 24;
const FETCH_TIMEOUT_MS = 10_000;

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

/** Approved submissions that are not in the spreadsheet yet, numbered after its last entry */
async function loadApproved(db: D1Database, listed: Outputs['data']): Promise<Outputs['data']> {
	try {
		const listedUrls = new Set(listed.map((blog) => blog.blogUrl && blogUrlKey(blog.blogUrl)));
		const lastId = listed.reduce((last, blog) => Math.max(last, Number(blog.id) || 0), 0);
		return (await listApproved(db))
			.filter((blog) => !listedUrls.has(blogUrlKey(blog.blogUrl)))
			.map((blog, index) => ({ id: lastId + index + 1, ...blog }));
	} catch (cause) {
		// The spreadsheet entries are still worth showing
		console.error(cause);
		return [];
	}
}

/** Pass `db` to also list the submissions from the form */
export async function loadOutputs(
	url: string,
	fetch: typeof globalThis.fetch,
	setHeaders: (headers: Record<string, string>) => void,
	db?: D1Database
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

	if (db) outputs.data.push(...(await loadApproved(db, outputs.data)));

	// Read by Workers Cache only (see `cache` in wrangler.jsonc) and not sent to browsers.
	// Do not use `cache-control` here: the adapter would then also put the page into the
	// Cache API, which has no stale-if-error.
	setHeaders({
		'cloudflare-cdn-cache-control': `public, max-age=${CACHE_TTL_SECONDS}, stale-if-error=${STALE_IF_ERROR_SECONDS}`
	});

	return { responseData: outputs };
}
