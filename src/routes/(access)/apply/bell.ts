/// <reference types="@webgpu/types" />
import {
	buildModel,
	FLOATS_PER_VERTEX,
	FLOOR,
	LOG_GAP,
	PIVOT_Y,
	ROPE_LENGTH,
	STRIKE_Y
} from './bell-model';
import { playStrike, unlockSound } from './bell-sound';

export type Bell = { ring: () => void };

const SAMPLES = 4;
const DEPTH_FORMAT = 'depth24plus';

const EYE: Vec3 = [-2.6, 2.1, 9.4];
const TARGET: Vec3 = [0.1, 1.76, 0];
const FIELD_OF_VIEW = 0.55;

const SHADER = /* wgsl */ `
struct Scene {
	view_projection: mat4x4f,
	eye: vec4f,
	pose: vec4f, // bell angle, log x, log y
}
@group(0) @binding(0) var<uniform> scene: Scene;

const LIGHT = vec3f(-0.42, 0.72, 0.55);

struct Vertex {
	@builtin(position) clip: vec4f,
	@location(0) world: vec3f,
	@location(1) color: vec3f,
	@location(2) @interpolate(flat) is_shadow: u32,
}

// Instance 1 is the shadow: the same triangles, flattened onto the floor along the light
@vertex fn vertex(
	@location(0) position: vec3f,
	@location(1) color: vec3f,
	@location(2) follow: vec2f,
	@builtin(instance_index) is_shadow: u32,
) -> Vertex {
	let angle = scene.pose.x * follow.x;
	let arm = position.xy - vec2f(0, ${PIVOT_Y});
	var world = vec3f(
		arm.x * cos(angle) - arm.y * sin(angle),
		arm.x * sin(angle) + arm.y * cos(angle) + ${PIVOT_Y},
		position.z,
	);
	world += vec3f(scene.pose.yz * follow.y, 0);
	if (is_shadow == 1) {
		world -= LIGHT * (world.y - 0.01) / LIGHT.y;
	}
	return Vertex(scene.view_projection * vec4f(world, 1), world, color, is_shadow);
}

@fragment fn fragment(in: Vertex) -> @location(0) vec4f {
	// The slope of the triangle on screen gives one normal per face
	var normal = normalize(cross(dpdx(in.world), dpdy(in.world)));
	if (dot(normal, scene.eye.xyz - in.world) < 0) { normal = -normal; }
	if (in.is_shadow == 1) {
		if (any(abs(in.world.xz) > vec2f(${FLOOR.join(', ')}))) { discard; }
		return vec4f(0.6, 0.6, 0.62, 1);
	}
	let light = 0.5 + 0.15 * normal.y + 0.5 * max(dot(normal, normalize(LIGHT)), 0);
	return vec4f(in.color * light, 1);
}
`;

/** Resolves to `undefined` when WebGPU has no adapter, and rejects when it does not work. */
export async function createBell(
	canvas: HTMLCanvasElement,
	onLost: () => void
): Promise<Bell | undefined> {
	const adapter = await navigator.gpu.requestAdapter();
	const context = canvas.getContext('webgpu');
	if (!adapter || !context) return;
	const device = await adapter.requestDevice();

	const format = navigator.gpu.getPreferredCanvasFormat();
	context.configure({ device, format, alphaMode: 'premultiplied' });

	const module = device.createShaderModule({ code: SHADER });
	const pipeline = await device.createRenderPipelineAsync({
		layout: 'auto',
		vertex: {
			module,
			buffers: [
				{
					arrayStride: FLOATS_PER_VERTEX * 4,
					attributes: [
						{ shaderLocation: 0, offset: 0, format: 'float32x3' },
						{ shaderLocation: 1, offset: 12, format: 'float32x3' },
						{ shaderLocation: 2, offset: 24, format: 'float32x2' }
					]
				}
			]
		},
		fragment: { module, targets: [{ format }] },
		depthStencil: { format: DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: 'less' },
		multisample: { count: SAMPLES }
	});

	const { vertices, shadowVertices } = buildModel();
	const vertexBuffer = device.createBuffer({
		size: vertices.byteLength,
		usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
	});
	device.queue.writeBuffer(vertexBuffer, 0, vertices);

	const scene = new Float32Array(24);
	const sceneBuffer = device.createBuffer({
		size: scene.byteLength,
		usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
	});
	const bindGroup = device.createBindGroup({
		layout: pipeline.getBindGroupLayout(0),
		entries: [{ binding: 0, resource: { buffer: sceneBuffer } }]
	});

	const motion = createMotion();
	let targets: { color: GPUTexture; depth: GPUTexture } | undefined;
	let lost = false;

	function resize() {
		const scale = Math.min(devicePixelRatio, 2);
		canvas.width = Math.round(canvas.clientWidth * scale);
		canvas.height = Math.round(canvas.clientHeight * scale);
		targets?.color.destroy();
		targets?.depth.destroy();
		targets = undefined;
		if (!canvas.width || !canvas.height) return;

		const texture = (textureFormat: GPUTextureFormat) =>
			device.createTexture({
				size: [canvas.width, canvas.height],
				format: textureFormat,
				sampleCount: SAMPLES,
				usage: GPUTextureUsage.RENDER_ATTACHMENT
			});
		targets = { color: texture(format), depth: texture(DEPTH_FORMAT) };
		scene.set(viewProjection(canvas.width / canvas.height));
		scene.set(EYE, 16);
	}

	function draw() {
		if (!targets || lost) return;
		scene.set(motion.pose(), 20);
		device.queue.writeBuffer(sceneBuffer, 0, scene);

		const encoder = device.createCommandEncoder();
		const pass = encoder.beginRenderPass({
			colorAttachments: [
				{
					view: targets.color.createView(),
					resolveTarget: context!.getCurrentTexture().createView(),
					loadOp: 'clear',
					storeOp: 'discard'
				}
			],
			depthStencilAttachment: {
				view: targets.depth.createView(),
				depthClearValue: 1,
				depthLoadOp: 'clear',
				depthStoreOp: 'discard'
			}
		});
		pass.setPipeline(pipeline);
		pass.setBindGroup(0, bindGroup);
		pass.setVertexBuffer(0, vertexBuffer);
		pass.draw(vertices.length / FLOATS_PER_VERTEX);
		pass.draw(shadowVertices, 1, 0, 1);
		pass.end();
		device.queue.submit([encoder.finish()]);
	}

	let previous: number | undefined;
	function frame(now: number) {
		// A long gap, such as a hidden tab, must not turn into a jump
		const moving = motion.advance(Math.min((now - (previous ?? now)) / 1000, 0.05));
		draw();
		previous = moving ? now : undefined;
		if (moving && !lost) requestAnimationFrame(frame);
	}

	new ResizeObserver(() => {
		resize();
		draw();
	}).observe(canvas);

	void device.lost.then(() => {
		lost = true;
		onLost();
	});

	return {
		ring() {
			unlockSound();
			if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
				playStrike();
				return;
			}
			const resting = previous === undefined;
			motion.push();
			if (resting) requestAnimationFrame(frame);
		}
	};
}

/** Two damped pendulums, the bell and the log. A push drives the log into the bell. */
function createMotion() {
	const STEP = 1 / 240;
	const bell = { angle: 0, speed: 0 };
	const log = { x: 0, speed: 0 };
	let pushing = false;
	let rest = 0;

	function step() {
		bell.speed += (-32 * bell.angle - 1.8 * bell.speed) * STEP;
		bell.angle += bell.speed * STEP;

		log.speed += (pushing ? -24 : -9 * log.x - 2.2 * log.speed) * STEP;
		log.x += log.speed * STEP;

		const surface = (PIVOT_Y - STRIKE_Y) * Math.sin(bell.angle) - LOG_GAP;
		if (log.x > surface) return;
		log.x = surface;
		log.speed = Math.max(log.speed, 0);
		if (pushing) {
			pushing = false;
			log.speed = 2.4;
			bell.speed = Math.max(bell.speed - 1.1, -1.4);
			playStrike();
		}
	}

	return {
		push() {
			pushing = true;
		},
		/** Returns whether anything still moves */
		advance(seconds: number) {
			for (rest += seconds; rest >= STEP; rest -= STEP) step();
			const moving =
				pushing ||
				Math.abs(bell.angle) + Math.abs(bell.speed) / 5 > 0.002 ||
				Math.abs(log.x) + Math.abs(log.speed) / 3 > 0.004;
			if (!moving) bell.angle = bell.speed = log.x = log.speed = rest = 0;
			return moving;
		},
		pose: () => [
			bell.angle,
			log.x,
			ROPE_LENGTH - Math.sqrt(Math.max(ROPE_LENGTH ** 2 - log.x ** 2, 0))
		]
	};
}

type Vec3 = [number, number, number];

/** Column-major, with depth from 0 to 1 */
function viewProjection(aspect: number) {
	const normalize = (v: Vec3) => v.map((n) => n / Math.hypot(...v)) as Vec3;
	const cross = (a: Vec3, b: Vec3): Vec3 => [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0]
	];
	const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

	const back = normalize([EYE[0] - TARGET[0], EYE[1] - TARGET[1], EYE[2] - TARGET[2]]);
	const right = normalize(cross([0, 1, 0], back));
	const up = cross(back, right);

	const [near, far] = [4, 20];
	// Narrow canvases need a wider view to keep the log in the picture
	const zoom = Math.min(1, aspect / 1.35) / Math.tan(FIELD_OF_VIEW / 2);
	const depth = far / (near - far);

	return [0, 1, 2]
		.flatMap((i) => [(right[i] * zoom) / aspect, up[i] * zoom, back[i] * depth, -back[i]])
		.concat(
			(-dot(right, EYE) * zoom) / aspect,
			-dot(up, EYE) * zoom,
			-dot(back, EYE) * depth + near * depth,
			dot(back, EYE)
		);
}
