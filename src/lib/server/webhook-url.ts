export type WebhookKind = 'slack' | 'discord' | 'json';

const DISCORD_HOST = /^((canary|ptb)\.)?discord(app)?\.com$/;
const DISCORD_PATH = /^\/api(\/v\d+)?\/webhooks\/\d+\/[\w-]+$/;
const IP_ADDRESS = /^(\[.*\]|[\d.]+)$/;
const INTERNAL_HOST =
	/(^|\.)(localhost|localdomain|local|internal|intranet|private|corp|home|lan|home\.arpa)$/;

function hostOf(url: URL) {
	return url.hostname.replace(/\.+$/, '');
}

export function webhookKind(url: URL): WebhookKind {
	const host = hostOf(url);
	if (host === 'hooks.slack.com' && url.pathname.startsWith('/services/')) return 'slack';
	return DISCORD_HOST.test(host) ? 'discord' : 'json';
}

/**
 * The names are only a first check: a public name can still point to an internal address. The
 * request leaves from Cloudflare's network, which has no route to anyone's internal hosts.
 */
export function webhookUrlError(value: string) {
	const url = URL.canParse(value) ? new URL(value) : undefined;
	if (url?.protocol !== 'https:') return 'https:// で始まる URL を入力してください。';
	if (url.username || url.password) return 'ユーザー名やパスワードを含む URL は登録できません。';

	// The URL parser has already turned forms such as 0x7f.1 into 127.0.0.1
	const host = hostOf(url);
	if (IP_ADDRESS.test(host) || !host.includes('.') || INTERNAL_HOST.test(host)) {
		return 'IP アドレスや内部向けのホストは登録できません。';
	}
	// Such as the Slack-compatible /slack, which does not turn mentions off
	if (webhookKind(url) === 'discord' && !DISCORD_PATH.test(url.pathname)) {
		return 'Discord の webhook の URL をそのまま入力してください。';
	}
}

/** For the admin page. Some services put the secret in the first part of the host name. */
export function maskWebhookUrl(value: string) {
	const url = new URL(value);
	const labels = hostOf(url).split('.');
	if (webhookKind(url) === 'json' && labels.length > 2) labels[0] = '•••';
	return `https://${labels.join('.')}/•••`;
}
