// main.js — Sambal Circuit game loop and race direction: title screen,
// countdown on the grid, 3 laps against 7 rivals with items and a dirt
// shortcut, final-lap drama, results, and an attract/demo mode (?demo=grid,
// ?demo=race, ?demo=item, ?demo=finish) that stages the game for screenshots.

import { TRACK, SAMPLES, buildScenery, sampleAt } from './track.js';
import { RACERS, makeKart, stepKart, sortPlaces, kartSpeed } from './karts.js';
import { makeItemBoxes, updateItemBoxes, useItem, updateProjectiles } from './items.js';
import { aiInput } from './ai.js';
import { drawScene } from './render.js';
import { initAudio, toggleMute, beep, sfx, updateEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const LAPS_TOTAL = 3;
const params = new URLSearchParams(location.search);
const DEMO = params.get('demo');

const state = {
  phase: 'title', // title | countdown | race | results
  time: 0, raceTime: 0, countdown: 3.6, lastBeep: 4,
  karts: [], player: null, order: [],
  boxes: makeItemBoxes(), projectiles: [], hazards: [], particles: [],
  scenery: buildScenery(),
  camera: { x: 0, y: 300, zoom: 0.62 },
  banner: '', bannerSub: '', bannerTime: 0,
  lapsTotal: LAPS_TOTAL, demo: DEMO,
};

const keys = new Set();
const mouse = { x: 640, y: 360, down: false, active: false };
let itemQueued = false;

function resetRace() {
  state.karts = RACERS.map((racer, i) => makeKart(racer, i === 0 ? 5 : i < 5 ? i - 1 : i));
  state.player = state.karts[0];
  state.boxes = makeItemBoxes();
  state.projectiles = [];
  state.hazards = [];
  state.particles = [];
  state.raceTime = 0;
  state.banner = ''; state.bannerTime = 0;
  state.order = sortPlaces(state.karts);
  snapCamera();
}

function snapCamera() {
  const p = state.player;
  state.camera.x = p.x; state.camera.y = p.y;
  state.camera.zoom = state.phase === 'title' ? 0.5 : 0.92;
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastBeep = 4;
  state.camera.zoom = 0.78;
}

function showBanner(text, sub = '', seconds = 2.2) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerTime = seconds;
}

function playerInput() {
  let throttle = 0, steer = 0;
  if (keys.has('arrowup') || keys.has('w')) throttle += 1;
  if (keys.has('arrowdown') || keys.has('s')) throttle -= 1;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  if (steer === 0 && mouse.active && throttle !== 0) {
    // Mouse steering: lean toward the pointer side of the kart.
    steer = Math.max(-1, Math.min(1, (mouse.x - 640) / 330));
    if (Math.abs(steer) < 0.12) steer = 0;
  }
  if (throttle === 0 && mouse.down) throttle = 1;
  return { throttle, steer, drift: keys.has('shift') };
}

function spawnParticles(x, y, n, color, speed, size, life = 0.7, up = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up,
      life: life * (0.6 + Math.random() * 0.8), color,
      size: size * (0.6 + Math.random() * 0.9),
    });
  }
}

function onItemPickup(kart) {
  spawnParticles(kart.x, kart.y, 14, '#ffd23f', 130, 4.5, 0.6);
  if (kart === state.player) sfx('pickup');
}

function onItemHit(kart, kind) {
  if (kind === 'blocked') {
    spawnParticles(kart.x, kart.y, 16, '#7fe3f5', 170, 5, 0.6);
    if (kart === state.player) sfx('blocked');
    return;
  }
  spawnParticles(kart.x, kart.y, 26, '#ffb703', 220, 6, 0.9);
  spawnParticles(kart.x, kart.y, 12, '#ffffff', 150, 4, 0.7);
  if (kart === state.player) {
    sfx('hit');
    showBanner('SPUN OUT!', 'a rival item got you — back on it!', 1.5);
  }
}

function collideKarts() {
  const ks = state.karts;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 46 * 46 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (46 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.55;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        if (Math.abs(rel) > 90) spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, 8, '#ffffff', 120, 3.6, 0.4);
      }
    }
  }
}

let prevPlayerLap = 1;

function stepRace(dt) {
  state.raceTime += dt;
  const world = state;

  for (const kart of state.karts) {
    let input;
    if (kart === state.player && !DEMO) {
      input = playerInput();
      if (itemQueued) {
        itemQueued = false;
        const ev = useItem(kart, world);
        if (ev) sfx(ev);
      }
    } else {
      input = aiInput(kart, state.karts, state.boxes, state.raceTime);
      if (input.useItemNow && !(DEMO && kart === state.player)) {
        const ev = useItem(kart, world);
        if (ev && kart === state.player) sfx(ev);
      }
    }
    if (kart.finished) input = { throttle: 0.35, steer: input.steer, drift: false };
    stepKart(kart, input, dt);

    // Drift smoke and boost sparks.
    if (kart.smoke > 0.25 && Math.random() < 0.65) {
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 20, y: kart.y - Math.sin(kart.angle) * 20,
        vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 30,
        vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 30,
        life: 0.55, color: kart.onDirt || kart.offroad ? '#c9a86a' : '#e8edf2', size: 7,
      });
    }
    if (kart.boostTime > 0 && Math.random() < 0.8) {
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
        vx: -Math.cos(kart.angle) * 160, vy: -Math.sin(kart.angle) * 160,
        life: 0.32, color: '#ffb703', size: 5,
      });
    }
  }

  collideKarts();
  updateItemBoxes(state.boxes, state.karts, dt, onItemPickup);
  updateProjectiles(state, state.karts, dt, onItemHit);
  state.order = sortPlaces(state.karts);

  // Lap and finish bookkeeping.
  for (const kart of state.karts) {
    if (!kart.finished && kart.progress >= SAMPLES * LAPS_TOTAL) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      spawnParticles(kart.x, kart.y, 40, '#ffd23f', 260, 5.5, 1.1, 60);
      if (kart === state.player) {
        sfx('finish');
        state.phase = 'results';
        showBanner('', '', 0);
      }
    }
  }
  if (state.player.lap !== prevPlayerLap && !state.player.finished) {
    prevPlayerLap = state.player.lap;
    if (state.player.lap === LAPS_TOTAL) {
      showBanner('FINAL LAP!', 'one more time around the volcano', 2.4);
      sfx('lap');
    } else if (state.player.lap <= LAPS_TOTAL) {
      showBanner(`LAP ${state.player.lap}`, '', 1.6);
      sfx('lap');
    }
  }
}

function updateCamera(dt) {
  const p = state.player;
  if (state.phase === 'title') {
    // Slow orbit over the island behind the title card.
    const t = state.time * 0.05;
    state.camera.x = 300 + Math.cos(t) * 420;
    state.camera.y = 90 + Math.sin(t) * 300;
    state.camera.zoom += (0.46 - state.camera.zoom) * dt;
    return;
  }
  const lookX = p.x + p.vx * 0.42, lookY = p.y + p.vy * 0.42;
  const ease = Math.min(1, dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  const targetZoom = state.phase === 'countdown' ? 0.78 : p.boostTime > 0 ? 0.86 : 0.94;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 2.2);
}

function update(dt) {
  state.time += dt;
  if (state.bannerTime > 0) state.bannerTime -= dt;

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.lastBeep && n >= 0) { state.lastBeep = n; beep(n === 0); }
    if (state.countdown <= 0) {
      state.phase = 'race';
      prevPlayerLap = 1;
      showBanner('GO!', '3 laps — good luck!', 1.3);
    }
  } else if (state.phase === 'race' || state.phase === 'results') {
    stepRace(dt);
  } else if (state.phase === 'title' && DEMO !== 'title') {
    // Attract mode: rivals cruise the island behind the title.
    for (const kart of state.karts) {
      const input = aiInput(kart, state.karts, state.boxes, 99);
      stepKart(kart, { throttle: Math.min(input.throttle, 0.8), steer: input.steer, drift: false }, dt);
    }
    state.order = sortPlaces(state.karts);
  }

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-2.2 * dt); p.vy *= Math.exp(-2.2 * dt);
  }
  state.particles = state.particles.filter(p => p.life > 0);

  updateCamera(dt);
  if (state.phase === 'race') {
    updateEngine(Math.min(1, kartSpeed(state.player) / 420), state.player.boostTime > 0, dt);
  }
}

// ---- Demo staging for screenshots: real gameplay states, autopilot-driven ----
function placeKart(kart, sample, lane, progress, speed) {
  const p = sampleAt(sample, lane);
  kart.x = p.x; kart.y = p.y;
  kart.angle = Math.atan2(p.ty, p.tx);
  kart.vx = p.tx * speed; kart.vy = p.ty * speed;
  kart.sample = ((Math.round(sample) % SAMPLES) + SAMPLES) % SAMPLES;
  kart.progress = progress;
  kart.lap = Math.max(1, Math.floor(progress / SAMPLES) + 1);
}

function stageDemo(name) {
  resetRace();
  state.phase = 'race';
  state.raceTime = 74.3;
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.raceTime = 0;
    snapCamera();
    state.camera.x = TRACK[0].x + 60;
    state.camera.y = TRACK[0].y - 30;
    state.camera.zoom = 0.86;
  } else if (name === 'race') {
    // Mid-pack on lap 2, chili boost lit, item boxes ahead.
    const base = SAMPLES + 210;
    state.karts.forEach((kart, i) => {
      placeKart(kart, 210 - i * 9, [-42, 30, -14, 46, -48, 12, -30, 40][i], base - i * 9, 330 - i * 8);
    });
    state.player.item = 'top';
    state.player.itemCount = 1;
    state.player.boostTime = 1.1; state.player.boostPower = 1.38;
    state.player.shieldTime = 9; // bubble up while boosting through the pack
    state.player.lap = 2;
    prevPlayerLap = 2;
    showBanner('LAP 2', 'chili boost lit — hunt them down', 99);
    snapCamera();
  } else if (name === 'item') {
    // A spinning top mid-flight, a rival spinning out, boxes on the road.
    const base = SAMPLES * 2 + 262;
    state.karts.forEach((kart, i) => {
      placeKart(kart, 262 - i * 15, [-40, 34, -10, 48, -46, 16, -26, 42][i], base - i * 15, 320 - i * 7);
    });
    state.karts[2].spinTime = 99;
    state.karts[2].spinAngle = 2.4;
    state.player.item = 'triple'; state.player.itemCount = 3;
    state.player.lap = 3;
    prevPlayerLap = 3;
    const ahead = sampleAt(278, -6);
    state.projectiles.push({
      kind: 'top', owner: state.player, x: ahead.x, y: ahead.y,
      vx: ahead.tx * 560, vy: ahead.ty * 560, life: 4, spin: 1.2, target: state.karts[2],
    });
    showBanner('FINAL LAP!', 'spinning top away!', 99);
    snapCamera();
  } else if (name === 'finish') {
    const base = SAMPLES * 3 - 26;
    state.karts.forEach((kart, i) => {
      placeKart(kart, SAMPLES - 26 - i * 17, [-36, 36, -12, 48, -48, 14, -28, 42][i], base - i * 17, 350 - i * 9);
    });
    state.player.lap = 3;
    prevPlayerLap = 3;
    state.player.boostTime = 1.2; state.player.boostPower = 1.38;
    showBanner('FINISH IN SIGHT!', 'cross it first!', 99);
    snapCamera();
    state.camera.x += 130;
  }
  state.order = sortPlaces(state.karts);
}

// ---- Input wiring ----
window.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key === ' ' ? 'space' : key);
  initAudio();
  if (key === 'm') toggleMute();
  if (key === 'r' && state.phase !== 'title') startCountdown();
  if ((key === ' ' || key === 'enter') && state.phase === 'title') startCountdown();
  if (key === ' ' && state.phase === 'race') itemQueued = true;
});
window.addEventListener('keyup', e => {
  const key = e.key.toLowerCase();
  keys.delete(key === ' ' ? 'space' : key);
});
canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (1280 / r.width);
  mouse.y = (e.clientY - r.top) * (720 / r.height);
  mouse.active = true;
});
canvas.addEventListener('pointerdown', () => {
  initAudio();
  mouse.down = true;
  if (state.phase === 'title' || state.phase === 'results') startCountdown();
  else if (state.phase === 'race') itemQueued = true;
});
window.addEventListener('pointerup', () => { mouse.down = false; });

// ---- Boot + fixed-step loop ----
resetRace();
if (DEMO && DEMO !== 'title') stageDemo(DEMO);
else if (DEMO === 'title') { state.phase = 'title'; }

let last = performance.now();
let accumulator = 0;
function frame(now) {
  accumulator += Math.min(0.1, (now - last) / 1000);
  last = now;
  const step = 1 / 120;
  while (accumulator >= step) {
    update(step);
    accumulator -= step;
  }
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console.
window.sambalCircuit = state;
