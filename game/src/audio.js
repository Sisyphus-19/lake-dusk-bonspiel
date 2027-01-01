// audio.js — WebAudio sound: sliding rumble, stone clack, sweep swish,
// score chime. All synthesized, no files, starts on first user gesture.

let ctx = null;
let rumbleGain = null;
let swishGain = null;

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // Looping filtered noise = stone rumble on pebbled ice.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const mkLoop = (freq, type) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    return gain;
  };
  rumbleGain = mkLoop(240, 'lowpass');
  swishGain = mkLoop(2600, 'bandpass');
  return ctx;
}

export function unlockAudio() { ensureContext(); }

// speed 0..1 drives rumble loudness; sweeping drives the swish.
export function setSlideSound(speed01, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed01 * 0.18), t, 0.08);
  swishGain.gain.setTargetAtTime(sweeping ? 0.07 : 0, t, 0.05);
}

export function stoneClack(impact) {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.min(900, impact * 4), t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.09);
  gain.gain.setValueAtTime(Math.min(0.32, 0.06 + impact / 500), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.16);
}

function tone(freq, at, dur, vol = 0.14) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine'; osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export function scoreChime(points) {
  if (!ensureContext()) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) tone(notes[i], i * 0.11, 0.5);
}

export function calledShotFanfare() {
  if (!ensureContext()) return;
  [659.25, 783.99, 987.77].forEach((f, i) => tone(f, i * 0.09, 0.42, 0.12));
}

export function uiClick() {
  if (!ensureContext()) return;
  tone(880, 0, 0.08, 0.05);
}
