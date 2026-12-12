// All sound is synthesized with WebAudio oscillators — no audio files, no network.
// The context is created on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.03); },
  bump() { tone(90, 0.08, 'square', 0.05); },
  gem() { tone(1180, 0.12, 'sine', 0.1); tone(1560, 0.16, 'sine', 0.08, 0.06); },
  key() { tone(880, 0.1, 'triangle', 0.12); tone(1320, 0.18, 'triangle', 0.12, 0.09); },
  door() { tone(140, 0.35, 'sawtooth', 0.07, 0, 70); tone(660, 0.2, 'triangle', 0.1, 0.25); },
  locked() { tone(220, 0.12, 'square', 0.07); tone(196, 0.16, 'square', 0.07, 0.1); },
  portal() { tone(500, 0.3, 'sine', 0.12, 0, 1400); },
  lever() { tone(320, 0.1, 'square', 0.08); tone(520, 0.14, 'square', 0.08, 0.09); },
  breakWall() { tone(110, 0.25, 'sawtooth', 0.14, 0, 45); },
  pickup() { tone(740, 0.1, 'triangle', 0.1); tone(990, 0.14, 'triangle', 0.1, 0.07); },
  hurt() { tone(300, 0.25, 'sawtooth', 0.13, 0, 110); },
  shieldBreak() { tone(1500, 0.2, 'square', 0.06, 0, 500); },
  arrow() { tone(1600, 0.12, 'sine', 0.05, 0, 700); },
  compass() { tone(1040, 0.2, 'sine', 0.09); tone(1040, 0.2, 'sine', 0.06, 0.22); },
  click() { tone(620, 0.06, 'triangle', 0.07); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, i * 0.16)); },
  star(i) { tone(880 + i * 220, 0.3, 'sine', 0.13); },
};
