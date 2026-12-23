// karts.js — kart bodies and the drift physics every racer shares: velocity is
// split into forward and lateral parts, grip bleeds the lateral part away, and
// holding drift loosens that grip so the kart slides with intent and charges a
// mini-turbo. Boost, spin-outs and off-road drag all live here too.

import { TRACK, SAMPLES, ROAD_HALF, nearestSample, lateralOffset, onShortcut } from './track.js';

export const RACERS = [
  { name: 'YOU',   body: '#e63b2e', trim: '#ffd23f', helmet: '#ffffff', skill: 1.0 },
  { name: 'RINA',  body: '#2e9be6', trim: '#ffffff', helmet: '#ffe45e', skill: 0.985 },
  { name: 'BIMO',  body: '#37b24d', trim: '#eaffea', helmet: '#2b2b2b', skill: 0.975 },
  { name: 'SARI',  body: '#f28c28', trim: '#5b2d8e', helmet: '#ffffff', skill: 0.99 },
  { name: 'DEDI',  body: '#8e44ad', trim: '#ffd23f', helmet: '#ffd23f', skill: 0.965 },
  { name: 'LALA',  body: '#ff5d8f', trim: '#ffffff', helmet: '#2e9be6', skill: 0.98 },
  { name: 'AGUS',  body: '#16a3a3', trim: '#083b3b', helmet: '#ff8c42', skill: 0.955 },
  { name: 'PUTRI', body: '#f4f4f4', trim: '#e63b2e', helmet: '#e63b2e', skill: 0.995 },
];

export function makeKart(racer, gridSlot) {
  // Two columns behind the start line, pole position on the inside.
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const back = 40 + row * 60;
  const start = TRACK[0];
  const lane = col === 0 ? -38 : 38;
  const x = start.x - start.tx * back + start.nx * lane;
  const y = start.y - start.ty * back + start.ny * lane;
  return {
    racer, x, y,
    angle: Math.atan2(start.ty, start.tx),
    vx: 0, vy: 0,
    steer: 0, throttle: 0, drifting: false, driftDir: 0, driftCharge: 0,
    boostTime: 0, boostPower: 0, spinTime: 0, spinAngle: 0,
    shieldTime: 0, item: null, itemCount: 0,
    sample: nearestSample(x, y, 0, SAMPLES / 2 | 0),
    progress: -back / 6, lap: 1, finished: false, finishTime: 0, place: gridSlot + 1,
    offroad: false, onDirt: false, wrongWay: 0, wheelSpin: 0, smoke: 0,
    aiLane: lane, aiWobble: Math.random() * Math.PI * 2,
  };
}

const TOP_SPEED = 392;        // world units per second on asphalt
const ACCEL = 330;
const BRAKE = 520;
const REVERSE_TOP = -120;

export function kartSpeed(k) { return Math.hypot(k.vx, k.vy); }

export function forwardSpeed(k) {
  return k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
}

// input: { throttle -1..1, steer -1..1, drift bool }
export function stepKart(k, input, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = -k.vx * fy + k.vy * fx;

  k.steer += (input.steer - k.steer) * Math.min(1, dt * 10);
  k.throttle = input.throttle;

  if (k.spinTime > 0) {
    // A hit spins the kart exactly once: one full turn, no steering, then grip.
    k.spinTime -= dt;
    k.spinAngle += dt * Math.PI * 2 / 1.15;
    fwd *= Math.max(0, 1 - dt * 3.2);
    lat *= Math.max(0, 1 - dt * 3.2);
    k.drifting = false; k.driftCharge = 0;
  } else {
    const speedRatio = Math.min(1, Math.abs(fwd) / TOP_SPEED);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwd > 150;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!input.drift || fwd < 110) {
        if (k.driftCharge > 0.55) grantBoost(k, 0.85, 1.25);       // mini-turbo
        else if (k.driftCharge > 0.28) grantBoost(k, 0.45, 1.12);  // small hop boost
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge = Math.min(1.2, k.driftCharge + dt);
      }
    }
    const turnBase = k.drifting ? 2.55 : 2.05;
    const turn = turnBase * (0.35 + 0.65 * speedRatio) * Math.sign(fwd || 1);
    k.angle += k.steer * turn * dt * (k.drifting ? 1 + k.driftDir * k.steer * 0.18 : 1);

    const surfaceTop = k.offroad ? (k.onDirt ? 300 : 168) : TOP_SPEED;
    const boostTop = surfaceTop * (k.boostTime > 0 ? k.boostPower : 1);
    if (input.throttle > 0) {
      fwd += ACCEL * input.throttle * dt * (fwd < boostTop ? 1 : 0.12);
    } else if (input.throttle < 0) {
      fwd += (fwd > 8 ? -BRAKE : -ACCEL * 0.55) * -input.throttle * dt;
      if (fwd < REVERSE_TOP) fwd = REVERSE_TOP;
    }
    // Drag pulls speed toward the surface limit, gently on asphalt, hard in grass.
    const drag = k.offroad && !k.onDirt ? 1.9 : 0.32;
    if (fwd > boostTop) fwd -= (fwd - boostTop) * Math.min(1, dt * (drag + 1.4));
    fwd -= fwd * dt * (k.offroad ? 0.55 : 0.06);
  }

  if (k.boostTime > 0) k.boostTime -= dt;
  if (k.shieldTime > 0) k.shieldTime -= dt;

  // Grip: lateral velocity decays fast normally, slowly while drifting, which
  // is what makes the rear step out and the kart travel sideways.
  const grip = k.drifting ? 2.1 : 9.5;
  lat *= Math.exp(-grip * dt);

  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd - nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.wheelSpin += fwd * dt * 0.09;
  k.smoke = k.drifting || (k.offroad && Math.abs(fwd) > 120) ? Math.min(1, k.smoke + dt * 6) : Math.max(0, k.smoke - dt * 4);

  updateProgress(k, dt);
}

export function grantBoost(k, seconds, power) {
  k.boostTime = Math.max(k.boostTime, seconds);
  k.boostPower = Math.max(k.boostPower, power);
}

export function spinOut(k) {
  if (k.shieldTime > 0) { k.shieldTime = 0; return false; }
  if (k.spinTime > 0) return false;
  k.spinTime = 1.15;
  k.spinAngle = 0;
  k.item = null; k.itemCount = 0;
  return true;
}

// Progress is measured in spline samples travelled, unwrapped across laps, so
// places and lap counting stay honest even on the shortcut.
function updateProgress(k, dt) {
  const next = nearestSample(k.x, k.y, k.sample);
  let delta = next - k.sample;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  // Clamp wild jumps (a spin near a parallel straight) to plausible travel.
  delta = Math.max(-14, Math.min(14, delta));
  k.progress += delta;
  k.sample = next;
  k.lap = Math.max(1, Math.floor(k.progress / SAMPLES) + 1);

  const lateral = Math.abs(lateralOffset(k.x, k.y, next));
  k.onDirt = onShortcut(k.x, k.y);
  k.offroad = lateral > ROAD_HALF && !k.onDirt;

  const s = TRACK[next];
  const facing = Math.cos(k.angle) * s.tx + Math.sin(k.angle) * s.ty;
  k.wrongWay = facing < -0.35 && kartSpeed(k) > 60 ? k.wrongWay + dt : 0;
}

export function sortPlaces(karts) {
  const order = [...karts].sort((a, b) =>
    (b.finished - a.finished) ||
    (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  order.forEach((k, i) => { k.place = i + 1; });
  return order;
}
