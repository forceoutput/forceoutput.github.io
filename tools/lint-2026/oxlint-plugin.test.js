import { describe, it } from 'node:test';
import { RuleTester } from 'oxlint/plugins-dev';
import plugin from './oxlint-plugin.js';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { parserOptions: { lang: 'ts' } } });

/** @param {string} source */
const css = (source) => `const STYLE = css\`${source}\`;`;

/** @param {string} body */
const rule = (body) => css(`a { ${body} }`);

tester.run('css2', plugin.rules.css2, {
	valid: [
		css('/* flex */ td.title > a:hover, #x[lang|="ja"] + p:first-line { color: #FFF !important }'),
		css(
			'@media print, screen { a:after { content: " (" attr(href) ")" } } @page :first { margin: 1in }'
		),
		rule('font: italic bold 12px/1.5 "MS PGothic", Osaka, sans-serif'),
		rule('background: #fff url("a;b.gif") no-repeat 0 50%; clip: rect(0, 10px, 10px, 0)'),
		rule(
			'text-shadow: #000 1px 1px 2px, white 0 0; display: inline-block; margin: -1px auto 0 .5em'
		),
		...[
			'margin: -1px -2em -3% -.5ex; margin-top: -1px; margin-left: -50%',
			'top: -1px; right: -1%; bottom: -1em; left: -1pt',
			'text-indent: -9999px; letter-spacing: -1px; word-spacing: -0.5em',
			'vertical-align: -2px; vertical-align: -10%; z-index: -1',
			'background-position: -10px -50%; background: url(a.gif) no-repeat -1px -2px',
			'text-shadow: -1px -1px 0 #000, red -2px -2px, -1px -1px -0 blue',
			'counter-reset: a -1; counter-increment: a -2 b 0',
			'clip: rect(-1px, +2px, -3em, auto)',
			'color: rgb(255, -10, +300); background-color: rgb(-1%, 0%, 110%)',
			'padding: -0 -0px -0.0em +1px; width: -0%; font: -0px/-0 serif; line-height: +1.5',
			'orphans: 1; widows: +2'
		].map(rule),
		'const other = less`a { display: flex }`;'
	],
	invalid: [
		...[
			'display: flex',
			'display: grid',
			'display: contents',
			'border-radius: 4px',
			'box-shadow: 0 0 1px #000',
			'opacity: 0.5',
			'filter: blur(1px)',
			'transform: rotate(1deg)',
			'transition: color 1s',
			'gap: 1px',
			'-webkit-box-flex: 1',
			'--main: #fff',
			'color: var(--main)',
			'color: #ffffff80',
			'color: rgba(0, 0, 0, 0.5)',
			'color: rgb(0 0 0)',
			'color: hsl(0, 0%, 0%)',
			'color: rebeccapurple',
			'color: currentColor',
			'color: unset',
			'width: 1rem',
			'width: 10vw',
			'width: calc(100% - 1px)',
			'width: fit-content',
			'position: sticky',
			'overflow: hidden auto',
			'background: linear-gradient(#fff, #000)',
			'background: url(a.gif), url(b.gif)',
			'background: url(a.gif) 0 0 / 1px',
			'background-position: right 1px top 1px',
			'background-size: cover',
			'cursor: grab',
			'text-align: start',
			'font-family: system-ui',
			'word-wrap: break-word',
			'color',
			'color:',
			'padding: -5px',
			'padding: 1px 1px -.5em',
			'padding-top: -1%',
			'padding-left: -1px !important',
			'width: -1px',
			'height: -1%',
			'min-width: -1px',
			'max-width: -1%',
			'min-height: -1em',
			'max-height: -1px',
			'border: -1px solid red',
			'border-bottom: solid -1px',
			'border-width: 0 -1px',
			'border-right-width: -1px',
			'border-spacing: 1px -1px',
			'outline: red -1px',
			'outline-width: -1px',
			'font-size: -1px',
			'font-size: -100%',
			'line-height: -1',
			'line-height: -1px',
			'line-height: -100%',
			'font: -12px serif',
			'font: 12px/-1.5 serif',
			'font: -700 12px serif',
			'orphans: -1',
			'orphans: 0',
			'widows: -0',
			'text-shadow: 1px 1px -1px',
			'text-shadow: 0 0 1px red, -1px -1px -2px'
		].map((body) => ({ code: rule(body), errors: 1 })),
		{
			name: 'says that the value cannot be negative',
			code: rule('padding: 1px -5px'),
			errors: [{ message: '"padding" cannot be negative: "-5px".' }]
		},
		{
			name: 'says that the value must be more than 0',
			code: rule('widows: 0'),
			errors: [{ message: '"widows" must be more than 0, not "0".' }]
		},
		{
			name: 'says that the blur radius cannot be negative',
			code: rule('text-shadow: -1px -1px -1px'),
			errors: [{ message: 'The blur radius of "text-shadow" cannot be negative: "-1px".' }]
		},
		...[
			'a::before { color: red }',
			'a:not(.b) { color: red }',
			'a ~ b { color: red }',
			'a[href^="x"] { color: red }',
			'a:nth-child(2) { color: red }',
			':root { color: red }',
			'a { b { color: red } }',
			'a { &:hover { color: red } }',
			'@media (min-width: 1px) { a { color: red } }',
			'@media screen and (color) { a { color: red } }',
			'@supports (color: red) { a { color: red } }',
			'@font-face { font-family: x }',
			'@keyframes x { from { color: red } }',
			'@layer x;',
			'@import "x.css";',
			'a { color: red'
		].map((code) => ({ code: css(code), errors: 1 })),
		{ code: 'css`a { color: ${color} }`', errors: 1 },
		{
			name: 'points at the property',
			code: css('\na {\n\tgap: 1px;\n}'),
			errors: [{ message: 'CSS 2 has no property "gap".', line: 3, column: 1, endColumn: 4 }]
		}
	]
});

tester.run('only-in-css-tag', plugin.rules['only-in-css-tag'], {
	valid: [
		'html`<style type="text/css">${STYLE}</style><p class="a" title="a: b">${x}</p>`',
		'css`a { color: red; }`',
		"const headers = { 'content-security-policy': \"default-src 'none'; img-src 'self'\" };"
	],
	invalid: [
		{ code: 'html`<p style="display: flex">`', errors: 1 },
		{ code: 'html`<style type="text/css">a { gap: 1px }</style>`', errors: 1 },
		{ code: 'html`<link rel="stylesheet" href="a.css">`', errors: 1 },
		{ code: "const style = 'a { gap: 1px; }';", errors: 1 }
	]
});
