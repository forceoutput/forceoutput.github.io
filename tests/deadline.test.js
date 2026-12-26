import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { after, afterEach, beforeEach, describe, it, mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = new URL('../', import.meta.url);

// Runs the real page and action without a build
const vite = await createServer({
	root: fileURLToPath(root),
	server: { middlewareMode: true, hmr: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	logLevel: 'error'
});
after(() => vite.close());
const { DEADLINE, DEADLINE_LABEL, isClosed } = await vite.ssrLoadModule('/src/lib/deadline.ts');
const { createSubmission } = await vite.ssrLoadModule('/src/lib/server/submissions.ts');
const { actions, load } = await vite.ssrLoadModule('/src/routes/(access)/apply/+page.server.ts');
const { default: Page } = await vite.ssrLoadModule('/src/routes/(access)/apply/+page.svelte');
const { render } = await vite.ssrLoadModule('svelte/server');

const LATE = Date.parse(DEADLINE) + 60_000;
const IN_TIME = LATE - 1;

const values = {
	name: '名前',
	profileUrl: 'https://example.com/me',
	blogTitle: '記事のタイトル',
	blogUrl: 'https://example.com/post',
	mostlyAi: true
};

/** As much of D1 as a submission uses, with its own clock */
function createDb() {
	const sqlite = new DatabaseSync(':memory:');
	const folder = new URL('migrations/', root);
	for (const file of readdirSync(folder).sort()) {
		sqlite.exec(readFileSync(new URL(file, folder), 'utf8'));
	}
	const real = new DatabaseSync(':memory:');
	const db = {
		now: 0,
		count: () => sqlite.prepare('SELECT COUNT(*) AS count FROM submissions').get()?.count,
		/** @param {string} sql @param {any[]} [bound] */
		prepare: (sql, bound = []) => ({
			bind: (/** @type {any[]} */ ...next) => db.prepare(sql, next),
			first: async () => sqlite.prepare(sql).get(...bound) ?? null,
			all: async () => ({ results: sqlite.prepare(sql).all(...bound) }),
			run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...bound).changes) } })
		})
	};
	sqlite.function('strftime', { varargs: true }, (format, time, ...modifiers) => {
		const at = time === 'now' ? new Date(db.now).toISOString() : time;
		const marks = modifiers.map(() => ', ?').join('');
		const row = real.prepare(`SELECT strftime(?, ?${marks}) AS t`).get(format, at, ...modifiers);
		return row?.t ?? null;
	});
	return db;
}

/** @param {ReturnType<typeof createDb>} db */
async function submit(db) {
	const body = new FormData();
	for (const [name, value] of Object.entries(values)) body.set(name, String(value));
	try {
		return await actions.default({
			request: new Request('http://localhost/apply', { method: 'POST', body }),
			locals: { user: { email: 'me@example.com', isAdmin: false } },
			platform: { env: { DB: db }, ctx: { waitUntil() {} } },
			url: new URL('http://localhost/apply')
		});
	} catch (thrown) {
		return thrown;
	}
}

/** @param {{ closed: boolean }} data @param {object | null} form @returns {string} */
const html = (data, form) => render(Page, { props: { data, form } }).body;

const timeZone = process.env.TZ;
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: IN_TIME }));
afterEach(() => {
	mock.timers.reset();
	if (timeZone === undefined) delete process.env.TZ;
	else process.env.TZ = timeZone;
});

describe('the deadline', () => {
	it('is a time in Japan, and its whole minute counts', () => {
		assert.match(DEADLINE, /^\d{4}-\d\d-\d\dT\d\d:\d\d\+09:00$/);
		for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
			process.env.TZ = zone;
			mock.timers.setTime(IN_TIME);
			assert.equal(isClosed(), false, zone);
			mock.timers.setTime(LATE);
			assert.equal(isClosed(), true, zone);
		}
	});

	it('is shown in Japan time', () => {
		const [date, time] = DEADLINE.replace('+09:00', '').split(/T0?/);
		assert.equal(DEADLINE_LABEL, `${date.replaceAll('-', '/')} ${time}（日本時間）`);
	});
});

describe('the form action', () => {
	it('accepts the last millisecond', async () => {
		const db = createDb();
		db.now = IN_TIME;
		const result = await submit(db);
		assert.equal(result.location, '/my?submitted');
		assert.equal(db.count(), 1);
	});

	it('refuses the next one and returns what was typed', async () => {
		const db = createDb();
		db.now = LATE;
		mock.timers.setTime(LATE);
		const result = await submit(db);
		assert.equal(result.status, 403);
		assert.deepEqual(result.data, { values, closed: true });
		assert.equal(db.count(), 0);
	});

	it('refuses when the deadline passes before the insert', async () => {
		const db = createDb();
		db.now = LATE;
		const result = await submit(db);
		assert.equal(result.status, 403);
		assert.deepEqual(result.data, { values, closed: true });
		assert.equal(db.count(), 0);
	});
});

describe('the insert', () => {
	it('has the same boundary', async () => {
		const db = createDb();
		db.now = LATE;
		assert.equal(await createSubmission(db, 'me@example.com', values, false), 'closed');
		db.now = IN_TIME;
		assert.equal(await createSubmission(db, 'me@example.com', values, false), 'created');
	});

	it('still tells the limit apart', async () => {
		const db = createDb();
		db.now = IN_TIME;
		const post = (/** @type {number} */ i) =>
			createSubmission(
				db,
				'me@example.com',
				{ ...values, blogUrl: `https://a.example/${i}` },
				false
			);
		for (let i = 0; i < 20; i++) assert.equal(await post(i), 'created');
		assert.equal(await post(20), 'limited');
	});
});

describe('the page', () => {
	it('has the form until the deadline', () => {
		const page = html(load(), null);
		assert.match(page, /<form/);
		assert.match(page, /<button/);
		assert.doesNotMatch(page, /終了しました/);
	});

	it('has the deadline instead of the form afterwards', () => {
		mock.timers.setTime(LATE);
		const page = html(load(), null);
		assert.ok(page.includes(DEADLINE_LABEL));
		assert.doesNotMatch(page, /<form|<button|<canvas/);
	});

	it('keeps what was typed when the form is sent too late', () => {
		const form = { values, closed: true };
		// With and without a page load after the action
		for (const closed of [true, false]) {
			const page = html({ closed }, form);
			assert.ok(page.includes(DEADLINE_LABEL));
			assert.match(page, /role="alert"/);
			for (const text of [values.name, values.profileUrl, values.blogTitle, values.blogUrl]) {
				assert.ok(page.includes(`value="${text}"`), text);
			}
			assert.match(page, /checked/);
			assert.doesNotMatch(page, /<button/);
		}
	});
});
