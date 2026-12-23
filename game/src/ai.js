// ai.js — rival drivers. Each aims at a point down the racing line, brakes for
// curvature it can see coming, drifts the hairpin, grabs item boxes when they
// are close, fires items with intent, and rubber-bands gently so the pack
// stays a race instead of a parade.

import { TRACK, SAMPLES, ROAD_HALF, sampleAt } from './track.js';
import { kartSpeed, forwardSpeed } from './karts.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// How sharp is the road in the next stretch? Returns worst |curve| ahead.
function curveAhead(k, samples) {
  let worst = 0;
  for (let i = 4; i < samples; i += 4) {
    const c = Math.abs(TRACK[(k.sample + i) % SAMPLES].curve);
    if (c > worst) worst = c;
  }
  return worst;
}

export function aiInput(k, karts, boxes, raceTime) {
  const speed = kartSpeed(k);
  // Look further ahead the faster we go; lane choice drifts slowly and leans
  // toward the inside of the coming bend (a simple racing line).
  const look = 16 + speed * 0.085;
  const bend = TRACK[(k.sample + 42) % SAMPLES].curve;
  k.aiWobble += 0.004;
  let lane = Math.sin(k.aiWobble) * 26 - Math.sign(bend) * Math.min(40, Math.abs(bend) * 90);

  // Detour for a nearby item box when empty-handed.
  if (!k.item) {
    for (const box of boxes) {
      if (box.taken > 0) continue;
      const d2 = (box.x - k.x) ** 2 + (box.y - k.y) ** 2;
      if (d2 < 260 * 260) {
        const s = sampleAt(k.sample + look, 0);
        lane = Math.max(-ROAD_HALF + 24, Math.min(ROAD_HALF - 24,
          (box.x - s.x) * TRACK[k.sample].nx + (box.y - s.y) * TRACK[k.sample].ny));
        break;
      }
    }
  }

  const target = sampleAt(k.sample + look, lane);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angleDiff(want, k.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed from curvature, skill, and a gentle rubber band toward the
  // player's progress so comebacks and pressure both happen.
  const player = karts[0];
  const gap = (player.progress - k.progress) / SAMPLES; // laps behind player
  const band = Math.max(-0.045, Math.min(0.075, gap * 0.22));
  const sharp = curveAhead(k, 64);
  let targetSpeed = 392 * k.racer.skill * (1 + band);
  targetSpeed *= sharp > 0.85 ? 0.52 : sharp > 0.55 ? 0.68 : sharp > 0.32 ? 0.84 : 1;
  if (k.offroad) targetSpeed = Math.min(targetSpeed, 200);

  const fwd = forwardSpeed(k);
  const throttle = fwd < targetSpeed ? 1 : fwd > targetSpeed + 46 ? -0.7 : 0.25;
  const drift = Math.abs(diff) > 0.55 && fwd > 205 && sharp > 0.38;

  // Item brain: boost on straights, top when someone is ahead, coconut when
  // someone is close behind, shield when a top is coming for us.
  let useItemNow = false;
  if (k.item && k.spinTime <= 0 && raceTime > 2) {
    if ((k.item === 'chili' || k.item === 'triple') && sharp < 0.3 && Math.abs(diff) < 0.3) useItemNow = true;
    if (k.item === 'shield' && k.shieldTime <= 0) useItemNow = Math.random() < 0.01;
    if (k.item === 'top') {
      const ahead = karts.some(o => o !== k && o.progress - k.progress > 6 && o.progress - k.progress < 150);
      useItemNow = ahead && Math.random() < 0.02;
    }
    if (k.item === 'coconut') {
      const behind = karts.some(o => o !== k && k.progress - o.progress > 0 && k.progress - o.progress < 42);
      useItemNow = behind && Math.random() < 0.03;
    }
  }

  return { throttle, steer, drift, useItemNow };
}
