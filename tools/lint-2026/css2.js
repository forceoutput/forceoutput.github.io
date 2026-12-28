/**
 * What CSS could say in the early 2000s: every property of CSS 2.1 for visual media, with the
 * values it had then, and `text-shadow`, which is in CSS 2 (1998) but not in 2.1.
 * https://www.w3.org/TR/CSS21/propidx.html, https://www.w3.org/TR/1998/REC-CSS2-19980512/
 *
 * Anything that is not listed is an error, so new syntax is rejected without being named here.
 * A number may be negative, except where NOT_NEGATIVE or the check of the values says otherwise.
 * `-0` is not negative (CSS 2.1, 4.3.1).
 */

const LINE = 'none hidden dotted dashed solid double groove ridge inset outset';
const WIDTH = '<length> thin medium thick';
const SIZE = '<length> <percentage> auto';
const PLACE = '<length> <percentage> left center right top bottom';
const REPEAT = 'repeat repeat-x repeat-y no-repeat';
const COLOR = '<color> transparent';
const FONT_SIZE =
	'<length> <percentage> xx-small x-small small medium large x-large xx-large larger smaller';
const FONT_WEIGHT = 'normal bold bolder lighter 100 200 300 400 500 600 700 800 900';
const LIST_TYPE =
	'disc circle square decimal decimal-leading-zero lower-roman upper-roman lower-greek lower-latin upper-latin armenian georgian lower-alpha upper-alpha none';
const PAGE_BREAK = 'auto always avoid left right';

/** Property: the largest number of values, then the values */
const GRAMMAR = {
	'background-attachment': [1, 'scroll fixed'],
	'background-color': [1, COLOR],
	'background-image': [1, '<url> none'],
	'background-position': [2, PLACE],
	'background-repeat': [1, REPEAT],
	background: [6, `${COLOR} <url> none ${REPEAT} scroll fixed ${PLACE}`],
	'border-collapse': [1, 'collapse separate'],
	'border-color': [4, COLOR],
	'border-spacing': [2, '<length>'],
	'border-style': [4, LINE],
	'border-width': [4, WIDTH],
	border: [3, `${WIDTH} ${LINE} ${COLOR}`],
	bottom: [1, SIZE],
	'caption-side': [1, 'top bottom'],
	clear: [1, 'none left right both'],
	clip: [1, '<shape> auto'],
	color: [1, '<color>'],
	content: [
		Infinity,
		'normal none <string> <url> <counter> <attr> open-quote close-quote no-open-quote no-close-quote'
	],
	'counter-increment': [Infinity, '<name> <integer> none'],
	'counter-reset': [Infinity, '<name> <integer> none'],
	cursor: [
		1,
		'auto crosshair default pointer move e-resize ne-resize nw-resize n-resize se-resize sw-resize s-resize w-resize text wait help progress'
	],
	direction: [1, 'ltr rtl'],
	display: [
		1,
		'inline block list-item inline-block table inline-table table-row-group table-header-group table-footer-group table-row table-column-group table-column table-cell table-caption none'
	],
	'empty-cells': [1, 'show hide'],
	float: [1, 'left right none'],
	'font-family': [Infinity, '<name> <string> ,'],
	'font-size': [1, FONT_SIZE],
	'font-style': [1, 'normal italic oblique'],
	'font-variant': [1, 'normal small-caps'],
	'font-weight': [1, FONT_WEIGHT],
	font: [
		Infinity,
		`${FONT_SIZE} ${FONT_WEIGHT} italic oblique small-caps <number> / <name> <string> ,`
	],
	height: [1, SIZE],
	left: [1, SIZE],
	'letter-spacing': [1, 'normal <length>'],
	'line-height': [1, 'normal <number> <length> <percentage>'],
	'list-style-image': [1, '<url> none'],
	'list-style-position': [1, 'inside outside'],
	'list-style-type': [1, LIST_TYPE],
	'list-style': [3, `${LIST_TYPE} inside outside <url>`],
	margin: [4, SIZE],
	'max-height': [1, '<length> <percentage> none'],
	'max-width': [1, '<length> <percentage> none'],
	'min-height': [1, '<length> <percentage>'],
	'min-width': [1, '<length> <percentage>'],
	orphans: [1, '<integer>'],
	'outline-color': [1, '<color> invert'],
	'outline-style': [1, LINE.replace('hidden ', '')],
	'outline-width': [1, WIDTH],
	outline: [3, `${WIDTH} ${LINE.replace('hidden ', '')} <color> invert`],
	overflow: [1, 'visible hidden scroll auto'],
	padding: [4, '<length> <percentage>'],
	'page-break-after': [1, PAGE_BREAK],
	'page-break-before': [1, PAGE_BREAK],
	'page-break-inside': [1, 'avoid auto'],
	position: [1, 'static relative absolute fixed'],
	quotes: [Infinity, '<string> none'],
	right: [1, SIZE],
	'table-layout': [1, 'auto fixed'],
	'text-align': [1, 'left right center justify'],
	'text-decoration': [4, 'none underline overline line-through blink'],
	'text-indent': [1, '<length> <percentage>'],
	'text-shadow': [Infinity, 'none <color> <length> ,'],
	'text-transform': [1, 'capitalize uppercase lowercase none'],
	top: [1, SIZE],
	'unicode-bidi': [1, 'normal embed bidi-override'],
	'vertical-align': [
		1,
		'baseline sub super top text-top middle bottom text-bottom <percentage> <length>'
	],
	visibility: [1, 'visible hidden collapse'],
	'white-space': [1, 'normal pre nowrap pre-wrap pre-line'],
	widows: [1, '<integer>'],
	width: [1, SIZE],
	'word-spacing': [1, 'normal <length>'],
	'z-index': [1, 'auto <integer>']
};

/** Properties none of whose numbers may be negative, their sides included */
const NOT_NEGATIVE = new Set(
	`border border-spacing border-width font font-size height line-height max-height max-width
	min-height min-width orphans outline outline-width padding widows width`.split(/\s+/)
);
/** Properties whose numbers must be more than 0 */
const POSITIVE = new Set(['orphans', 'widows']);

/** @type {Map<string, { max: number, values: Set<string> }>} */
const PROPERTIES = new Map(
	Object.entries(GRAMMAR).map(([name, [max, values]]) => [
		name,
		{ max: Number(max), values: new Set(String(values).split(' ')) }
	])
);
for (const side of ['top', 'right', 'bottom', 'left']) {
	/** @type {[string, string][]} */
	const copies = [
		[`margin-${side}`, 'margin'],
		[`padding-${side}`, 'padding'],
		[`border-${side}-color`, 'border-color'],
		[`border-${side}-style`, 'border-style'],
		[`border-${side}-width`, 'border-width'],
		[`border-${side}`, 'border']
	];
	for (const [name, base] of copies) {
		const { max, values } = PROPERTIES.get(base) ?? { max: 0, values: new Set() };
		PROPERTIES.set(name, { max: name === `border-${side}` ? max : 1, values });
		if (NOT_NEGATIVE.has(base)) NOT_NEGATIVE.add(name);
	}
}

const COLOR_NAMES = new Set(
	`aqua black blue fuchsia gray green lime maroon navy olive orange purple red silver teal white
	yellow activeborder activecaption appworkspace background buttonface buttonhighlight buttonshadow
	buttontext captiontext graytext highlight highlighttext inactiveborder inactivecaption
	inactivecaptiontext infobackground infotext menu menutext scrollbar threeddarkshadow threedface
	threedhighlight threedlightshadow threedshadow window windowframe windowtext`.split(/\s+/)
);
const UNITS = new Set(['px', 'em', 'ex', 'pt', 'pc', 'in', 'cm', 'mm']);
const MEDIA = new Set(
	'all braille embossed handheld print projection screen speech tty tv'.split(' ')
);

const NAME = '-?[a-z_\\u0080-\\uffff][a-z0-9_\\u0080-\\uffff-]*';
const STRING = `"[^"\\n]*"|'[^'\\n]*'`;
const NUMBER = '[+-]?(?:\\d+\\.\\d+|\\.\\d+|\\d+)';

const VALUE = new RegExp(
	`(?<string>${STRING})|(?<call>${NAME})\\((?<args>(?:${STRING}|[^"'()])*)\\)|(?<hash>#[a-z0-9_-]*)|(?<number>${NUMBER})(?<unit>%|[a-z]+)?|(?<name>${NAME})|(?<mark>[,/])`,
	'iy'
);

const SIMPLE = [
	`#${NAME}`,
	`\\.${NAME}`,
	`\\[\\s*${NAME}\\s*(?:[~|]?=\\s*(?:${NAME}|${STRING})\\s*)?\\]`,
	`:(?:first-child|link|visited|hover|active|focus|first-line|first-letter|before|after|lang\\(\\s*${NAME}\\s*\\))(?![\\w(-])`
].join('|');
const COMPOUND = `(?:(?:[a-z][a-z0-9]*|\\*)(?:${SIMPLE})*|(?:${SIMPLE})+)`;
const SELECTOR = new RegExp(`^${COMPOUND}(?:(?:\\s*[>+]\\s*|\\s+)${COMPOUND})*$`, 'i');

// CSS 2.1 clips the values of rgb() that are out of range (4.3.6) and allows negative offsets in
// rect() (11.1.2), so both take either sign
const RGB =
	/^\s*(?:[+-]?\d+\s*,\s*[+-]?\d+\s*,\s*[+-]?\d+|[+-]?[\d.]+%\s*,\s*[+-]?[\d.]+%\s*,\s*[+-]?[\d.]+%)\s*$/;
const FUNCTIONS = {
	url: ['<url>', new RegExp(`^\\s*(?:${STRING}|[^\\s"'(),]+)\\s*$`)],
	rgb: ['<color>', RGB],
	attr: ['<attr>', new RegExp(`^\\s*${NAME}\\s*$`, 'i')],
	counter: ['<counter>', new RegExp(`^\\s*${NAME}\\s*(?:,\\s*${NAME}\\s*)?$`, 'i')],
	counters: [
		'<counter>',
		new RegExp(`^\\s*${NAME}\\s*,\\s*(?:${STRING})\\s*(?:,\\s*${NAME}\\s*)?$`, 'i')
	],
	rect: ['<shape>', /^(?:\s*(?:auto|[+-]?[\d.]+[a-z]*)\s*(?:,|\s|$)){4}$/i]
};

/**
 * The names under which a value may appear in GRAMMAR
 * @param {Record<string, string | undefined>} token
 */
function kindsOf(token) {
	if (token.string) return ['<string>'];
	if (token.mark) return [token.mark];
	if (token.hash) return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(token.hash) ? ['<color>'] : [];
	if (token.call) {
		const known = Object.entries(FUNCTIONS).find(([name]) => name === token.call?.toLowerCase());
		if (!known) return [];
		const [kind, args] = known[1];
		return /** @type {RegExp} */ (args).test(token.args ?? '') ? [String(kind)] : [];
	}
	if (token.number) {
		if (token.unit === '%') return ['<percentage>'];
		if (token.unit) return UNITS.has(token.unit.toLowerCase()) ? ['<length>'] : [];
		const kinds = ['<number>', token.number];
		if (/^[+-]?\d+$/.test(token.number)) kinds.push('<integer>');
		if (Number(token.number) === 0) kinds.push('<length>');
		return kinds;
	}
	const name = (token.name ?? '').toLowerCase();
	return COLOR_NAMES.has(name) ? [name, '<color>', '<name>'] : [name, '<name>'];
}

/** Names that only newer browsers read as something other than a font */
const NEW_FONT_NAMES = /^(system-ui|ui-.*|math|emoji|fangsong|-apple-system|blinkmacsystemfont)$/i;

/** @typedef {{ index: number, length: number, message: string }} Problem */

/**
 * @param {string} source a style sheet
 * @returns {Problem[]}
 */
export function checkCss(source) {
	/** @type {Problem[]} */
	const problems = [];
	// Spaces instead of comments and `<!--`, `-->`, so that every index stays the same
	const text = source.replace(/\/\*[^]*?\*\/|<!--|-->/g, (part) => part.replace(/\S/g, ' '));

	/**
	 * @param {number} start
	 * @param {number} end
	 * @param {string} message
	 */
	const report = (start, end, message) => {
		const part = text.slice(start, end);
		const index = start + part.length - part.trimStart().length;
		problems.push({ index, length: Math.max(1, part.trim().length), message });
	};

	/**
	 * The first of `marks` outside strings and parentheses
	 * @param {string} marks
	 * @param {number} from
	 * @param {number} end
	 */
	const find = (marks, from, end) => {
		let depth = 0;
		for (let i = from; i < end; i++) {
			const char = text[i];
			if (char === '\\') i++;
			else if (char === '"' || char === "'") {
				const close = text.indexOf(char, i + 1);
				if (close === -1 || close >= end) return end;
				i = close;
			} else if (depth === 0 && marks.includes(char)) return i;
			else if (char === '(' || char === '[') depth++;
			else if (char === ')' || char === ']') depth--;
		}
		return end;
	};

	/**
	 * The `}` that belongs to the `{` before `from`
	 * @param {number} from
	 * @param {number} end
	 */
	const findClose = (from, end) => {
		for (let i = find('{}', from, end); i < end; i = find('{}', i + 1, end)) {
			if (text[i] === '}') return i;
			i = findClose(i + 1, end);
		}
		return end;
	};

	/**
	 * @param {number} start
	 * @param {number} end
	 */
	const checkDeclaration = (start, end) => {
		if (!text.slice(start, end).trim()) return;
		const colon = find(':', start, end);
		if (colon === end) return report(start, end, 'This is not a CSS 2 declaration.');
		const name = text.slice(start, colon).trim().toLowerCase();
		const property = PROPERTIES.get(name);
		if (!property) return report(start, colon, `CSS 2 has no property "${name}".`);

		const important = /\s*!\s*important\s*$/i.exec(text.slice(colon + 1, end));
		const last = important ? colon + 1 + important.index : end;
		let count = 0;
		let inherits = false;
		// Lengths of the current shadow of `text-shadow`: two offsets, then the blur radius
		let lengths = 0;
		for (let i = colon + 1; i < last; ) {
			if (/\s/.test(text[i])) {
				i++;
				continue;
			}
			VALUE.lastIndex = i;
			const match = VALUE.exec(text);
			if (!match?.groups || i + match[0].length > last) {
				return report(i, last, `CSS 2 cannot read this value of "${name}".`);
			}
			const kinds = kindsOf(match.groups);
			const known = kinds.some((kind) => property.values.has(kind));
			const newFont = name.startsWith('font') && NEW_FONT_NAMES.test(match[0]);
			if (match.groups.mark === ',') lengths = 0;
			else if (kinds.includes('<length>')) lengths++;
			const number = Number(match.groups.number ?? NaN);
			/** @param {string} message */
			const reportValue = (message) => report(i, i + match[0].length, message);
			if (kinds.includes('inherit')) inherits = true;
			else if (!known || newFont) {
				reportValue(`CSS 2 has no value "${match[0]}" for "${name}".`);
			} else if (POSITIVE.has(name) && number <= 0) {
				reportValue(`"${name}" must be more than 0, not "${match[0]}".`);
			} else if (NOT_NEGATIVE.has(name) && number < 0) {
				reportValue(`"${name}" cannot be negative: "${match[0]}".`);
			} else if (name === 'text-shadow' && lengths === 3 && number < 0) {
				reportValue(`The blur radius of "text-shadow" cannot be negative: "${match[0]}".`);
			}
			count++;
			i += match[0].length;
		}
		if (count === 0) report(start, end, `"${name}" has no value.`);
		if (count > property.max || (inherits && count > 1)) {
			report(colon + 1, last, `"${name}" has more values than CSS 2 allows.`);
		}
	};

	/**
	 * @param {number} start
	 * @param {number} end
	 */
	const checkDeclarations = (start, end) => {
		const nested = find('{', start, end);
		if (nested < end) return report(nested, nested + 1, 'CSS 2 has no nested rules.');
		for (let i = start; i < end; ) {
			const stop = find(';', i, end);
			checkDeclaration(i, stop);
			i = stop + 1;
		}
	};

	/**
	 * @param {number} start
	 * @param {number} end
	 */
	const checkSelectors = (start, end) => {
		for (let i = start; i <= end; ) {
			const stop = find(',', i, end);
			const selector = text.slice(i, stop).trim();
			if (!SELECTOR.test(selector)) {
				report(i, stop, `"${selector}" is not a CSS 2 selector.`);
			}
			i = stop + 1;
		}
	};

	/**
	 * @param {number} start
	 * @param {number} end
	 */
	const checkMedia = (start, end) => {
		for (const medium of text.slice(start, end).split(',')) {
			if (!MEDIA.has(medium.trim().toLowerCase())) {
				report(start, end, `"${medium.trim()}" is not a CSS 2 media type.`);
			}
		}
	};

	/**
	 * @param {number} start
	 * @param {number} end
	 * @param {boolean} inMedia
	 */
	const checkRules = (start, end, inMedia) => {
		for (let i = start; i < end; ) {
			if (/\s/.test(text[i])) {
				i++;
				continue;
			}
			const open = find('{;}', i, end);
			const hasBlock = text[open] === '{' && open < end;
			const close = hasBlock ? findClose(open + 1, end) : open;
			if (hasBlock && close === end) return report(i, open, 'This rule is not closed.');

			const at = /^@[\w-]*/.exec(text.slice(i, open))?.[0].toLowerCase();
			const rest = i + (at?.length ?? 0);
			if (at === '@media' && hasBlock && !inMedia) {
				checkMedia(rest, open);
				checkRules(open + 1, close, true);
			} else if (at === '@page' && hasBlock && !inMedia) {
				if (!/^\s*(:(left|right|first))?\s*$/i.test(text.slice(rest, open))) {
					report(rest, open, 'This is not a CSS 2 page selector.');
				}
				checkDeclarations(open + 1, close);
			} else if (at) {
				// @import and @charset are CSS 2 as well, but would bring in or change what is not checked
				report(i, rest, `"${at}" cannot be used here.`);
			} else if (hasBlock) {
				checkSelectors(i, open);
				checkDeclarations(open + 1, close);
			} else {
				report(i, Math.max(open, i + 1), 'This is not a CSS 2 rule.');
			}
			i = close + 1;
		}
	};

	checkRules(0, text.length, false);
	return problems;
}
