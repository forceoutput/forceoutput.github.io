import type { D1Database } from '@cloudflare/workers-types';
import { LIMITS, type Submission, type SubmissionStatus } from '$lib/submission';

/** Per applicant. Wide enough for someone who submits a day's worth of posts at once. */
const MAX_PER_HOUR = 20;
const MAX_PENDING = 50;
const ADMIN_LIST_LIMIT = 200;

export type SubmissionInput = Pick<Submission, 'name' | 'profileUrl' | 'blogTitle' | 'blogUrl'>;
export type SubmissionErrors = Partial<Record<keyof SubmissionInput, string>>;

const COLUMNS = `id, email, name, profile_url AS profileUrl, blog_title AS blogTitle,
	blog_url AS blogUrl, status, created_at AS createdAt, reviewed_at AS reviewedAt,
	reviewed_by AS reviewedBy, rejection_note AS rejectionNote`;

export function readText(form: FormData, field: string) {
	const value = form.get(field);
	return typeof value === 'string' ? value.trim() : '';
}

function textError(value: string, max: number) {
	if (!value) return '入力してください。';
	if ([...value].length > max) return `${max}文字以内で入力してください。`;
	if (/\p{Cc}/u.test(value)) return '使用できない文字が含まれています。';
}

function parseHttpUrl(value: string) {
	const url = URL.canParse(value) ? new URL(value) : undefined;
	if (!url || !['http:', 'https:'].includes(url.protocol)) return undefined;
	if (url.username || url.password || !url.hostname.includes('.')) return undefined;
	return url;
}

function urlError(value: string) {
	const error = textError(value, LIMITS.url);
	if (error) return error;
	if (!parseHttpUrl(value)) return 'http:// または https:// で始まる URL を入力してください。';
}

export function validateSubmission(input: SubmissionInput) {
	const errors: SubmissionErrors = {
		name: textError(input.name, LIMITS.name),
		profileUrl: urlError(input.profileUrl),
		blogTitle: textError(input.blogTitle, LIMITS.blogTitle),
		blogUrl: urlError(input.blogUrl)
	};
	return Object.values(errors).some(Boolean) ? errors : undefined;
}

/** Two URLs with the same key are treated as the same post */
export function blogUrlKey(value: string) {
	const url = parseHttpUrl(value.trim());
	return url ? url.host + url.pathname.replace(/\/+$/, '') + url.search : value;
}

function isDuplicateError(cause: unknown) {
	return cause instanceof Error && cause.message.includes('UNIQUE constraint failed');
}

export async function createSubmission(
	db: D1Database,
	email: string,
	input: SubmissionInput
): Promise<'created' | 'duplicate' | 'limited'> {
	try {
		// The limits are part of the INSERT so that parallel requests cannot pass them together
		const { meta } = await db
			.prepare(
				`INSERT INTO submissions (email, name, profile_url, blog_title, blog_url, blog_url_key)
				SELECT ?1, ?2, ?3, ?4, ?5, ?6
				WHERE (SELECT COUNT(*) FROM submissions WHERE email = ?1
						AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')) < ?7
					AND (SELECT COUNT(*) FROM submissions WHERE email = ?1 AND status = 'pending') < ?8`
			)
			.bind(
				email,
				input.name,
				new URL(input.profileUrl).href,
				input.blogTitle,
				new URL(input.blogUrl).href,
				blogUrlKey(input.blogUrl),
				MAX_PER_HOUR,
				MAX_PENDING
			)
			.run();
		return meta.changes > 0 ? 'created' : 'limited';
	} catch (cause) {
		if (isDuplicateError(cause)) return 'duplicate';
		throw cause;
	}
}

export async function listByApplicant(db: D1Database, email: string) {
	const { results } = await db
		.prepare(`SELECT ${COLUMNS} FROM submissions WHERE email = ? ORDER BY id DESC`)
		.bind(email)
		.all<Submission>();
	return results;
}

export async function listByStatus(db: D1Database, status: SubmissionStatus) {
	// Oldest first while waiting, latest decision first afterwards
	const order = status === 'pending' ? 'id' : 'reviewed_at DESC, id DESC';
	const { results } = await db
		.prepare(`SELECT ${COLUMNS} FROM submissions WHERE status = ? ORDER BY ${order} LIMIT ?`)
		.bind(status, ADMIN_LIST_LIMIT)
		.all<Submission>();
	return results;
}

/** For the public list: only the columns that anyone may see */
export async function listApproved(db: D1Database) {
	const { results } = await db
		.prepare(
			`SELECT name, profile_url AS profileUrl, blog_title AS blogTitle, blog_url AS blogUrl
			FROM submissions WHERE status = 'approved' ORDER BY reviewed_at, id`
		)
		.all<SubmissionInput>();
	return results;
}

export async function reviewSubmission(
	db: D1Database,
	id: number,
	review: { status: 'approved' | 'rejected'; reviewer: string; note: string | null }
): Promise<'reviewed' | 'duplicate' | 'not-found'> {
	try {
		const { meta } = await db
			.prepare(
				`UPDATE submissions SET status = ?2, reviewed_by = ?3, rejection_note = ?4,
					reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
				WHERE id = ?1 AND status != ?2`
			)
			.bind(id, review.status, review.reviewer, review.note)
			.run();
		return meta.changes > 0 ? 'reviewed' : 'not-found';
	} catch (cause) {
		if (isDuplicateError(cause)) return 'duplicate';
		throw cause;
	}
}
