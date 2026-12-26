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

// Colour numbers: glass, its darker lower half, the gap between two digits, an unlit dot, and from
// LIT on the lit dots of each digit. A GIF needs 16 colours then, so the rest are not used.
const DARK = [0x0d1823, 0x08111a, 0x26455a, 0x16293a];
const LIT = DARK.length;
const palette = (lit: number[]) =>
	Array.from({ length: 16 }, (_, index) => DARK[index] ?? lit[index - LIT] ?? 0);
const RAINBOW = palette([0xff5040, 0xff9600, 0xffe100, 0x6cd500, 0x00c1ff, 0x6d9dff, 0xd07cff]);
const GOLD = palette(Array(LENGTH).fill(0xffc800));
const WHITE = palette(Array(LENGTH).fill(0xffffff));

function drawDigits(text: string) {
	return Uint8Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
		const x = index % WIDTH;
		const y = Math.floor(index / WIDTH);
		const inCell = x % CELL;
		if (inCell === CELL - 1 && x < WIDTH - 1) return 2;
		const col = Math.floor((inCell - 3) / 2);
		const row = Math.floor((y - 4) / 2);
		if (inCell >= 3 && col < 5 && row >= 0 && row < 7) {
			const digit = Math.floor(x / CELL);
			return DIGITS[text[digit]][row] & (16 >> col) ? LIT + digit : 3;
		}
		return y < HEIGHT / 2 ? 0 : 1;
	});
}

const word = (value: number) => [value & 255, value >> 8];

/**
 * The pixels in GIF's LZW format, but never compressed: a clear code often enough keeps every
 * code five bits long. The image is small, so the size does not matter.
 */
function encodePixels(pixels: Uint8Array) {
	const CLEAR = 16;
	const END = 17;
	const codes: number[] = [];
	pixels.forEach((pixel, index) => {
		if (index % 14 === 0) codes.push(CLEAR);
		codes.push(pixel);
	});
	codes.push(END);

	const bytes: number[] = Array(Math.ceil((codes.length * 5) / 8)).fill(0);
	codes.forEach((code, index) => {
		const bit = index * 5;
		const shifted = code << (bit % 8);
		bytes[bit >> 3] |= shifted & 255;
		if (shifted > 255) bytes[(bit >> 3) + 1] |= shifted >> 8;
	});
	const blocks: number[] = [];
	for (let i = 0; i < bytes.length; i += 255) {
		const block = bytes.slice(i, i + 255);
		blocks.push(block.length, ...block);
	}
	return [4, ...blocks, 0];
}

const bytesOf = (colors: number[]) => colors.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255]);

/**
 * Pass `undefined` when the number is not known. The digits are a rainbow, and every kiriban blinks
 * in gold.
 */
export function drawCounter(views: number | undefined) {
	const text = views === undefined ? '-'.repeat(LENGTH) : String(views % 10 ** LENGTH);
	const pixels = encodePixels(drawDigits(text.padStart(LENGTH, '0')));
	const ascii = (value: string) => [...value].map((char) => char.charCodeAt(0));
	const frames = views !== undefined && isKiriban(views) ? [GOLD, WHITE] : [RAINBOW];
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
			...[0x83, ...bytesOf(colors)],
			...pixels
		]),
		0x3b
	]);
}
