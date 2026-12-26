import { CACHE_HEADERS } from '$lib/server/outputs';
import { renderPage } from '$lib/server/page2026/page';
import { listApproved } from '$lib/server/submissions';
import type { RequestHandler } from './$types';

const HEADERS = {
	'content-type': 'text/html; charset=UTF-8',
	// The page has no scripts, and it shows text that visitors sent in
	'content-security-policy':
		"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
};

/**
 * The page of 2026. It is not a Svelte page, because SvelteKit wraps those in HTML5.
 *
 * It lists every approved submission: the form opened in December 2026, and the posts of the
 * earlier years are in their own spreadsheets.
 */
export const GET: RequestHandler = async ({ platform }) => {
	try {
		if (!platform) throw new Error('There is no D1 binding');
		const approved = await listApproved(platform.env.DB);
		return new Response(renderPage(approved), { headers: { ...HEADERS, ...CACHE_HEADERS } });
	} catch (cause) {
		console.error(cause);
		// A 5xx makes Workers Cache fall back to the last good page, if it has one
		return new Response(renderPage(undefined), { status: 503, headers: HEADERS });
	}
};
