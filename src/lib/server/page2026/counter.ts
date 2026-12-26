import type { D1Database } from '@cloudflare/workers-types';

const PAGE = '2026';

export async function countView(db: D1Database) {
	const row = await db
		.prepare(
			`INSERT INTO page_views (page, views) VALUES (?, 1)
			ON CONFLICT (page) DO UPDATE SET views = views + 1 RETURNING views`
		)
		.bind(PAGE)
		.first<{ views: number }>();
	return row?.views;
}

export async function readViews(db: D1Database) {
	const row = await db
		.prepare('SELECT views FROM page_views WHERE page = ?')
		.bind(PAGE)
		.first<{ views: number }>();
	return row?.views ?? 0;
}

/** 108, 216, ... / 77, 888, ... / 1000, 2000, ... */
export function isKiriban(views: number) {
	return views > 0 && (views % 108 === 0 || views % 1000 === 0 || /^(\d)\1+$/.test(String(views)));
}

// 5x7 dots, one number per row
const DIGITS: Record<string, number[]> = {
	'0': [14, 17, 19, 21, 25, 17, 14],
	'1': [4, 12, 4, 4, 4, 4, 14],
	'2': [30, 1, 1, 14, 16, 16, 31],
	'3': [30, 1, 1, 14, 1, 1, 30],
	'4': [17, 17, 17, 31, 1, 1, 1],
	'5': [31, 16, 16, 30, 1, 1, 30],
	'6': [14, 16, 16, 30, 17, 17, 14],
	'7': [31, 1, 2, 2, 4, 4, 4],
	'8': [14, 17, 17, 14, 17, 17, 14],
	'9': [14, 17, 17, 15, 1, 1, 14],
	'-': [0, 0, 0, 14, 0, 0, 0]
};

const LENGTH = 7;
const CELL = 16;
export const WIDTH = LENGTH * CELL;
export const HEIGHT = 22;

// Colour numbers: glass, its darker lower half, the gap between two digits, an unlit dot, a lit dot
const COLORS = [0x0d1823, 0x08111a, 0x26455a, 0x16293a, 0x7fd8ff, 0, 0, 0];
const GOLD = COLORS.with(4, 0xffc800);
const WHITE = COLORS.with(4, 0xffffff);

function drawDigits(text: string) {
	return Uint8Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
		const x = index % WIDTH;
		const y = Math.floor(index / WIDTH);
		const inCell = x % CELL;
		if (inCell === CELL - 1 && x < WIDTH - 1) return 2;
		const col = Math.floor((inCell - 3) / 2);
		const row = Math.floor((y - 4) / 2);
		if (inCell >= 3 && col < 5 && row >= 0 && row < 7) {
			return DIGITS[text[Math.floor(x / CELL)]][row] & (16 >> col) ? 4 : 3;
		}
		return y < HEIGHT / 2 ? 0 : 1;
	});
}

const word = (value: number) => [value & 255, value >> 8];

/**
 * The pixels in GIF's LZW format, but never compressed: a clear code often enough keeps every
 * code four bits long. The image is small, so the size does not matter.
 */
function encodePixels(pixels: Uint8Array) {
	const CLEAR = 8;
	const END = 9;
	const codes: number[] = [];
	pixels.forEach((pixel, index) => {
		if (index % 6 === 0) codes.push(CLEAR);
		codes.push(pixel);
	});
	codes.push(END);
	if (codes.length % 2) codes.push(0);

	const bytes: number[] = [];
	for (let i = 0; i < codes.length; i += 2) bytes.push(codes[i] | (codes[i + 1] << 4));
	const blocks: number[] = [];
	for (let i = 0; i < bytes.length; i += 255) {
		const block = bytes.slice(i, i + 255);
		blocks.push(block.length, ...block);
	}
	return [3, ...blocks, 0];
}

const palette = (colors: number[]) => colors.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255]);

/** Pass `undefined` when the number is not known. Every kiriban blinks in gold. */
export function drawCounter(views: number | undefined) {
	const text = views === undefined ? '-'.repeat(LENGTH) : String(views % 10 ** LENGTH);
	const pixels = encodePixels(drawDigits(text.padStart(LENGTH, '0')));
	const ascii = (value: string) => [...value].map((char) => char.charCodeAt(0));
	const frames = views !== undefined && isKiriban(views) ? [GOLD, WHITE] : [COLORS];
	const loop = [0x21, 0xff, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0];

	return Uint8Array.from([
		...ascii('GIF89a'),
		...word(WIDTH),
		...word(HEIGHT),
		...[0x00, 0, 0],
		...(frames.length > 1 ? loop : []),
		...frames.flatMap((colors) => [
			// Half a second
			...[0x21, 0xf9, 4, 0, ...word(50), 0, 0],
			...[0x2c, 0, 0, 0, 0, ...word(WIDTH), ...word(HEIGHT)],
			...[0x82, ...palette(colors)],
			...pixels
		]),
		0x3b
	]);
}
