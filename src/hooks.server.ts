import { authenticate } from '$lib/server/access';
import type { Handle } from '@sveltejs/kit';

/** Every route in this group needs a Cloudflare Access login */
const ACCESS_GROUP = '/(access)/';

const REFUSALS = {
	401: 'ログインが必要です。',
	403: 'このページを開く権限がありません。',
	503: 'ただいまログインを確認できません。時間をおいてもう一度お試しください。'
};

const PRIVATE_HEADERS = {
	'cache-control': 'private, no-store',
	'content-security-policy': "frame-ancestors 'none'"
};

export const handle: Handle = async ({ event, resolve }) => {
	const routeId = event.route.id;
	if (!routeId?.startsWith(ACCESS_GROUP)) return resolve(event);

	// Checked here and not in `load`, because form actions run without `load`
	const area = routeId.startsWith(`${ACCESS_GROUP}admin`) ? 'admin' : 'member';
	const auth = event.platform
		? await authenticate(event.request, event.platform.env, area)
		: ({ ok: false, status: 503 } as const);

	if (!auth.ok) {
		return new Response(
			`<!doctype html><html lang="ja"><meta charset="utf-8"><title>${auth.status}</title><p>${REFUSALS[auth.status]}</p><p><a href="/">一覧へ戻る</a></p></html>`,
			{
				status: auth.status,
				headers: { ...PRIVATE_HEADERS, 'content-type': 'text/html; charset=utf-8' }
			}
		);
	}

	event.locals.user = auth.user;
	const response = await resolve(event);
	for (const [name, value] of Object.entries(PRIVATE_HEADERS)) response.headers.set(name, value);
	return response;
};
