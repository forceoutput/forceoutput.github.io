import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const vite = await createServer({
	root: fileURLToPath(new URL('../', import.meta.url)),
	server: { middlewareMode: true, hmr: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	logLevel: 'error'
});
after(() => vite.close());
const { default: Page } = await vite.ssrLoadModule('/src/routes/(access)/my/+page.svelte');
const { render } = await vite.ssrLoadModule('svelte/server');

/** @param {number} id @param {object} [fields] */
const submission = (id, fields) => ({
	id,
	blogTitle: `記事${id}`,
	blogUrl: `https://example.com/${id}`,
	status: 'approved',
	createdAt: '2026-12-01T00:00:00.000Z',
	rejectionNote: null,
	mostlyAi: 0,
	articleNumber: id,
	...fields
});

/** The composer links on the page, in order @param {object[]} submissions */
const postLinks = (submissions) =>
	[
		...render(Page, { props: { data: { submitted: false, submissions } } }).body.matchAll(
			/href="(https:\/\/x\.com\/[^"]*)"/g
		)
	].map(([, href]) => new URL(href.replaceAll('&amp;', '&')));

describe('the post buttons on /my', () => {
	it('are on every article but the rejected ones', () => {
		const links = postLinks([
			submission(3),
			submission(2, { status: 'pending' }),
			submission(1, { status: 'rejected' })
		]);
		assert.deepEqual(
			links.map((link) => link.searchParams.get('url')),
			['https://example.com/3', 'https://example.com/2']
		);
	});

	it('keep symbols in the title and the URL', () => {
		const blogTitle = 'A & B #1 + 100% "引用"';
		const blogUrl = 'https://example.com/post?a=1&b=%E3%81%82#top';
		const [link] = postLinks([submission(1, { blogTitle, blogUrl })]);
		assert.equal(link.searchParams.get('text'), `1記事目\n${blogTitle}`);
		assert.equal(link.searchParams.get('url'), blogUrl);
		assert.equal(link.searchParams.get('hashtags'), '力強くアウトプットする日');
	});

	it('shorten a long title', () => {
		const [link] = postLinks([submission(1, { blogTitle: 'あ'.repeat(200) })]);
		const text = link.searchParams.get('text') ?? '';
		assert.ok(text.endsWith('あ…'));
		assert.ok([...text].length < 140);
	});
});
