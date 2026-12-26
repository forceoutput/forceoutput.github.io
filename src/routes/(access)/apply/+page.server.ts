import {
	createSubmission,
	readText,
	type SubmissionErrors,
	validateSubmission
} from '$lib/server/submissions';
import { notifyWebhooks } from '$lib/server/webhooks';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, locals, platform, url }) => {
		const form = await request.formData();
		const values = {
			name: readText(form, 'name'),
			profileUrl: readText(form, 'profileUrl'),
			blogTitle: readText(form, 'blogTitle'),
			blogUrl: readText(form, 'blogUrl')
		};

		const errors = validateSubmission(values);
		if (errors) return fail(400, { values, errors });

		const result = await createSubmission(platform!.env.DB, locals.user.email, values);
		if (result === 'duplicate') {
			const errors: SubmissionErrors = {
				blogUrl: 'この記事はすでに申請されているか、一覧に載っています。'
			};
			return fail(409, { values, errors });
		}
		if (result === 'limited') {
			return fail(429, {
				values,
				message: '申請の数が上限に達しました。時間をおいてもう一度お試しください。'
			});
		}

		// After the response, so that a slow or broken webhook does not hold up the applicant
		platform!.ctx.waitUntil(
			notifyWebhooks(platform!.env.DB, {
				event: 'submission.created',
				blogTitle: values.blogTitle,
				blogUrl: values.blogUrl,
				submittedAt: new Date().toISOString(),
				adminUrl: `${url.origin}/admin`
			})
		);
		redirect(303, '/my?submitted');
	}
};
