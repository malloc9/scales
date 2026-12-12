/** Tiny Web Audio synth: no samples, one envelope-shaped oscillator per note. */

let ctx: AudioContext | null = null;

function context(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function voice(midi: number, start: number, duration: number, gain = 0.18) {
  const ac = context();
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq(midi);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playNote(midi: number) {
  voice(midi, context().currentTime, 0.8);
}

export function playSequence(midis: number[], step = 0.28) {
  const t = context().currentTime;
  midis.forEach((m, i) => voice(m, t + i * step, 0.6));
}

/** Strum: notes start a few ms apart and ring together. */
export function playChord(midis: number[]) {
  const t = context().currentTime;
  midis.forEach((m, i) => voice(m, t + i * 0.03, 1.4, 0.12));
}
