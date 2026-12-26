import { readText, textError } from '$lib/server/submissions';
import { MAX_HEADERS, readHeaders } from '$lib/server/webhook-headers';
import { webhookUrlError } from '$lib/server/webhook-url';
import {
	addWebhook,
	deleteWebhook,
	getWebhookHeaders,
	listWebhooks,
	MAX_WEBHOOKS,
	setWebhookHeaders,
	testWebhook
} from '$lib/server/webhooks';
import { LIMITS } from '$lib/submission';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	const limits = { max: MAX_WEBHOOKS, maxHeaders: MAX_HEADERS };
	try {
		return { ...limits, webhooks: await listWebhooks(platform!.env.DB) };
	} catch (cause) {
		// Most likely the migration has not been applied yet
		console.error(cause);
		return { ...limits, webhooks: undefined };
	}
};

const LIST = '/admin/webhooks';
const NOT_FOUND = 'webhook が見つかりません。';

/** Without the URL and the headers, because they are secrets */
const refuse = (status: number, message: string, name = '') => fail(status, { name, message });

/** Returns undefined when the database refuses, most likely because a migration is missing */
async function save<T>(write: () => Promise<T>) {
	try {
		return { result: await write() };
	} catch (cause) {
		console.error(cause);
	}
}

const notSaved = (name?: string) =>
	refuse(
		503,
		'保存できませんでした。データベースのマイグレーションが適用されているか確認してください。',
		name
	);

export const actions: Actions = {
	add: async ({ request, locals, platform }) => {
		const form = await request.formData();
		const name = readText(form, 'name');
		const url = readText(form, 'url');

		const nameError = textError(name, LIMITS.name);
		if (nameError) return refuse(400, `名前: ${nameError}`, name);
		const urlError = textError(url, LIMITS.url) ?? webhookUrlError(url);
		if (urlError) return refuse(400, `URL: ${urlError}`, name);
		const input = readHeaders(form);
		if ('error' in input) return refuse(400, input.error, name);

		const saved = await save(() =>
			addWebhook(platform!.env.DB, {
				name,
				url,
				headers: input.headers,
				createdBy: locals.user.email
			})
		);
		if (!saved) return notSaved(name);
		if (!saved.result) {
			return refuse(409, `この URL は登録済みか、上限の${MAX_WEBHOOKS}件に達しています。`, name);
		}
		redirect(303, LIST);
	},
	headers: async ({ request, platform }) => {
		const db = platform!.env.DB;
		const form = await request.formData();
		const id = Number(readText(form, 'id'));
		const stored = await getWebhookHeaders(db, id);
		if (!stored) return refuse(404, NOT_FOUND);
		const input = readHeaders(form, stored);
		if ('error' in input) return refuse(400, input.error);

		if (!(await save(() => setWebhookHeaders(db, id, input.headers)))) return notSaved();
		redirect(303, LIST);
	},
	delete: async ({ request, platform }) => {
		const id = Number(readText(await request.formData(), 'id'));
		await deleteWebhook(platform!.env.DB, id);
		redirect(303, LIST);
	},
	test: async ({ request, platform, url }) => {
		const id = Number(readText(await request.formData(), 'id'));
		const sent = await testWebhook(platform!.env.DB, id, {
			event: 'webhook.test',
			blogTitle: 'テスト',
			blogUrl: `${url.origin}/`,
			submittedAt: new Date().toISOString(),
			adminUrl: `${url.origin}/admin`
		});
		if (!sent) return refuse(404, NOT_FOUND);
		redirect(303, LIST);
	}
};
