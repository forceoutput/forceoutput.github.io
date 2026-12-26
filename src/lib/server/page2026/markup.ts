/** Text that is already HTML or CSS. Only the two tags below make it, so nothing skips escaping. */
class Markup {
	constructor(readonly text: string) {}
}

export type { Markup };

type Value = string | number | undefined | Markup | Markup[];

const ENTITIES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

function toText(value: Value): string {
	if (value === undefined) return '';
	if (value instanceof Markup) return value.text;
	if (Array.isArray(value)) return value.map(toText).join('');
	return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

/** Every inserted value is escaped, except markup from `html` and `css` */
export function html(strings: TemplateStringsArray, ...values: Value[]) {
	return new Markup(String.raw({ raw: strings }, ...values.map(toText)));
}

/** Takes no values, so that the linter sees the whole style sheet */
export function css(strings: TemplateStringsArray) {
	return new Markup(strings[0]);
}
