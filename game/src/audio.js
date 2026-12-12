// Tiny clockwork synth: every sound is oscillators and filtered noise,
// so the game ships no audio files and plays fully offline.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function clack(gain = 0.08, when = 0) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * 0.045);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  step() { clack(0.035); },
  bump() { tone(110, 0.09, 'triangle', 0.10); clack(0.05); },
  slide(cells) { tone(320, 0.16 + cells * 0.02, 'sine', 0.05, 0, 140); },
  rotate() { clack(0.09); clack(0.07, 0.07); clack(0.09, 0.14); tone(196, 0.22, 'triangle', 0.07); },
  cog() { tone(1318, 0.14, 'sine', 0.10); tone(1975, 0.2, 'sine', 0.07, 0.05); },
  key() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, i * 0.08)); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.09, 0, 82); clack(0.12); },
  locked() { tone(164, 0.16, 'square', 0.05); tone(164, 0.16, 'square', 0.05, 0.18); },
  bell() {
    [523, 784, 1046, 1568].forEach((f, i) => tone(f, 1.1, 'sine', 0.13 - i * 0.02, i * 0.02));
    tone(261, 1.4, 'sine', 0.10);
  },
  tick() { clack(0.025); },
};
