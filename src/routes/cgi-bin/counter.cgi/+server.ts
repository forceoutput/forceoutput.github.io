import { countView, drawCounter, readViews } from '$lib/server/page2026/counter';
import type { RequestEvent, RequestHandler } from './$types';

/** Keeps one visitor from using up the daily D1 writes, which /apply needs too */
async function mayCount({ platform, request, getClientAddress }: RequestEvent) {
	if (request.method !== 'GET') return false;
	const result = await platform?.env.COUNTER_LIMIT?.limit({ key: getClientAddress() });
	return result?.success ?? true;
}

/** The access counter: an image of its own, so that the cached page can show a live number */
export const GET: RequestHandler = async (event) => {
	let views: number | undefined;
	try {
		const db = event.platform?.env.DB;
		if (db) views = (await mayCount(event)) ? await countView(db) : await readViews(db);
	} catch (cause) {
		// Without a number the image shows dashes
		console.error(cause);
	}
	return new Response(drawCounter(views), {
		headers: { 'content-type': 'image/gif', 'cache-control': 'no-store' }
	});
};
