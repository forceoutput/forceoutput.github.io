import { listByStatus, readText, reviewSubmission } from '$lib/server/submissions';
import { LIMITS } from '$lib/submission';
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	const db = platform!.env.DB;
	const [pending, approved, rejected] = await Promise.all([
		listByStatus(db, 'pending'),
		listByStatus(db, 'approved'),
		listByStatus(db, 'rejected')
	]);
	return { pending, approved, rejected };
};

async function review(event: RequestEvent, status: 'approved' | 'rejected') {
	const form = await event.request.formData();
	const id = Number(readText(form, 'id'));
	const note = status === 'rejected' ? readText(form, 'note') : '';
	if (!Number.isSafeInteger(id) || id <= 0)
		return fail(400, { message: '申請を指定してください。' });
	if ([...note].length > LIMITS.rejectionNote) {
		return fail(400, { message: `理由は${LIMITS.rejectionNote}文字以内で入力してください。` });
	}

	const result = await reviewSubmission(event.platform!.env.DB, id, {
		status,
		reviewer: event.locals.user.email,
		note: note || null
	});
	if (result === 'not-found') {
		return fail(404, { message: '申請が見つからないか、すでに処理されています。' });
	}
	if (result === 'duplicate') {
		return fail(409, { message: '同じ記事の別の申請が承認待ちまたは承認済みです。' });
	}
	redirect(303, '/admin');
}

export const actions: Actions = {
	approve: (event) => review(event, 'approved'),
	reject: (event) => review(event, 'rejected')
};
