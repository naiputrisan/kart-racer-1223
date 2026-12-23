// items.js — item boxes and the comeback arsenal: chili boosts, a homing
// spinning top, a dropped coconut bomb and a bubble shield. What you roll
// depends on your place, so last place gets the tools to fight back.

import { ITEM_ROWS, sampleAt } from './track.js';
import { grantBoost, spinOut } from './karts.js';

export const ITEM_INFO = {
  chili:   { label: 'CHILI BOOST', icon: '🌶', color: '#e63b2e' },
  triple:  { label: 'TRIPLE CHILI', icon: '🌶🌶🌶', color: '#c21807' },
  top:     { label: 'SPINNING TOP', icon: '🌀', color: '#2e9be6' },
  coconut: { label: 'COCONUT BOMB', icon: '🥥', color: '#7a4a21' },
  shield:  { label: 'BUBBLE SHIELD', icon: '🫧', color: '#37c8d9' },
};

export function makeItemBoxes() {
  const boxes = [];
  for (const row of ITEM_ROWS) {
    for (const lane of row.lanes) {
      const p = sampleAt(row.at, lane);
      boxes.push({ x: p.x, y: p.y, taken: 0, phase: Math.random() * Math.PI * 2 });
    }
  }
  return boxes;
}

// Weighted roll by race position: leaders get defence, tail-enders get speed.
export function rollItem(place, fieldSize) {
  const behind = (place - 1) / Math.max(1, fieldSize - 1); // 0 leader, 1 last
  const table = [
    ['chili', 26 + behind * 20],
    ['triple', 4 + behind * 26],
    ['top', 16 + behind * 14],
    ['coconut', 30 - behind * 16],
    ['shield', 24 - behind * 12],
  ];
  let total = 0;
  for (const [, w] of table) total += w;
  let r = Math.random() * total;
  for (const [name, w] of table) { r -= w; if (r <= 0) return name; }
  return 'chili';
}

export function updateItemBoxes(boxes, karts, dt, onPickup) {
  for (const box of boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of karts) {
      if (k.finished || k.item) continue;
      const d2 = (k.x - box.x) ** 2 + (k.y - box.y) ** 2;
      if (d2 < 34 * 34) {
        box.taken = 6;
        k.item = rollItem(k.place, karts.length);
        k.itemCount = k.item === 'triple' ? 3 : 1;
        if (onPickup) onPickup(k, box);
        break;
      }
    }
  }
}

// Fire the held item. Returns an event string for sound/HUD, or null.
export function useItem(k, world) {
  if (!k.item || k.spinTime > 0) return null;
  const item = k.item;
  if (item === 'chili' || item === 'triple') {
    grantBoost(k, 1.5, 1.38);
    k.itemCount -= 1;
    if (k.itemCount <= 0) k.item = null;
    return 'boost';
  }
  if (item === 'shield') {
    k.shieldTime = 9;
    k.item = null; k.itemCount = 0;
    return 'shield';
  }
  if (item === 'top') {
    const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
    world.projectiles.push({
      kind: 'top', owner: k, x: k.x + fx * 34, y: k.y + fy * 34,
      vx: fx * 560 + k.vx * 0.4, vy: fy * 560 + k.vy * 0.4,
      life: 5.5, spin: 0, target: null,
    });
    k.item = null; k.itemCount = 0;
    return 'launch';
  }
  if (item === 'coconut') {
    const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
    world.hazards.push({
      kind: 'coconut', owner: k, x: k.x - fx * 40, y: k.y - fy * 40,
      vx: -fx * 60, vy: -fy * 60, armTime: 0.7, life: 26, wobble: 0,
    });
    k.item = null; k.itemCount = 0;
    return 'drop';
  }
  return null;
}

// Tops hunt the kart ahead of their owner; coconuts sit and wait. Both spin a
// kart exactly once, and a bubble shield eats one hit.
export function updateProjectiles(world, karts, dt, onHit) {
  for (const p of world.projectiles) {
    p.life -= dt;
    p.spin += dt * 22;
    if (!p.target || p.target.finished) {
      let best = null, bestGap = Infinity;
      for (const k of karts) {
        if (k === p.owner || k.finished) continue;
        const gap = k.progress - p.owner.progress;
        if (gap > 4 && gap < bestGap) { bestGap = gap; best = k; }
      }
      p.target = best;
    }
    if (p.target) {
      const dx = p.target.x - p.x, dy = p.target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const turn = 3.9 * dt; // homing enough to threaten, dodgeable with a drift
      const speed = Math.hypot(p.vx, p.vy);
      const want = Math.atan2(dy, dx);
      let cur = Math.atan2(p.vy, p.vx);
      let diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cur += Math.max(-turn, Math.min(turn, diff));
      const ns = Math.min(640, speed + 260 * dt);
      p.vx = Math.cos(cur) * ns; p.vy = Math.sin(cur) * ns;
      if (d < 30) {
        p.life = 0;
        if (spinOut(p.target) && onHit) onHit(p.target, 'top');
        else if (onHit) onHit(p.target, 'blocked');
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.projectiles = world.projectiles.filter(p => p.life > 0);

  for (const h of world.hazards) {
    h.life -= dt;
    h.armTime -= dt;
    h.wobble += dt * 3;
    h.x += h.vx * dt; h.y += h.vy * dt;
    h.vx *= Math.exp(-3 * dt); h.vy *= Math.exp(-3 * dt);
    if (h.armTime <= 0) {
      for (const k of karts) {
        if (k.finished || (k === h.owner && h.life > 24.5)) continue;
        if ((k.x - h.x) ** 2 + (k.y - h.y) ** 2 < 30 * 30) {
          h.life = 0;
          if (spinOut(k) && onHit) onHit(k, 'coconut');
          else if (onHit) onHit(k, 'blocked');
          break;
        }
      }
    }
  }
  world.hazards = world.hazards.filter(h => h.life > 0);
}
