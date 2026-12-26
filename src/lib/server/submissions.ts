import type { D1Database } from '@cloudflare/workers-types';
import { CLOSES_AT } from '$lib/deadline';
import {
	LIMITS,
	type OwnSubmission,
	type PossibleDuplicate,
	type Submission,
	type SubmissionStatus
} from '$lib/submission';
import { blogUrlHint, blogUrlKey, parseHttpUrl } from './url';

/** Per applicant. Wide enough for someone who submits a day's worth of posts at once. */
const MAX_PER_HOUR = 20;
const MAX_PENDING = 50;
const PAGE_SIZE = 50;
const MAX_DUPLICATES = 200;

export type SubmissionInput = Pick<Submission, 'name' | 'profileUrl' | 'blogTitle' | 'blogUrl'>;
export type SubmissionErrors = Partial<Record<keyof SubmissionInput, string>>;

const COLUMNS = `id, email, name, profile_url AS profileUrl, blog_title AS blogTitle,
	blog_url AS blogUrl, status, created_at AS createdAt, reviewed_at AS reviewedAt,
	reviewed_by AS reviewedBy, rejection_note AS rejectionNote`;

/**
 * Runs a query with the columns of migration 0004, or without them while the database is still
 * waiting for it, so that a deploy ahead of the migration does not break the pages.
 */
async function withNewColumns<T>(query: (migrated: boolean) => Promise<T>) {
	try {
		return await query(true);
	} catch (cause) {
		const missing =
			cause instanceof Error && /no (such )?column.*(mostly_ai|article_number)/.test(cause.message);
		if (!missing) throw cause;
		console.warn('Migration 0004 is not applied: mostly_ai and article_number are left out');
		return query(false);
	}
}

const newColumns = (migrated: boolean) =>
	migrated
		? 'mostly_ai AS mostlyAi, article_number AS articleNumber'
		: 'NULL AS mostlyAi, NULL AS articleNumber';

/**
 * The number of a new submission: this year's submissions by everyone in Japan time, without the
 * rejected ones, plus one. Part of the INSERT, so that two at once cannot get the same number.
 */
const NEXT_ARTICLE_NUMBER = `(SELECT COUNT(*) + 1 FROM submissions WHERE status != 'rejected'
	AND strftime('%Y', created_at, '+9 hours') = strftime('%Y', 'now', '+9 hours'))`;

export function readText(form: FormData, field: string) {
	const value = form.get(field);
	return typeof value === 'string' ? value.trim() : '';
}

// Emoji such as a family are joined with U+200D, and kanji variants use variation selectors
const EMOJI_JOINER = /(?<=\p{Emoji}[\p{Emoji_Modifier}\uFE0F]?)\u200D(?=\p{Emoji})/gu;
const VARIATION_SELECTOR = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu;
/** Control, zero-width, bidirectional and other characters that cannot be seen */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u;

export function textError(value: string, max: number) {
	const visible = value.replace(EMOJI_JOINER, '').replace(VARIATION_SELECTOR, '').trim();
	if (!visible) return '入力してください。';
	if ([...value].length > max) return `${max}文字以内で入力してください。`;
	if (INVISIBLE.test(visible)) return '使用できない文字（見えない文字など）が含まれています。';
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

function isDuplicateError(cause: unknown) {
	return cause instanceof Error && cause.message.includes('UNIQUE constraint failed');
}

export async function createSubmission(
	db: D1Database,
	email: string,
	input: SubmissionInput,
	mostlyAi: boolean
): Promise<'created' | 'duplicate' | 'limited' | 'closed'> {
	try {
		const key = blogUrlKey(input.blogUrl);
		const approved = await db
			.prepare(`SELECT 1 FROM submissions WHERE blog_url_key = ? AND status = 'approved'`)
			.bind(key)
			.first();
		if (approved) return 'duplicate';

		// The limits are part of the INSERT so that parallel requests cannot pass them together, and
		// so is the deadline, so that created_at is never past it
		const closesAt = CLOSES_AT.toISOString();
		const insert = (migrated: boolean) =>
			db
				.prepare(
					`INSERT INTO submissions (email, name, profile_url, blog_title, blog_url,
						blog_url_key, blog_url_hint${migrated ? ', mostly_ai, article_number' : ''})
					SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7${migrated ? `, ?11, ${NEXT_ARTICLE_NUMBER}` : ''}
					WHERE (SELECT COUNT(*) FROM submissions WHERE email = ?1
							AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')) < ?8
						AND (SELECT COUNT(*) FROM submissions WHERE email = ?1 AND status = 'pending') < ?9
						AND strftime('%Y-%m-%dT%H:%M:%fZ', 'now') < ?10`
				)
				.bind(
					email,
					input.name,
					new URL(input.profileUrl).href,
					input.blogTitle,
					new URL(input.blogUrl).href,
					key,
					blogUrlHint(input.blogUrl),
					MAX_PER_HOUR,
					MAX_PENDING,
					closesAt,
					...(migrated ? [Number(mostlyAi)] : [])
				)
				.run();
		const { meta } = await withNewColumns(insert);
		if (meta.changes > 0) return 'created';
		const late = await db
			.prepare(`SELECT 1 WHERE strftime('%Y-%m-%dT%H:%M:%fZ', 'now') >= ?`)
			.bind(closesAt)
			.first();
		return late ? 'closed' : 'limited';
	} catch (cause) {
		if (isDuplicateError(cause)) return 'duplicate';
		throw cause;
	}
}

export async function listByApplicant(db: D1Database, email: string) {
	const { results } = await withNewColumns((migrated) =>
		db
			.prepare(
				`SELECT id, blog_title AS blogTitle, blog_url AS blogUrl, status,
					created_at AS createdAt, rejection_note AS rejectionNote,
					${newColumns(migrated)}
				FROM submissions WHERE email = ? ORDER BY id DESC`
			)
			.bind(email)
			.all<OwnSubmission>()
	);
	return results;
}

export async function countByStatus(db: D1Database) {
	const { results } = await db
		.prepare('SELECT status, COUNT(*) AS count FROM submissions GROUP BY status')
		.all<{ status: SubmissionStatus; count: number }>();
	const counts: Record<SubmissionStatus, number> = { pending: 0, approved: 0, rejected: 0 };
	for (const { status, count } of results) counts[status] = count;
	return counts;
}

/** `page` starts at 1 and is moved into the range that exists */
export async function listByStatus(
	db: D1Database,
	status: SubmissionStatus,
	page: number,
	total: number
) {
	const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
	const current = Math.min(Math.max(1, page), pages);
	// Oldest first while waiting, latest decision first afterwards
	const order = status === 'pending' ? 'id' : 'reviewed_at DESC, id DESC';
	const { results } = await withNewColumns((migrated) =>
		db
			.prepare(
				`SELECT ${COLUMNS}, ${newColumns(migrated)},
					(SELECT COUNT(*) FROM submissions AS other
					WHERE other.email = submissions.email AND other.status = 'pending') AS pendingCount
				FROM submissions WHERE status = ? ORDER BY ${order} LIMIT ? OFFSET ?`
			)
			.bind(status, PAGE_SIZE, (current - 1) * PAGE_SIZE)
			.all<Submission & { pendingCount: number }>()
	);
	return { submissions: results, page: current, pages };
}

/** Other submissions, not rejected, that look like the same post as one of `ids` */
export async function findPossibleDuplicates(db: D1Database, ids: number[]) {
	const { results } = await db
		.prepare(
			`SELECT own.id AS ownId, other.id, other.email, other.blog_title AS blogTitle,
				other.blog_url AS blogUrl, other.status
			FROM submissions AS own
			JOIN submissions AS other ON other.blog_url_hint = own.blog_url_hint
				AND other.id != own.id AND other.status != 'rejected'
			WHERE own.id IN (SELECT value FROM json_each(?))
			ORDER BY other.status = 'approved' DESC, other.id LIMIT ?`
		)
		.bind(JSON.stringify(ids), MAX_DUPLICATES)
		.all<PossibleDuplicate & { ownId: number }>();
	return Map.groupBy(results, (duplicate) => duplicate.ownId);
}

/**
 * For the public list: only the columns that anyone may see, and the output power (OP) of all posts
 * together. A post declared as mostly by AI is worth 0.1 OP, any other 1 OP. The sum is in tenths
 * of an OP, so that it stays an integer.
 */
export async function listApproved(db: D1Database) {
	const { results } = await withNewColumns((migrated) =>
		db
			.prepare(
				`SELECT name, profile_url AS profileUrl, blog_title AS blogTitle, blog_url AS blogUrl,
					reviewed_at AS listedAt,
					${migrated ? 'CASE WHEN mostly_ai = 1 THEN 1 ELSE 10 END' : '10'} AS powerTenths
				FROM submissions WHERE status = 'approved' ORDER BY reviewed_at, id`
			)
			.all<SubmissionInput & { listedAt: string; powerTenths: number }>()
	);
	let powerTenths = 0;
	const posts = results.map(({ powerTenths: tenths, ...post }) => {
		powerTenths += tenths;
		return post;
	});
	return { posts, powerTenths };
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

export async function rejectAllPending(
	db: D1Database,
	email: string,
	review: { reviewer: string; note: string | null }
) {
	const { meta } = await db
		.prepare(
			`UPDATE submissions SET status = 'rejected', reviewed_by = ?2, rejection_note = ?3,
				reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
			WHERE email = ?1 AND status = 'pending'`
		)
		.bind(email, review.reviewer, review.note)
		.run();
	return meta.changes;
}
