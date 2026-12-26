import type { D1Database } from '@cloudflare/workers-types';
import { parseHeaders, type WebhookHeader } from './webhook-headers';
import { webhookBody, type WebhookEvent } from './webhook-message';
import { maskWebhookUrl } from './webhook-url';

/** A Worker has at most 6 open connections, so all of them can be sent at the same time */
export const MAX_WEBHOOKS = 5;
const TIMEOUT_MS = 5000;

/** `headers` is missing until migration 0005 has been applied, so read rows with `SELECT *` */
type Target = { id: number; url: string; headers?: string };

/** Without the URL and the header values, which are not shown again after they were saved */
export type Webhook = {
	id: number;
	name: string;
	maskedUrl: string;
	headerNames: string[];
	createdAt: string;
	createdBy: string;
	lastSentAt: string | null;
	lastResult: string | null;
	lastFailedAt: string | null;
	lastFailure: string | null;
};

export async function listWebhooks(db: D1Database): Promise<Webhook[]> {
	const { results } = await db
		.prepare(
			`SELECT *, created_at AS createdAt, created_by AS createdBy,
				last_sent_at AS lastSentAt, last_result AS lastResult,
				last_failed_at AS lastFailedAt, last_failure AS lastFailure
			FROM webhooks ORDER BY id`
		)
		.all<Webhook & Target>();
	// Field by field, so that no secret column gets to the page
	return results.map((row) => ({
		id: row.id,
		name: row.name,
		maskedUrl: maskWebhookUrl(row.url),
		headerNames: parseHeaders(row.headers).map((header) => header.name),
		createdAt: row.createdAt,
		createdBy: row.createdBy,
		lastSentAt: row.lastSentAt,
		lastResult: row.lastResult,
		lastFailedAt: row.lastFailedAt,
		lastFailure: row.lastFailure
	}));
}

/** Returns false when the URL is already registered or there are too many webhooks */
export async function addWebhook(
	db: D1Database,
	webhook: { name: string; url: string; headers: WebhookHeader[]; createdBy: string }
) {
	const { meta } = await db
		.prepare(
			`INSERT INTO webhooks (name, url, headers, created_by) SELECT ?1, ?2, ?3, ?4
			WHERE (SELECT COUNT(*) FROM webhooks) < ?5
			ON CONFLICT (url) DO NOTHING`
		)
		.bind(
			webhook.name,
			new URL(webhook.url).href,
			JSON.stringify(webhook.headers),
			webhook.createdBy,
			MAX_WEBHOOKS
		)
		.run();
	return meta.changes > 0;
}

function findTarget(db: D1Database, id: number) {
	return db.prepare('SELECT * FROM webhooks WHERE id = ?').bind(id).first<Target>();
}

/** Returns undefined when there is no such webhook */
export async function getWebhookHeaders(db: D1Database, id: number) {
	const target = await findTarget(db, id);
	return target ? parseHeaders(target.headers) : undefined;
}

export async function setWebhookHeaders(db: D1Database, id: number, headers: WebhookHeader[]) {
	await db
		.prepare('UPDATE webhooks SET headers = ? WHERE id = ?')
		.bind(JSON.stringify(headers), id)
		.run();
}

export async function deleteWebhook(db: D1Database, id: number) {
	await db.prepare('DELETE FROM webhooks WHERE id = ?').bind(id).run();
}

/** Returns the HTTP status, 'timeout' or 'unreachable' */
async function send(target: Target, event: WebhookEvent) {
	try {
		const url = new URL(target.url);
		const headers = new Headers();
		for (const { name, value } of parseHeaders(target.headers)) headers.set(name, value);
		headers.set('content-type', 'application/json');
		headers.set('user-agent', 'forceoutput-webhook');
		const response = await fetch(url, {
			method: 'POST',
			headers,
			body: JSON.stringify(webhookBody(url, event)),
			// A 3xx is recorded as a failure
			redirect: 'manual',
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		await response.body?.cancel();
		return String(response.status);
	} catch (cause) {
		// Do not log the cause: its message can contain the URL or a header
		return cause instanceof Error && cause.name === 'TimeoutError' ? 'timeout' : 'unreachable';
	}
}

async function deliver(db: D1Database, targets: Target[], event: WebhookEvent) {
	await Promise.all(
		targets.map(async (target) => {
			const result = await send(target, event);
			const failure = /^2\d\d$/.test(result) ? null : result;
			try {
				await db
					.prepare(
						`UPDATE webhooks SET last_result = ?2, last_sent_at = ?4,
							last_failure = COALESCE(?3, last_failure),
							last_failed_at = IIF(?3 IS NULL, last_failed_at, ?4)
						WHERE id = ?1`
					)
					.bind(target.id, result, failure, new Date().toISOString())
					.run();
			} catch (cause) {
				// The other webhooks are still being sent
				console.error(cause);
			}
		})
	);
}

/** Never rejects, so that it can run after the response. Also when the table does not exist. */
export async function notifyWebhooks(db: D1Database, event: WebhookEvent) {
	try {
		const { results } = await db
			.prepare('SELECT * FROM webhooks ORDER BY id LIMIT ?')
			.bind(MAX_WEBHOOKS)
			.all<Target>();
		await deliver(db, results, event);
	} catch (cause) {
		console.error(cause);
	}
}

/** Returns false when there is no such webhook */
export async function testWebhook(db: D1Database, id: number, event: WebhookEvent) {
	const target = await findTarget(db, id);
	if (!target) return false;
	await deliver(db, [target], event);
	return true;
}
