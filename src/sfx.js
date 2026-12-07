/* Lightweight Web Audio synthesizer for Sea Battle sound effects.
 * Zero external audio assets needed; gracefully no-ops if AudioContext is blocked. */
let ctx = null;
let muted = localStorage.getItem('gb-mute') === '1';

function ac() {
  if (muted) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('gb-mute', muted ? '1' : '0');
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.14, slideTo = null, delay = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, filterFreq = 800, gain = 0.2, delay = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(filterFreq, t);
  f.frequency.exponentialRampToValueAtTime(120, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + dur + 0.02);
}

export const sfx = {
  tap()       { tone(520, 0.06, 'triangle', 0.08, 680); },
  rotate()    { tone(380, 0.08, 'sine', 0.1, 560); },
  bad()       { tone(180, 0.12, 'sawtooth', 0.08, 120); },
  splash()    { noise(0.32, 1600, 0.16); tone(320, 0.18, 'sine', 0.08, 130); },
  hit()       { noise(0.5, 900, 0.3); tone(165, 0.36, 'sawtooth', 0.22, 38); tone(95, 0.42, 'sine', 0.2, 30, 0.04); },
  torpedo()   { tone(260, 0.28, 'sine', 0.14, 90); noise(0.45, 950, 0.26, 0.14); tone(130, 0.35, 'sawtooth', 0.18, 40, 0.18); },
  airstrike() { noise(0.75, 2200, 0.22); noise(0.45, 700, 0.28, 0.2); noise(0.45, 620, 0.28, 0.38); noise(0.5, 520, 0.3, 0.54); },
  sunk()      {
    noise(0.85, 680, 0.34);
    tone(125, 0.55, 'sawtooth', 0.24, 30);
    noise(0.6, 900, 0.28, 0.16);
    tone(160, 0.45, 'sawtooth', 0.2, 36, 0.18);
    noise(0.75, 520, 0.32, 0.34);
    tone(95, 0.65, 'triangle', 0.22, 26, 0.36);
  },
  radar()     { tone(920, 0.25, 'sine', 0.12, 920); tone(1240, 0.28, 'sine', 0.09, 1240, 0.16); },
  correct()   { tone(523, 0.12, 'triangle', 0.13); tone(659, 0.12, 'triangle', 0.13, null, 0.09); tone(784, 0.22, 'triangle', 0.14, null, 0.18); },
  streak()    { [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.13, null, i * 0.07)); },
  wrong()     { tone(260, 0.16, 'sawtooth', 0.1, 200); tone(195, 0.24, 'sawtooth', 0.1, 140, 0.15); },
  coin()      { tone(1200, 0.08, 'sine', 0.09, 1600); tone(1500, 0.12, 'sine', 0.09, 2000, 0.1); },
  tick()      { tone(880, 0.055, 'triangle', 0.08, 660); },
  win() {
    // Triumphant naval victory fanfare (C major brass-like arpeggio + chord)
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, 'triangle', 0.14, null, i * 0.095));
    tone(523.25, 0.65, 'sine', 0.1, null, 0.38);
    tone(783.99, 0.65, 'triangle', 0.11, null, 0.38);
    tone(1046.5, 0.72, 'triangle', 0.13, null, 0.38);
    tone(1318.5, 0.78, 'sine', 0.11, null, 0.44);
  },
  defeat() {
    // Somber descending naval horn sequence (minor cadence)
    tone(392.0, 0.28, 'sawtooth', 0.08, 370.0, 0);
    tone(349.23, 0.28, 'sawtooth', 0.08, 329.63, 0.24);
    tone(311.13, 0.36, 'triangle', 0.11, 293.66, 0.48);
    tone(261.63, 0.78, 'triangle', 0.12, 246.94, 0.76);
    tone(130.81, 0.85, 'sine', 0.12, 116.54, 0.76);
  }
};
