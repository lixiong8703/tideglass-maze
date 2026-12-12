// Synthesised WebAudio: brass bells, water and a low tide drone.
// No audio files, no network — every sound is built from oscillators.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.06, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.018); },
  splash() { noiseBurst(0.16, 0.05); tone(320, 0.14, 'sine', 0.04, 180); },
  shard(n) { tone(660 + n * 160, 0.35, 'triangle', 0.14); tone(990 + n * 160, 0.45, 'sine', 0.1, null, 0.07); },
  gateOpen() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, i * 0.11)); },
  locked() { tone(196, 0.22, 'square', 0.05); tone(185, 0.3, 'square', 0.05, null, 0.13); },
  wardenHit() { tone(220, 0.3, 'sawtooth', 0.1, 90); noiseBurst(0.2, 0.08); },
  dash() { noiseBurst(0.14, 0.045); },
  levelClear() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, null, i * 0.12)); },
  win() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.8, 'triangle', 0.13, null, i * 0.14)); },
  click() { tone(880, 0.08, 'triangle', 0.07); },
};
