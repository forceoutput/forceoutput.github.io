import type { D1Database } from '@cloudflare/workers-types';
import { webhookBody, type WebhookEvent } from './webhook-message';
import { maskWebhookUrl } from './webhook-url';

/** A Worker has at most 6 open connections, so all of them can be sent at the same time */
export const MAX_WEBHOOKS = 5;
const TIMEOUT_MS = 5000;

type Target = { id: number; url: string };

/** Without the URL, which is not shown again after it was registered */
export type Webhook = {
	id: number;
	name: string;
	maskedUrl: string;
	createdAt: string;
	createdBy: string;
	lastSentAt: string | null;
	lastResult: string | null;
};

export async function listWebhooks(db: D1Database): Promise<Webhook[]> {
	const { results } = await db
		.prepare(
			`SELECT id, name, url, created_at AS createdAt, created_by AS createdBy,
				last_sent_at AS lastSentAt, last_result AS lastResult
			FROM webhooks ORDER BY id`
		)
		.all<Omit<Webhook, 'maskedUrl'> & { url: string }>();
	return results.map(({ url, ...webhook }) => ({ ...webhook, maskedUrl: maskWebhookUrl(url) }));
}

/** Returns false when the URL is already registered or there are too many webhooks */
export async function addWebhook(
	db: D1Database,
	webhook: { name: string; url: string; createdBy: string }
) {
	const { meta } = await db
		.prepare(
			`INSERT INTO webhooks (name, url, created_by) SELECT ?1, ?2, ?3
			WHERE (SELECT COUNT(*) FROM webhooks) < ?4
			ON CONFLICT (url) DO NOTHING`
		)
		.bind(webhook.name, new URL(webhook.url).href, webhook.createdBy, MAX_WEBHOOKS)
		.run();
	return meta.changes > 0;
}

export async function deleteWebhook(db: D1Database, id: number) {
	await db.prepare('DELETE FROM webhooks WHERE id = ?').bind(id).run();
}

/** Returns the HTTP status, 'timeout' or 'unreachable' */
async function send(target: Target, event: WebhookEvent) {
	try {
		const url = new URL(target.url);
		const response = await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'user-agent': 'forceoutput-webhook' },
			body: JSON.stringify(webhookBody(url, event)),
			// A 3xx is recorded as a failure
			redirect: 'manual',
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		await response.body?.cancel();
		return String(response.status);
	} catch (cause) {
		// Do not log the cause: its message can contain the URL
		return cause instanceof Error && cause.name === 'TimeoutError' ? 'timeout' : 'unreachable';
	}
}

async function deliver(db: D1Database, targets: Target[], event: WebhookEvent) {
	await Promise.all(
		targets.map(async (target) => {
			const result = await send(target, event);
			await db
				.prepare(
					`UPDATE webhooks SET last_result = ?,
						last_sent_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`
				)
				.bind(result, target.id)
				.run();
		})
	);
}

/** Never rejects, so that it can run after the response. Also when the table does not exist. */
export async function notifyWebhooks(db: D1Database, event: WebhookEvent) {
	try {
		const { results } = await db
			.prepare('SELECT id, url FROM webhooks ORDER BY id LIMIT ?')
			.bind(MAX_WEBHOOKS)
			.all<Target>();
		await deliver(db, results, event);
	} catch (cause) {
		console.error(cause);
	}
}

/** Returns false when there is no such webhook */
export async function testWebhook(db: D1Database, id: number, event: WebhookEvent) {
	const target = await db
		.prepare('SELECT id, url FROM webhooks WHERE id = ?')
		.bind(id)
		.first<Target>();
	if (!target) return false;
	await deliver(db, [target], event);
	return true;
}
