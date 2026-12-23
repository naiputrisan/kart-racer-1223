// audio.js — every sound is synthesized with WebAudio: engine hum that follows
// the revs, countdown beeps, item jingles, boost whoosh and a little marimba
// loop for the island. No audio files, nothing to download.

let ctx = null;
let master = null;
let engineOsc = null, engineGain = null;
let muted = false;
let musicTimer = 0, musicStep = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function beep(final) {
  tone(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.16);
}

export function sfx(name) {
  if (!ctx) return;
  if (name === 'pickup') { tone(660, 0.1, 'triangle', 0.2); tone(990, 0.14, 'triangle', 0.2, null, 0.07); }
  else if (name === 'boost') tone(220, 0.5, 'sawtooth', 0.14, 880);
  else if (name === 'launch') tone(500, 0.35, 'sine', 0.2, 1400);
  else if (name === 'drop') tone(300, 0.2, 'sine', 0.18, 120);
  else if (name === 'shield') tone(520, 0.3, 'sine', 0.16, 780);
  else if (name === 'hit') { tone(180, 0.3, 'square', 0.18, 60); tone(90, 0.4, 'triangle', 0.22, 45, 0.03); }
  else if (name === 'blocked') tone(740, 0.18, 'triangle', 0.2, 520);
  else if (name === 'lap') { tone(784, 0.14, 'triangle', 0.2); tone(1046, 0.2, 'triangle', 0.2, null, 0.12); }
  else if (name === 'finish') [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.22, null, i * 0.14));
  else if (name === 'drift') tone(1400, 0.16, 'sawtooth', 0.05, 900);
}

export function updateEngine(speedRatio, boosting, dt) {
  if (!ctx || !engineOsc) return;
  const target = muted ? 0 : 0.028 + speedRatio * 0.05;
  engineGain.gain.value += (target - engineGain.gain.value) * Math.min(1, dt * 8);
  engineOsc.frequency.value = 70 + speedRatio * 210 + (boosting ? 55 : 0);

  // A lazy pentatonic marimba loop under the race.
  musicTimer -= dt;
  if (musicTimer <= 0 && !muted) {
    musicTimer = 0.42;
    const scale = [262, 294, 330, 392, 440, 523, 587];
    const pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
    const note = scale[pattern[musicStep % pattern.length] % scale.length];
    tone(note, 0.34, 'triangle', 0.045);
    if (musicStep % 8 === 0) tone(131, 0.8, 'sine', 0.07);
    musicStep++;
  }
}
