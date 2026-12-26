import { formatDate } from '$lib/submission';
import { webhookKind } from './webhook-url';

export type WebhookEvent = {
	event: 'submission.created' | 'webhook.test';
	blogTitle: string;
	blogUrl: string;
	/** ISO 8601 */
	submittedAt: string;
	adminUrl: string;
};

const HEADINGS: Record<WebhookEvent['event'], string> = {
	'submission.created': '新しい申請があります',
	'webhook.test': 'webhook のテスト通知です'
};

/** Discord allows 2000 characters per message and Slack 3000 per text. A cut URL is useless. */
const MAX_LINK = 1000;

function link(href: string) {
	return href.length <= MAX_LINK ? `<${href}>` : '（長いので管理ページで確認してください）';
}

function escapeSlack(text: string) {
	return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function slackMessage(event: WebhookEvent) {
	// In <url|label>, a "|" from the applicant would start a label of their choice
	const blogUrl = escapeSlack(event.blogUrl.replaceAll('|', '%7C'));
	const lines = [
		`記事: ${link(blogUrl)}`,
		`申請日時: ${formatDate(event.submittedAt)}`,
		`管理ページ: ${link(event.adminUrl)}`
	];
	return {
		text: HEADINGS[event.event],
		blocks: [
			{ type: 'section', text: { type: 'plain_text', text: HEADINGS[event.event] } },
			// plain_text has no mentions, links or formatting
			{
				type: 'section',
				text: { type: 'plain_text', text: `タイトル: ${event.blogTitle}`, emoji: false }
			},
			{ type: 'section', text: { type: 'mrkdwn', text: lines.join('\n'), verbatim: true } }
		],
		unfurl_links: false,
		unfurl_media: false
	};
}

function discordMessage(event: WebhookEvent) {
	return {
		content: [
			HEADINGS[event.event],
			// Nothing inside inline code is a mention, a link or formatting
			`タイトル: \`${event.blogTitle.replaceAll('`', "'")}\``,
			`記事: ${link(event.blogUrl)}`,
			`申請日時: ${formatDate(event.submittedAt)}`,
			`管理ページ: ${link(event.adminUrl)}`
		].join('\n'),
		allowed_mentions: { parse: [] },
		// SUPPRESS_EMBEDS: no preview of the applicant's page
		flags: 4
	};
}

export function webhookBody(url: URL, submitted: WebhookEvent) {
	// The parser encodes characters such as quotes and angle brackets
	const event = { ...submitted, blogUrl: new URL(submitted.blogUrl).href };
	const kind = webhookKind(url);
	if (kind === 'slack') return slackMessage(event);
	if (kind === 'discord') return discordMessage(event);
	return event;
}
