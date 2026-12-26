import {
	countByStatus,
	findPossibleDuplicates,
	listByStatus,
	readText,
	rejectAllPending,
	reviewSubmission
} from '$lib/server/submissions';
import { LIMITS, type SubmissionStatus } from '$lib/submission';
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** The list that is open. The forms keep it in the URL, so a decision returns to it. */
function readView(url: URL) {
	const requested = url.searchParams.get('status');
	const status: SubmissionStatus =
		requested === 'approved' || requested === 'rejected' ? requested : 'pending';
	const page = Number(url.searchParams.get('page'));
	return { status, page: Number.isSafeInteger(page) ? page : 1 };
}

export const load: PageServerLoad = async ({ platform, url }) => {
	const db = platform!.env.DB;
	const view = readView(url);
	const counts = await countByStatus(db);
	const list = await listByStatus(db, view.status, view.page, counts[view.status]);
	const duplicates = await findPossibleDuplicates(
		db,
		list.submissions.map((submission) => submission.id)
	);
	return {
		status: view.status,
		counts,
		page: list.page,
		pages: list.pages,
		submissions: list.submissions.map((submission) => ({
			...submission,
			duplicates: duplicates.get(submission.id) ?? []
		}))
	};
};

function returnToList(url: URL): never {
	const { status, page } = readView(url);
	redirect(303, `/admin?status=${status}&page=${page}`);
}

function readNote(form: FormData) {
	const note = readText(form, 'note');
	return [...note].length > LIMITS.rejectionNote ? undefined : { note: note || null };
}

const noteTooLong = () =>
	fail(400, { message: `理由は${LIMITS.rejectionNote}文字以内で入力してください。` });

async function review(event: RequestEvent, status: 'approved' | 'rejected') {
	const form = await event.request.formData();
	const id = Number(readText(form, 'id'));
	if (!Number.isSafeInteger(id) || id <= 0)
		return fail(400, { message: '申請を指定してください。' });
	const input = status === 'rejected' ? readNote(form) : { note: null };
	if (!input) return noteTooLong();

	const result = await reviewSubmission(event.platform!.env.DB, id, {
		status,
		reviewer: event.locals.user.email,
		note: input.note
	});
	if (result === 'not-found') {
		return fail(404, { message: '申請が見つからないか、すでに処理されています。' });
	}
	if (result === 'duplicate') {
		return fail(409, { message: '同じ記事の別の申請がすでに承認されています。' });
	}
	returnToList(event.url);
}

export const actions: Actions = {
	approve: (event) => review(event, 'approved'),
	reject: (event) => review(event, 'rejected'),
	rejectAll: async ({ request, locals, platform, url }) => {
		const form = await request.formData();
		const email = readText(form, 'email');
		const input = readNote(form);
		if (!input) return noteTooLong();

		const rejected = await rejectAllPending(platform!.env.DB, email, {
			reviewer: locals.user.email,
			note: input.note
		});
		if (rejected === 0) return fail(404, { message: 'この申請者の承認待ちはありません。' });
		returnToList(url);
	}
};
