export type WebhookHeader = { name: string; value: string };

export const MAX_HEADERS = 5;
const MAX_NAME = 100;
const MAX_VALUE = 4096;

const NAME = /^[\w!#$%&'*+.^`|~-]+$/;
/** Visible ASCII and spaces, so no line breaks that would start another header */
const VALUE = /^[\x20-\x7e]+$/;

/** Set by us, by `fetch` or by Cloudflare, or able to change how the request is read */
const RESERVED = new RegExp(
	`^(${[
		'host',
		'content-.*',
		'user-agent',
		'accept-encoding',
		'connection',
		'keep-alive',
		'transfer-encoding',
		'te',
		'trailer',
		'upgrade',
		'expect',
		'date',
		'via',
		'origin',
		'referer',
		'forwarded',
		'x-forwarded-.*',
		'x-real-ip',
		'true-client-ip',
		'cdn-loop',
		'cf-.*',
		'proxy-.*',
		'sec-.*'
	].join('|')})$`
);

export function parseHeaders(stored: string | undefined): WebhookHeader[] {
	try {
		// Undefined until migration 0005 has been applied
		return stored === undefined ? [] : JSON.parse(stored);
	} catch {
		// The original message quotes the text, which holds secrets
		throw new Error('The stored webhook headers are not valid JSON');
	}
}

function readFields(form: FormData, field: string) {
	// Line breaks are kept, so that they are refused
	return form
		.getAll(field)
		.map((value) => (typeof value === 'string' ? value.replace(/^[ \t]+|[ \t]+$/g, '') : ''));
}

/**
 * Reads the rows of `headerName` and `headerValue`. A row without a name is left out, and one
 * without a value keeps the value in `stored`. The errors say which row it is and not what is in
 * it, because a secret may have been pasted into the name.
 */
export function readHeaders(
	form: FormData,
	stored: WebhookHeader[] = []
): { headers: WebhookHeader[] } | { error: string } {
	const values = readFields(form, 'headerValue');
	const headers = new Map<string, WebhookHeader>();
	for (const [index, name] of readFields(form, 'headerName').entries()) {
		const refuse = (message: string) => ({ error: `ヘッダー ${index + 1}: ${message}` });
		const key = name.toLowerCase();
		const typed = values[index] ?? '';
		if (!name && !typed) continue;
		if (!name) return refuse('名前を入力してください。');
		if (name.length > MAX_NAME || !NAME.test(name)) return refuse('名前が正しくありません。');
		if (RESERVED.test(key)) return refuse('この名前は設定できません。');
		if (headers.has(key)) return refuse('同じ名前が 2 つあります。');

		const value = typed || stored.find((header) => header.name.toLowerCase() === key)?.value;
		if (!value) return refuse('値を入力してください。');
		if (value.length > MAX_VALUE) return refuse(`値は${MAX_VALUE}文字以内で入力してください。`);
		if (!VALUE.test(value)) return refuse('値に使えるのは半角の英数字と記号だけです。');
		headers.set(key, { name, value });
	}
	if (headers.size > MAX_HEADERS) return { error: `ヘッダーは${MAX_HEADERS}個までです。` };
	return { headers: [...headers.values()] };
}
