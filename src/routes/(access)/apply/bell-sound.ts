/** Partials of the bell: [frequency in Hz, loudness, seconds until it has faded to 1/1000] */
const PARTIALS = [
	// Two close frequencies make the slow beat of a temple bell
	[148, 0.5, 3.6],
	[150.5, 0.35, 3.6],
	[297, 0.3, 2.6],
	[402, 0.22, 2],
	[611, 0.14, 1.3],
	[873, 0.09, 0.8],
	[1290, 0.05, 0.4],
	// The wood hitting the bronze
	[84, 0.5, 0.15]
] as const;

let context: AudioContext | undefined;

/** Browsers allow sound only from a user action, so call this from the press itself. */
export function unlockSound() {
	context ??= new AudioContext();
	void context.resume();
}

export function playStrike() {
	if (!context) return;
	const start = context.currentTime;
	const output = new GainNode(context, { gain: 0.3 });
	output.connect(context.destination);
	for (const [frequency, loudness, fade] of PARTIALS) {
		const envelope = new GainNode(context, { gain: 0 });
		envelope.gain.setValueAtTime(0, start);
		envelope.gain.linearRampToValueAtTime(loudness, start + 0.004);
		envelope.gain.exponentialRampToValueAtTime(loudness / 1000, start + fade);
		const oscillator = new OscillatorNode(context, { frequency });
		oscillator.connect(envelope).connect(output);
		oscillator.start(start);
		oscillator.stop(start + fade);
	}
}
