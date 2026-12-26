import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

/** The first `byAi` posts are declared as mostly by AI, the others are not or were never asked
 * @param {ReturnType<typeof createDb>} db @param {number} count @param {number} [byAi] */
function addPosts(db, count, byAi = 0) {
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
	if (byAi > 0) {
		db.sqlite.exec(`UPDATE submissions SET mostly_ai = CASE WHEN id <= ${byAi} THEN 1
			WHEN id % 2 THEN 0 END`);
	}
}

/** @param {any} [platform] */
async function render(platform) {
	const { error, warn } = console;
	console.error = console.warn = () => {};
	try {
		/** @type {Response} */
		const response = await page.GET({ platform });
		return { response, text: await response.text() };
	} finally {
		Object.assign(console, { error, warn });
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

/** The words in the marquee @param {string} text */
function victoryOf(text) {
	const marquee = /<p id="victory"><marquee scrollamount="8">(.*?)<\/marquee>/.exec(text)?.[1];
	return marquee?.replace(/<[^>]*>/g, '');
}

/** A number of the meter, and whether it is a rainbow @param {string} text @param {string} unit */
function meterOf(text, unit) {
	const found = new RegExp(`<b( class="rainbow")?>(.*?)</b> ${unit} / 108 ${unit}`).exec(text);
	assert.ok(found);
	const colors = found[2].match(/<font color="[^"]*">/g) ?? [];
	const number = found[2].replace(/<[^>]*>/g, '');
	assert.equal(new Set(colors).size, found[1] ? number.length : 0);
	return { number, rainbow: Boolean(found[1]) };
}

/** One lit bead for every post, and a rainbow of them from 108 on @param {string} text @param {number} count */
function assertBeads(text, count) {
	const beads = [...text.matchAll(/\/2026\/bead-([a-z]+)(?:-\d)?\.gif/g)];
	for (const [path] of beads) assert.ok(existsSync(new URL(`static${path}`, root)), path);
	const lit = Array(Math.min(count, 108)).fill(count >= 108 ? 'rainbow' : 'on');
	assert.deepEqual(
		beads.map(([, name]) => name),
		[...lit, ...Array(108 - lit.length).fill('off')]
	);
	assert.equal(new Set(beads.map(([path]) => path)).size, count >= 108 ? 7 : count ? 2 : 1);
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
			assertBeads(text, count);
			assert.equal(victoryOf(text), count >= 108 ? '真・煩悩撃滅' : undefined);
			assert.match(text, /href="\/apply"/);
		});
	}

	for (const { count, byAi, power } of [
		{ count: 1, byAi: 1, power: '0.1' },
		{ count: 3, byAi: 3, power: '0.3' },
		{ count: 12, byAi: 10, power: '3' },
		{ count: 107, byAi: 1, power: '106.1' },
		{ count: 108, byAi: 1, power: '107.1' },
		{ count: 116, byAi: 9, power: '107.9' },
		{ count: 117, byAi: 10, power: '108' },
		{ count: 120, byAi: 7, power: '113.7' }
	]) {
		it(`shows ${power} OP for ${count} posts, ${byAi} of them by AI`, async () => {
			const db = createDb();
			addPosts(db, count, byAi);
			db.sqlite.exec(`INSERT INTO submissions (email, name, profile_url, blog_title, blog_url,
				blog_url_key, blog_url_hint, mostly_ai)
				VALUES ('me@example.com', '', '', '', '', 'waiting', '', 0)`);
			const { response, text } = await render({ env: { DB: db } });
			assert.equal(response.status, 200);
			assertPeriodSyntax(text);
			assert.deepEqual(meterOf(text, 'OP'), { number: power, rainbow: Number(power) >= 108 });
			assert.match(
				text,
				/人間の力による真のアウトプットパワーが煩悩を吹き飛ばす<br><span class="note">※投稿者の主観で、文章生成の8割以上が AI によるものと思った場合の OP は 0\.1 で換算されます。</
			);
			assert.deepEqual(meterOf(text, '記事'), { number: String(count), rainbow: count >= 108 });
			assertBeads(text, count);
			assert.equal(text.includes(`煩悩は残り ${108 - count} 個です。`), count < 108);
			assert.equal(text.includes('108 記事を達成しました。'), count >= 108);
			const words = Number(power) >= 108 ? '真・煩悩撃滅' : '煩悩撃滅';
			assert.equal(victoryOf(text), count >= 108 ? words : undefined);
		});
	}

	it('does not tell which posts were declared as by AI', async () => {
		const list = async (/** @type {string} */ ids) => {
			const db = createDb();
			addPosts(db, 6);
			db.sqlite.exec(`UPDATE submissions SET mostly_ai = id IN (${ids})`);
			return (await render({ env: { DB: db } })).text;
		};
		assert.equal(await list('1, 2'), await list('4, 6'));
	});

	it('counts 1 OP for every post while the column of the declaration is missing', async () => {
		const db = createDb(3);
		addPosts(db, 12);
		const { response, text } = await render({ env: { DB: db } });
		assert.equal(response.status, 200);
		assert.ok(text.includes('<b>12</b> OP / 108 OP'));
	});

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

	it('accepts a marquee, the one exception', () => {
		const body = '<p><marquee scrollamount="8">a<font color="red">b</font></marquee></p>';
		assert.deepEqual(checkHtml(wrap(body)), []);
	});

	for (const body of [
		'<section>a</section>',
		'<main>a</main>',
		'<video src="a"></video>',
		'<svg></svg>',
		'<marquee behavior="alternate">a</marquee>',
		'<marquee class="a">a</marquee>',
		'<marquee onstart="a">a</marquee>',
		'<marquee scrollamount="a">a</marquee>',
		'<marquee><a href="a">a</a></marquee>',
		'<marquee>a',
		'<blink>a</blink>',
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
