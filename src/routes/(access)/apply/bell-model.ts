/**
 * A temple bell (108 strokes on New Year's Eve) in its belfry, as a flat-shaded triangle list.
 * The y axis points up, the striker log hangs along +x, and the floor is y = 0.
 */

type Vec3 = [number, number, number];
/** How much a vertex follows [the swinging bell, the striker log]: 0 stays, 1 follows */
type Follow = [bell: number, log: number];

/** Position (3), color (3), follow (2) */
export const FLOATS_PER_VERTEX = 8;

/** The bell swings around the z axis at this height */
export const PIVOT_Y = 2.42;
export const STRIKE_Y = 1.02;
/** Distance between the resting log and the bell */
export const LOG_GAP = 0.5;
export const ROPE_LENGTH = 1.5;
/** The floor reaches this far from the center in x and z */
export const FLOOR = [2.1, 1.7] as const;

const STILL: Follow = [0, 0];
const BELL: Follow = [1, 0];
const LOG: Follow = [0, 1];

const BRONZE: Vec3 = [0.36, 0.56, 0.49];
const BRONZE_LIGHT: Vec3 = [0.55, 0.72, 0.58];
const BRONZE_DARK: Vec3 = [0.16, 0.25, 0.23];
const VERMILION: Vec3 = [0.83, 0.29, 0.18];
const WOOD: Vec3 = [0.72, 0.52, 0.33];
const WOOD_DARK: Vec3 = [0.42, 0.28, 0.2];
const ROPE: Vec3 = [0.88, 0.8, 0.62];
const STONE: Vec3 = [0.78, 0.77, 0.74];
const TILE: Vec3 = [0.33, 0.38, 0.47];
const TILE_DARK: Vec3 = [0.24, 0.28, 0.36];

export function buildModel() {
	const data: number[] = [];

	const vertex = (p: Vec3, color: Vec3, follow: Follow) => data.push(...p, ...color, ...follow);

	const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: Vec3, follow = STILL) => {
		for (const p of [a, b, c, a, c, d]) vertex(p, color, follow);
	};

	const box = (min: Vec3, max: Vec3, color: Vec3, follow = STILL) => {
		const [x0, y0, z0] = min;
		const [x1, y1, z1] = max;
		const bottom: Vec3[] = [
			[x0, y0, z0],
			[x1, y0, z0],
			[x1, y0, z1],
			[x0, y0, z1]
		];
		const top = bottom.map(([x, , z]): Vec3 => [x, y1, z]);
		quad(bottom[0], bottom[1], bottom[2], bottom[3], color, follow);
		quad(top[0], top[1], top[2], top[3], color, follow);
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4;
			quad(bottom[i], bottom[j], top[j], top[i], color, follow);
		}
	};

	/** Rings of [radius, position along the axis], each with the color of the band after it */
	const lathe = (
		rings: [radius: number, along: number, color: Vec3][],
		sides: number,
		place: (across: number, along: number, depth: number) => Vec3,
		follow: Follow
	) => {
		const point = ([radius, along]: (typeof rings)[number], side: number) => {
			const angle = ((side + 0.5) / sides) * 2 * Math.PI;
			return place(radius * Math.cos(angle), along, radius * Math.sin(angle));
		};
		for (let r = 0; r + 1 < rings.length; r++) {
			for (let s = 0; s < sides; s++) {
				quad(
					point(rings[r], s),
					point(rings[r], s + 1),
					point(rings[r + 1], s + 1),
					point(rings[r + 1], s),
					rings[r][2],
					follow
				);
			}
		}
	};

	// Everything up to `shadowVertices` also casts a shadow on the floor

	// Bell: inside, lip, bands and shoulder
	lathe(
		[
			[0, 1.85, BRONZE_DARK],
			[0.5, 1.8, BRONZE_DARK],
			[0.62, 0.55, BRONZE_LIGHT],
			[0.76, 0.55, BRONZE_LIGHT],
			[0.76, 0.68, BRONZE],
			[0.7, 0.76, BRONZE],
			[0.68, 1.16, BRONZE_LIGHT],
			[0.675, 1.24, BRONZE],
			[0.64, 1.78, BRONZE_LIGHT],
			[0.62, 1.86, BRONZE],
			[0.5, 2.04, BRONZE],
			[0.24, 2.14, BRONZE],
			[0, 2.16, BRONZE]
		],
		12,
		(x, y, z) => [x, y, z],
		BELL
	);

	// Two rows of studs
	for (const [y, radius] of [
		[1.4, 0.64],
		[1.62, 0.625]
	]) {
		for (let s = 0; s < 12; s++) {
			const angle = ((s + 1) / 12) * 2 * Math.PI;
			lathe(
				[
					[0.055, radius - 0.02, BRONZE_LIGHT],
					[0, radius + 0.07, BRONZE_LIGHT]
				],
				4,
				(across, along, up) => [
					along * Math.cos(angle) - across * Math.sin(angle),
					y + up,
					along * Math.sin(angle) + across * Math.cos(angle)
				],
				BELL
			);
		}
	}

	// The boss that the log strikes, and the loop that the bell hangs from
	lathe(
		[
			[0.17, 0.64, BRONZE_LIGHT],
			[0.14, 0.74, BRONZE_LIGHT],
			[0, 0.74, BRONZE_LIGHT]
		],
		8,
		(y, x, z) => [x, STRIKE_Y + y, z],
		BELL
	);
	box([-0.17, 2.1, -0.06], [-0.08, 2.4, 0.06], BRONZE_LIGHT, BELL);
	box([0.08, 2.1, -0.06], [0.17, 2.4, 0.06], BRONZE_LIGHT, BELL);
	box([-0.17, 2.36, -0.06], [0.17, 2.46, 0.06], BRONZE_LIGHT, BELL);

	// Log, with a rope around it below each hanging point
	const tip = 0.74 + LOG_GAP;
	const alongX = (y: number, x: number, z: number): Vec3 => [x, STRIKE_Y + y, z];
	lathe(
		[
			[0, tip, ROPE],
			[0.13, tip, WOOD],
			[0.15, tip + 0.08, WOOD],
			[0.15, tip + 1.5, ROPE],
			[0, tip + 1.5, ROPE]
		],
		8,
		alongX,
		LOG
	);
	for (const x of [tip + 0.3, tip + 1.2]) {
		lathe(
			[
				[0.17, x - 0.05, ROPE],
				[0.17, x + 0.05, ROPE]
			],
			8,
			alongX,
			LOG
		);
		// The lower end follows the log while the upper end stays on the beam
		const [low, high] = [STRIKE_Y + 0.12, STRIKE_Y + ROPE_LENGTH];
		const w = 0.025;
		const corners = [
			[-w, -w],
			[w, -w],
			[w, w],
			[-w, w]
		];
		corners.forEach(([ax, az], i) => {
			const [bx, bz] = corners[(i + 1) % 4];
			const a: Vec3 = [x + ax, low, az];
			const b: Vec3 = [x + bx, low, bz];
			const c: Vec3 = [x + bx, high, bz];
			const d: Vec3 = [x + ax, high, az];
			for (const p of [a, b, c, a, c, d]) vertex(p, ROPE, p[1] === low ? LOG : STILL);
		});
	}

	for (const x of [-1.45, 1.45]) {
		for (const z of [-1.15, 1.15]) {
			box([x - 0.1, 0, z - 0.1], [x + 0.1, 2.75, z + 0.1], VERMILION);
			box([x - 0.16, 0, z - 0.16], [x + 0.16, 0.14, z + 0.16], TILE_DARK);
		}
	}

	const shadowVertices = data.length / FLOATS_PER_VERTEX;

	// Beams
	for (const z of [-1.15, 1.15]) box([-1.7, 2.42, z - 0.07], [1.7, 2.62, z + 0.07], VERMILION);
	for (const x of [-1.45, 1.45]) box([x - 0.07, 2.52, -1.4], [x + 0.07, 2.7, 1.4], VERMILION);
	box([-1.6, 2.46, -0.09], [2.65, 2.64, 0.09], WOOD_DARK);

	// Stone base
	box([-FLOOR[0], -0.2, -FLOOR[1]], [FLOOR[0], 0, FLOOR[1]], STONE);
	box([-FLOOR[0] - 0.25, -0.4, -FLOOR[1] - 0.25], [FLOOR[0] + 0.25, -0.2, FLOOR[1] + 0.25], STONE);

	// Roof: rings of [half width, half depth, height, corner lift] from the eaves to the ridge
	const ring = (x: number, z: number, y: number, lift: number): Vec3[] => [
		[-x, y + lift, -z],
		[0, y, -z],
		[x, y + lift, -z],
		[x, y, 0],
		[x, y + lift, z],
		[0, y, z],
		[-x, y + lift, z],
		[-x, y, 0]
	];
	const roof: [Vec3[], Vec3][] = [
		[ring(1.3, 1, 2.66, 0), WOOD_DARK],
		[ring(2.6, 2.1, 2.66, 0.16), TILE_DARK],
		[ring(2.65, 2.15, 2.78, 0.18), TILE],
		[ring(1.6, 1.1, 3.25, 0.03), TILE],
		[ring(0.95, 0.1, 3.95, 0), TILE]
	];
	for (let r = 0; r + 1 < roof.length; r++) {
		const [lower, color] = roof[r];
		const upper = roof[r + 1][0];
		for (let i = 0; i < 8; i++) {
			const j = (i + 1) % 8;
			quad(lower[i], lower[j], upper[j], upper[i], color);
		}
	}
	box([-1.1, 3.88, -0.13], [1.1, 4.08, 0.13], TILE_DARK);
	for (const x of [-1.1, 1.1]) box([x - 0.08, 3.86, -0.17], [x + 0.08, 4.2, 0.17], TILE_DARK);

	return { vertices: new Float32Array(data), shadowVertices };
}
