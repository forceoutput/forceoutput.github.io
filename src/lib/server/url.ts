const TRACKING_PARAM = /^(utm(_.*)?|fbclid|gclid|yclid|msclkid|igshid|mc_cid|mc_eid)$/i;

export function parseHttpUrl(value: string) {
	const url = URL.canParse(value) ? new URL(value) : undefined;
	if (!url || !['http:', 'https:'].includes(url.protocol)) return undefined;
	if (url.username || url.password || !url.hostname.includes('.')) return undefined;
	return url;
}

function pageOf(url: URL) {
	return url.host.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '');
}

/** The same for URLs that differ only in scheme, `www.`, trailing slash, fragment or tracking */
export function blogUrlKey(value: string) {
	const url = parseHttpUrl(value.trim());
	if (!url) return value;
	for (const name of [...url.searchParams.keys()]) {
		if (TRACKING_PARAM.test(name)) url.searchParams.delete(name);
	}
	url.searchParams.sort();
	return pageOf(url) + url.search;
}

/**
 * Also ignores upper and lower case and the rest of the query, so different posts can share a
 * hint. A query on the top page (`/?p=123`) is kept, because it is what selects the post there.
 */
export function blogUrlHint(value: string) {
	const url = parseHttpUrl(value.trim());
	if (!url || url.pathname === '/') return blogUrlKey(value).toLowerCase();
	return pageOf(url).toLowerCase();
}
