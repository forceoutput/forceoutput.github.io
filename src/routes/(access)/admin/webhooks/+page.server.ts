import { readText, textError } from '$lib/server/submissions';
import { webhookUrlError } from '$lib/server/webhook-url';
import {
	addWebhook,
	deleteWebhook,
	listWebhooks,
	MAX_WEBHOOKS,
	testWebhook
} from '$lib/server/webhooks';
import { LIMITS } from '$lib/submission';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	try {
		return { max: MAX_WEBHOOKS, webhooks: await listWebhooks(platform!.env.DB) };
	} catch (cause) {
		// Most likely the migration has not been applied yet
		console.error(cause);
		return { max: MAX_WEBHOOKS, webhooks: undefined };
	}
};

const LIST = '/admin/webhooks';

export const actions: Actions = {
	add: async ({ request, locals, platform }) => {
		const form = await request.formData();
		const name = readText(form, 'name');
		const url = readText(form, 'url');
		// The URL is a secret, so it is not sent back to the form
		const refuse = (status: number, message: string) => fail(status, { name, message });

		const nameError = textError(name, LIMITS.name);
		if (nameError) return refuse(400, `名前: ${nameError}`);
		const urlError = textError(url, LIMITS.url) ?? webhookUrlError(url);
		if (urlError) return refuse(400, `URL: ${urlError}`);

		const added = await addWebhook(platform!.env.DB, { name, url, createdBy: locals.user.email });
		if (!added) {
			return refuse(409, `この URL は登録済みか、上限の${MAX_WEBHOOKS}件に達しています。`);
		}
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
		if (!sent) return fail(404, { name: '', message: 'webhook が見つかりません。' });
		redirect(303, LIST);
	}
};
