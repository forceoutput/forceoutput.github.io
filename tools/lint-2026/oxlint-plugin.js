import { checkCss } from './css2.js';

/** @typedef {import('oxlint/plugins-dev').Rule} Rule */

/** @type {Rule} */
const css2 = {
	meta: { type: 'problem', schema: [] },
	create(context) {
		const { sourceCode } = context;
		return {
			TaggedTemplateExpression(node) {
				if (node.tag.type !== 'Identifier' || node.tag.name !== 'css') return;
				const [inserted] = node.quasi.expressions;
				if (inserted) {
					context.report({
						node: inserted,
						message: 'Write the CSS out, so that all of it can be checked.'
					});
					return;
				}
				const start = node.quasi.range[0] + 1;
				const source = sourceCode.text.slice(start, node.quasi.range[1] - 1);
				for (const { index, length, message } of checkCss(source)) {
					context.report({
						loc: {
							start: sourceCode.getLocFromIndex(start + index),
							end: sourceCode.getLocFromIndex(start + index + length)
						},
						message
					});
				}
			}
		};
	}
};

const HIDDEN_CSS = [
	[/\sstyle\s*=/i, 'a style attribute'],
	[/<style\b[^>]*>\s*[^\s<]/i, 'CSS inside <style>'],
	[/<link\b[^>]*stylesheet/i, 'a linked style sheet'],
	[/@import\b/i, '@import'],
	[/[{;]\s*[a-z-]+\s*:[^;{}]+[;}]/i, 'CSS']
];

/** @type {Rule} */
const onlyInCssTag = {
	meta: { type: 'problem', schema: [] },
	create(context) {
		/**
		 * @param {any} node
		 * @param {string} text
		 */
		const check = (node, text) => {
			const found = HIDDEN_CSS.find(([pattern]) => /** @type {RegExp} */ (pattern).test(text));
			if (found) {
				context.report({
					node,
					message: `Move ${found[1]} to a css\`\` template, where the css2 rule checks it.`
				});
			}
		};
		return {
			Literal(node) {
				if (typeof node.value === 'string') check(node, node.value);
			},
			TemplateLiteral(node) {
				const { parent } = node;
				const isCss =
					parent.type === 'TaggedTemplateExpression' &&
					parent.tag.type === 'Identifier' &&
					parent.tag.name === 'css';
				// A placeholder that no pattern can mistake for CSS
				if (!isCss) check(node, node.quasis.map((quasi) => quasi.value.raw).join('<>'));
			}
		};
	}
};

/** Keeps the CSS of the 2026 page to what browsers of the early 2000s knew */
export default {
	meta: { name: 'y2k' },
	rules: { css2, 'only-in-css-tag': onlyInCssTag }
};
