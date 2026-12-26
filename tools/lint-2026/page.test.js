import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { checkCss } from './css2.js';
import { checkHtml } from './html401.js';

const root = new URL('../../', import.meta.url);

// Runs the real endpoints without a build
const vite = await createServer({
	root: fileURLToPath(root),
	server: { middlewareMode: true, hmr: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	logLevel: 'error'
});
after(() => vite.close());
const page = await vite.ssrLoadModule('/src/routes/+server.ts');
const counter = await vite.ssrLoadModule('/src/routes/cgi-bin/counter.cgi/+server.ts');
const { drawCounter, isKiriban } = await vite.ssrLoadModule('/src/lib/server/page2026/counter.ts');

/**
 * As much of D1 as the page uses, with the first `migrations` applied
 * @param {number} [migrations]
 */
function createDb(migrations) {
	const db = new DatabaseSync(':memory:');
	const folder = new URL('migrations/', root);
	for (const file of readdirSync(folder).sort().slice(0, migrations)) {
		db.exec(readFileSync(new URL(file, folder), 'utf8'));
	}
	/** @param {string} sql @param {any[]} values */
	const statement = (sql, values) => ({
		bind: (/** @type {any[]} */ ...bound) => statement(sql, bound),
		all: async () => ({ results: db.prepare(sql).all(...values) }),
		first: async () => db.prepare(sql).get(...values) ?? null
	});
	return { sqlite: db, prepare: (/** @type {string} */ sql) => statement(sql, []) };
}

/** @param {ReturnType<typeof createDb>} db @param {number} count */
function addPosts(db, count) {
	const insert = db.sqlite.prepare(
		`INSERT INTO submissions (email, name, profile_url, blog_title, blog_url, blog_url_key,
			blog_url_hint, status, reviewed_at)
		VALUES ('me@example.com', ?, ?, ?, ?, ?, '', 'approved', ?)`
	);
	const titles = [
		'<script>alert(1)</script><section data-x="1">',
		`"引用" & '引用' &copy; <br/>`,
		'👨‍👩‍👧 髙𠮷 😀 ①',
		'https://example.com/' + 'a'.repeat(170),
		'2026 年の振り返り'
	];
	for (let i = 0; i < count; i++) {
		const url = `https://example.com/${i}?a=1&b="'<>`;
		insert.run(
			`名前 <b>&${i}`,
			url,
			titles[i % titles.length],
			url,
			String(i),
			new Date(Date.UTC(2026, 11, 27, i)).toISOString()
		);
	}
}

/** @param {any} [platform] */
async function render(platform) {
	const error = console.error;
	console.error = () => {};
	try {
		/** @type {Response} */
		const response = await page.GET({ platform });
		return { response, text: await response.text() };
	} finally {
		console.error = error;
	}
}

/** @param {string} text */
function assertPeriodSyntax(text) {
	assert.deepEqual(checkHtml(text), []);
	const styles = [...text.matchAll(/<style[^>]*>([^]*?)<\/style>/g)];
	assert.equal(styles.length, 1);
	assert.deepEqual(checkCss(styles[0][1]), []);
	// The DTD allows these, but nothing here checks what is in them
	assert.doesNotMatch(text, /<script|<link[^>]*stylesheet|<[^>]*\s(style|on\w+)\s*=/i);
}

describe('the rendered page', () => {
	for (const count of [0, 1, 30, 108, 120]) {
		it(`is HTML 4.01 and CSS 2 with ${count} posts`, async () => {
			const db = createDb();
			addPosts(db, count);
			const { response, text } = await render({ env: { DB: db } });
			assert.equal(response.status, 200);
			assert.ok(response.headers.get('cloudflare-cdn-cache-control'));
			assertPeriodSyntax(text);
			assert.equal(text.match(/<td class="title">/g)?.length ?? 0, count);
			assert.equal(text.match(/bead-on/g)?.length ?? 0, Math.min(count, 108));
			assert.equal(text.includes('id="victory"'), count >= 108);
			assert.match(text, /href="\/apply"/);
		});
	}

	it('stays up, uncached, when the posts cannot be read', async () => {
		for (const platform of [undefined, { env: { DB: createDb(0) } }]) {
			const { response, text } = await render(platform);
			assert.equal(response.status, 503);
			assert.equal(response.headers.get('cloudflare-cdn-cache-control'), null);
			assertPeriodSyntax(text);
			assert.match(text, /一覧を表示できません/);
		}
	});

	it('does not need the table of the counter', async () => {
		const { response } = await render({ env: { DB: createDb(1) } });
		assert.equal(response.status, 200);
	});
});

describe('the DTD check', () => {
	const doctype =
		'<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">';
	/** @param {string} body */
	const wrap = (body) => `${doctype}<html><head><title>a</title></head><body>${body}</body></html>`;

	it('accepts what was common in 2000', () => {
		const body =
			'<center><font color="red">日本語 &copy;</font><br><img src="a.gif" alt=""></center>';
		assert.deepEqual(checkHtml(wrap(body)), []);
	});

	for (const body of [
		'<section>a</section>',
		'<main>a</main>',
		'<video src="a"></video>',
		'<svg></svg>',
		'<marquee>a</marquee>',
		'<p data-a="1">a</p>',
		'<p role="note">a</p>',
		'<p aria-label="a">a</p>',
		'<img src="a.gif" alt="" loading="lazy">',
		'<img src="a.gif">',
		'<form action="a"><p><input type="email"></p></form>',
		'<form action="a"><p><input placeholder="a"></p></form>',
		'<a href="a"><div>a</div></a>',
		'<b><i>a</b></i>'
	]) {
		it(`rejects ${body}`, () => assert.notDeepEqual(checkHtml(wrap(body)), []));
	}

	it('rejects the doctype of HTML5', () => {
		assert.notDeepEqual(checkHtml(wrap('a').replace(doctype, '<!doctype html>')), []);
	});
});

describe('the access counter', () => {
	/** @param {any} env @param {string} [method] */
	const visit = async (env, method = 'GET') => {
		const error = console.error;
		console.error = () => {};
		const response = await counter.GET({
			platform: { env },
			request: new Request('http://localhost/', { method }),
			getClientAddress: () => '192.0.2.1'
		});
		console.error = error;
		assert.equal(response.headers.get('content-type'), 'image/gif');
		assert.equal(response.headers.get('cache-control'), 'no-store');
		return Buffer.from(await response.arrayBuffer());
	};
	/** @param {number} [views] */
	const picture = (views) => Buffer.from(drawCounter(views));

	it('counts every GET', async () => {
		const env = { DB: createDb() };
		assert.deepEqual(await visit(env), picture(1));
		assert.deepEqual(await visit(env), picture(2));
		assert.deepEqual(await visit(env, 'HEAD'), picture(2));
	});

	it('shows the number without counting above the rate limit', async () => {
		const env = { DB: createDb(), COUNTER_LIMIT: { limit: async () => ({ success: false }) } };
		assert.deepEqual(await visit(env), picture(0));
	});

	it('shows dashes when the table is missing', async () => {
		assert.deepEqual(await visit({ DB: createDb(1) }), picture());
	});

	it('knows a kiriban', () => {
		assert.deepEqual([108, 216, 77, 1000, 1111].filter(isKiriban), [108, 216, 77, 1000, 1111]);
		assert.deepEqual([0, 1, 7, 100, 109, 1001].filter(isKiriban), []);
	});
});
