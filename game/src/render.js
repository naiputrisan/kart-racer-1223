// render.js — all drawing: the island, asphalt with red-white kerbs, karts
// with drivers and boost flames, item boxes, the HUD (lap counter, position,
// item slot, speedometer, minimap) and the title / countdown / results cards.
// Pure canvas 2D, no images: every pixel is painted from code.

import { TRACK, SAMPLES, ROAD_HALF, SHORTCUT, WORLD_BOUNDS } from './track.js';
import { ITEM_INFO } from './items.js';
import { kartSpeed } from './karts.js';

const W = 1280, H = 720;

function roadPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(TRACK[0].x, TRACK[0].y);
  for (let i = 1; i < SAMPLES; i++) ctx.lineTo(TRACK[i].x, TRACK[i].y);
  ctx.closePath();
}

function drawWater(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b7fa8');
  g.addColorStop(1, '#0d5a80');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 337 + time * 14) % (W + 160)) - 80;
    const y = (i * 173) % H + Math.sin(time * 1.4 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 22, y - 7, x + 46, y);
    ctx.stroke();
  }
  void cam;
}

function islandPath(ctx, grow) {
  const b = WORLD_BOUNDS;
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const rx = (b.maxX - b.minX) / 2 + grow, ry = (b.maxY - b.minY) / 2 + grow;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const wobble = 1 + 0.05 * Math.sin(a * 3 + 1.2) + 0.035 * Math.sin(a * 7);
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawIsland(ctx) {
  islandPath(ctx, 130);
  ctx.fillStyle = '#f2dc9b'; // sand ring
  ctx.fill();
  islandPath(ctx, 34);
  const g = ctx.createRadialGradient(300, 80, 200, 300, 80, 1900);
  g.addColorStop(0, '#8fce62');
  g.addColorStop(1, '#5da244');
  ctx.fillStyle = g;
  ctx.fill();
  // Mown stripes on the infield grass.
  ctx.save();
  islandPath(ctx, 34);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = WORLD_BOUNDS.minX - 200; x < WORLD_BOUNDS.maxX + 200; x += 190) {
    ctx.fillRect(x, WORLD_BOUNDS.minY - 200, 95, WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY + 400);
  }
  ctx.restore();
}

function drawVolcano(ctx) {
  const x = -60, y = -120;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.78, 0.78);
  ctx.translate(-x, -y);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath(); ctx.ellipse(x + 26, y + 96, 250, 62, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(x, y - 190, x, y + 110);
  g.addColorStop(0, '#8a6a55');
  g.addColorStop(1, '#5f4636');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 255, y + 112);
  ctx.quadraticCurveTo(x - 120, y - 90, x - 52, y - 168);
  ctx.lineTo(x + 58, y - 168);
  ctx.quadraticCurveTo(x + 130, y - 80, x + 262, y + 112);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7b33';
  ctx.beginPath(); ctx.ellipse(x + 3, y - 166, 56, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.ellipse(x + 3, y - 167, 32, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,40,0.85)';
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 8, y - 158); ctx.quadraticCurveTo(x - 34, y - 60, x - 16, y + 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 30, y - 156); ctx.quadraticCurveTo(x + 66, y - 40, x + 48, y + 70); ctx.stroke();
  ctx.restore();
}

function drawShortcut(ctx) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#b98a52';
  ctx.lineWidth = SHORTCUT.half * 2;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.x1, SHORTCUT.y1); ctx.lineTo(SHORTCUT.x2, SHORTCUT.y2); ctx.stroke();
  ctx.strokeStyle = '#cfa066';
  ctx.lineWidth = SHORTCUT.half * 2 - 22;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.x1, SHORTCUT.y1); ctx.lineTo(SHORTCUT.x2, SHORTCUT.y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 22]);
  ctx.beginPath(); ctx.moveTo(SHORTCUT.x1 - 18, SHORTCUT.y1); ctx.lineTo(SHORTCUT.x2 - 18, SHORTCUT.y2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHORTCUT.x1 + 18, SHORTCUT.y1); ctx.lineTo(SHORTCUT.x2 + 18, SHORTCUT.y2); ctx.stroke();
  ctx.setLineDash([]);
  // Wooden sign so racers learn the cut exists.
  ctx.save();
  ctx.translate(SHORTCUT.x1 + 66, SHORTCUT.y1 + 40);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#a06a35'; ctx.fillRect(-58, -34, 116, 36);
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DIRT CUT →', 0, -11);
  ctx.restore();
}

function drawRoad(ctx) {
  ctx.lineJoin = 'round';
  // Kerbs: two dashed strokes offset against each other read as red/white blocks.
  roadPath(ctx);
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = ROAD_HALF * 2 + 20;
  ctx.stroke();
  roadPath(ctx);
  ctx.strokeStyle = '#d93a2b';
  ctx.lineWidth = ROAD_HALF * 2 + 20;
  ctx.setLineDash([46, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  roadPath(ctx);
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  roadPath(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = ROAD_HALF * 1.25;
  ctx.stroke();
  // Centre dashes.
  roadPath(ctx);
  ctx.strokeStyle = 'rgba(255,235,160,0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([30, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx);
  drawChevronBoards(ctx);
}

function drawStartLine(ctx) {
  const s = TRACK[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cols = 8, cell = (ROAD_HALF * 2) / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16181c' : '#ffffff';
      ctx.fillRect(-cell / 2 + r * cell - cell / 2, -ROAD_HALF + c * cell, cell, cell);
    }
  }
  ctx.restore();
  // Gantry with the circuit banner over the line.
  const ax = s.x + s.nx * (ROAD_HALF + 26), ay = s.y + s.ny * (ROAD_HALF + 26);
  const bx = s.x - s.nx * (ROAD_HALF + 26), by = s.y - s.ny * (ROAD_HALF + 26);
  ctx.strokeStyle = '#37424e';
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.save();
  // Banner hangs beside the gantry, screen-readable, never hiding the grid.
  ctx.translate(s.x - s.nx * (ROAD_HALF + 58), s.y - s.ny * (ROAD_HALF + 58));
  ctx.fillStyle = '#e63b2e';
  roundRect(ctx, -118, -27, 236, 54, 12); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
  roundRect(ctx, -118, -27, 236, 54, 12); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🌶 SAMBAL GP', 0, 2);
  ctx.restore();
}

function drawChevronBoards(ctx) {
  for (let i = 0; i < SAMPLES; i += 12) {
    const s = TRACK[i];
    if (Math.abs(s.curve) < 0.62) continue;
    const side = s.curve > 0 ? -1 : 1;
    const x = s.x + s.nx * side * (ROAD_HALF + 34);
    const y = s.y + s.ny * side * (ROAD_HALF + 34);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -24, -15, 48, 30, 5); ctx.fill();
    ctx.strokeStyle = '#d93a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const off of [-11, 3]) {
      ctx.beginPath();
      ctx.moveTo(off - 6 * side, -9);
      ctx.lineTo(off + 6 * side, 0);
      ctx.lineTo(off - 6 * side, 9);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGrandstand(ctx, time) {
  const s = TRACK[26];
  const x = s.x + s.nx * (ROAD_HALF + 118), y = s.y + s.ny * (ROAD_HALF + 118);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  roundRect(ctx, -150, -38, 300, 86, 12); ctx.fill();
  ctx.fillStyle = '#2e6da8';
  roundRect(ctx, -156, -52, 312, 88, 12); ctx.fill();
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 26; i++) {
      const bob = Math.sin(time * 5 + i * 1.7 + row) * 2.4;
      ctx.fillStyle = `hsl(${(i * 47 + row * 90) % 360} 75% 62%)`;
      ctx.beginPath();
      ctx.arc(-140 + i * 11.2, -34 + row * 19 + bob, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e63b2e';
  roundRect(ctx, -156, -72, 312, 26, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SAMBAL CIRCUIT', 0, -58);
  ctx.restore();
}

function drawSceneryItem(ctx, item, time) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.scale, item.scale);
  if (item.kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(10, 12, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(item.lean * 30, -16, item.lean * 46, -34); ctx.stroke();
    const topX = item.lean * 46, topY = -34;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.sin(time * 1.3 + item.x) * 0.05;
      ctx.strokeStyle = i % 2 ? '#2f9e44' : '#37b24d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 26, topY + Math.sin(a) * 20 - 8,
        topX + Math.cos(a) * 42, topY + Math.sin(a) * 30 + 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(topX - 5, topY + 5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(topX + 6, topY + 6, 5, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#9aa3ab';
    ctx.beginPath();
    ctx.moveTo(-20, 10); ctx.lineTo(-10, -14); ctx.lineTo(10, -18); ctx.lineTo(22, 6); ctx.lineTo(12, 13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(10, -18); ctx.lineTo(6, -4); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'bush') {
    for (const [dx, dy, r] of [[-13, 4, 15], [12, 5, 16], [0, -8, 18]]) {
      ctx.fillStyle = '#2f8f3e';
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(dx - 5, dy - 6, r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = `hsl(${item.hue} 80% 58%)`;
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(34, 8); ctx.lineTo(-34, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(12, 8); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 26); ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawKart(ctx, k, time, isPlayer) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow stays put while the body spins out above it.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 7, 30, 19, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle + (k.spinTime > 0 ? k.spinAngle : 0));

  // Boost flames read instantly: twin cones of fire from the exhausts.
  if (k.boostTime > 0 && k.spinTime <= 0) {
    const flick = 26 + Math.sin(time * 46 + k.x) * 9;
    for (const side of [-9, 9]) {
      const g = ctx.createLinearGradient(-24, side, -24 - flick - 22, side);
      g.addColorStop(0, 'rgba(255,240,170,0.95)');
      g.addColorStop(0.45, 'rgba(255,140,40,0.9)');
      g.addColorStop(1, 'rgba(230,50,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-23, side - 6);
      ctx.lineTo(-24 - flick - 24, side);
      ctx.lineTo(-23, side + 6);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels, front pair turned with the steering.
  ctx.fillStyle = '#191c20';
  for (const [wx, wy, front] of [[17, -19, 1], [17, 19, 1], [-17, -20, 0], [-17, 20, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(k.steer * 0.42);
    roundRect(ctx, -9, -6, 18, 12, 4); ctx.fill();
    ctx.fillStyle = '#c9d1d9';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#191c20';
    ctx.restore();
  }

  // Body: nose cone, side pods, seat and rear wing in the racer's colours.
  ctx.fillStyle = k.racer.body;
  roundRect(ctx, -26, -17, 52, 34, 13); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -13); ctx.quadraticCurveTo(38, 0, 14, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = k.racer.trim;
  roundRect(ctx, -8, -19, 24, 7, 3); ctx.fill();
  roundRect(ctx, -8, 12, 24, 7, 3); ctx.fill();
  ctx.fillStyle = '#23272e';
  roundRect(ctx, -16, -11, 22, 22, 7); ctx.fill();      // seat
  ctx.fillStyle = k.racer.body;
  roundRect(ctx, -31, -22, 9, 44, 4); ctx.fill();       // rear wing
  ctx.fillStyle = k.racer.trim;
  ctx.fillRect(-31, -22, 9, 7); ctx.fillRect(-31, 15, 9, 7);

  // Driver: suit shoulders, helmet with visor, little steering wheel.
  ctx.fillStyle = k.racer.trim;
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.racer.helmet;
  ctx.beginPath(); ctx.arc(-2, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2733';
  ctx.beginPath(); ctx.ellipse(4, 0, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#191c20'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(11, 0, 6.5, 0, Math.PI * 2); ctx.stroke();

  if (k.shieldTime > 0) {
    ctx.strokeStyle = 'rgba(90,220,240,0.9)';
    ctx.fillStyle = 'rgba(120,225,250,0.18)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 6) * 2.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // Name plate + place, so the field reads at a glance.
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const label = `${k.place} ${k.racer.name}`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = isPlayer ? 'rgba(230,59,46,0.92)' : 'rgba(16,28,38,0.72)';
  roundRect(ctx, k.x - w / 2, k.y - 56, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, k.x, k.y - 41);
  if (isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(k.x - 9, k.y - 66 + bob);
    ctx.lineTo(k.x + 9, k.y - 66 + bob);
    ctx.lineTo(k.x, k.y - 54 + bob);
    ctx.closePath(); ctx.fill();
  }
}

function drawItemBox(ctx, box, time) {
  if (box.taken > 0) return;
  const bob = Math.sin(time * 3.2 + box.phase) * 4;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 20 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
  glow.addColorStop(0, 'rgba(255,220,90,0.55)');
  glow.addColorStop(1, 'rgba(255,220,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.phase) * 0.22);
  const g = ctx.createLinearGradient(-18, -18, 18, 18);
  g.addColorStop(0, '#ffe45e');
  g.addColorStop(0.55, '#ffb703');
  g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g;
  roundRect(ctx, -19, -19, 38, 38, 9); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  roundRect(ctx, -19, -19, 38, 38, 9); ctx.stroke();
  ctx.fillStyle = '#7a2d00';
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

function drawProjectile(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 8, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(p.spin);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#2e9be6', '#ffd23f', '#e63b2e'][i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 17, (i / 3) * Math.PI * 2, ((i + 1) / 3) * Math.PI * 2);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHazard(ctx, h) {
  ctx.save();
  ctx.translate(h.x, h.y + Math.sin(h.wobble) * 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 9, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6d4420';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.arc(-4, -5, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d2410';
  for (const [dx, dy] of [[-4, -3], [4, -3], [0, 4]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(4, -22, 10, -24); ctx.stroke();
  ctx.restore();
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,26,38,0.78)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawHud(ctx, state) {
  const { player, order, lapsTotal, raceTime, phase } = state;
  ctx.textBaseline = 'alphabetic';

  // Lap counter, top-left — big enough to read in a thumbnail.
  hudPanel(ctx, 22, 20, 218, 92);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 42, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  ctx.fillText(`${Math.min(player.lap, lapsTotal)}/${lapsTotal}`, 40, 102);
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bfe6f2';
  const t = Math.max(0, raceTime);
  ctx.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`, 152, 100);

  // Position, top-right, with the live standings under it.
  hudPanel(ctx, W - 240, 20, 218, 92);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.fillText('POS', W - 220, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  const suffix = ['st', 'nd', 'rd'][player.place - 1] || 'th';
  ctx.fillText(`${player.place}${suffix}`, W - 220, 102);
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bfe6f2';
  ctx.fillText(`of ${order.length}`, W - 108, 100);

  hudPanel(ctx, W - 240, 124, 218, order.length * 27 + 16);
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  order.forEach((k, i) => {
    const y = 152 + i * 27;
    ctx.fillStyle = k.racer.body;
    roundRect(ctx, W - 222, y - 14, 16, 16, 4); ctx.fill();
    ctx.fillStyle = k === player ? '#ffd23f' : '#eaf6fb';
    ctx.fillText(`${i + 1}. ${k.racer.name}${k.finished ? ' 🏁' : ''}`, W - 198, y);
  });

  // Item slot, bottom-left.
  hudPanel(ctx, 22, H - 118, 218, 96);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.fillText('ITEM  [SPACE]', 42, H - 88);
  if (player.item) {
    const info = ITEM_INFO[player.item];
    ctx.font = '27px "Trebuchet MS", sans-serif';
    ctx.fillText(info.icon, 38, H - 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.fillText(info.label + (player.itemCount > 1 ? ` ×${player.itemCount}` : ''), 118, H - 46);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '800 19px "Trebuchet MS", sans-serif';
    ctx.fillText('grab a ? box!', 42, H - 46);
  }

  // Speedometer + drift charge, bottom-right.
  hudPanel(ctx, W - 240, H - 118, 218, 96);
  const kmh = Math.round(kartSpeed(player) * 0.42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), W - 104, H - 52);
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bfe6f2';
  ctx.fillText('km/h', W - 42, H - 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, W - 220, H - 40, 178, 12, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 0.55);
  ctx.fillStyle = charge >= 1 ? '#ffd23f' : '#37c8d9';
  if (charge > 0) { roundRect(ctx, W - 220, H - 40, 178 * charge, 12, 6); ctx.fill(); }
  ctx.fillStyle = '#bfe6f2';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText(player.drifting ? 'DRIFTING…' : 'DRIFT [SHIFT]', W - 220, H - 100);

  drawMinimap(ctx, state);

  if (player.wrongWay > 0.5 && phase === 'race') {
    ctx.fillStyle = 'rgba(217,58,43,0.92)';
    roundRect(ctx, W / 2 - 170, 128, 340, 58, 14); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ WRONG WAY!', W / 2, 168);
  }
}

function drawMinimap(ctx, state) {
  const x0 = W - 240, y0 = H - 318, w = 218, h = 186;
  hudPanel(ctx, x0, y0, w, h);
  const b = WORLD_BOUNDS;
  const sx = v => x0 + 14 + ((v - b.minX) / (b.maxX - b.minX)) * (w - 28);
  const sy = v => y0 + 12 + ((v - b.minY) / (b.maxY - b.minY)) * (h - 24);
  ctx.beginPath();
  ctx.moveTo(sx(TRACK[0].x), sy(TRACK[0].y));
  for (let i = 4; i < SAMPLES; i += 4) ctx.lineTo(sx(TRACK[i].x), sy(TRACK[i].y));
  ctx.closePath();
  ctx.strokeStyle = '#eaf6fb';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#cfa066';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT.x1), sy(SHORTCUT.y1));
  ctx.lineTo(sx(SHORTCUT.x2), sy(SHORTCUT.y2));
  ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.racer.body;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = k === state.player ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(sx(k.x), sy(k.y), k === state.player ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawBanner(ctx, text, sub, time) {
  const scale = 1 + Math.sin(time * 6) * 0.02;
  ctx.save();
  ctx.translate(W / 2, 168);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,26,38,0.82)';
  roundRect(ctx, -300, -52, 600, sub ? 118 : 92, 20); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
  roundRect(ctx, -300, -52, 600, sub ? 118 : 92, 20); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 14);
  if (sub) {
    ctx.fillStyle = '#bfe6f2';
    ctx.font = '700 22px "Trebuchet MS", sans-serif';
    ctx.fillText(sub, 0, 50);
  }
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,26,38,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 30px "Trebuchet MS", sans-serif';
  ctx.fillText('🌶  ISLAND GRAND PRIX  🌶', W / 2, 128);
  ctx.font = '900 96px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = '#7a1408'; ctx.lineJoin = 'round';
  ctx.strokeText('SAMBAL CIRCUIT', W / 2, 228);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SAMBAL CIRCUIT', W / 2, 228);
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#eaf6fb';
  ctx.fillText('8 karts · 3 laps · item boxes · one very rude dirt shortcut', W / 2, 282);

  hudPanel(ctx, W / 2 - 330, 330, 660, 196);
  ctx.textAlign = 'left';
  ctx.font = '700 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = [
    '🏎  WASD / arrows — drive        SHIFT — drift for mini-turbo',
    '🎁  SPACE / click — use item     Mouse — steer',
    '🌶  Chili boosts, spinning tops, coconut bombs, bubble shields',
    '🏁  Cross the finish first after 3 laps. Last place rolls the best items!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 296, 382 + i * 40));

  const pulse = 1 + Math.sin(state.time * 4.5) * 0.035;
  ctx.save();
  ctx.translate(W / 2, 604);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63b2e';
  roundRect(ctx, -220, -38, 440, 76, 38); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
  roundRect(ctx, -220, -38, 440, 76, 38); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 36px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  START RACE', 0, 13);
  ctx.restore();
}

function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(6,26,38,0.55)';
  ctx.fillRect(0, 0, W, H);
  hudPanel(ctx, W / 2 - 300, 74, 600, 560);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 54px "Trebuchet MS", sans-serif';
  const p = state.player.place;
  ctx.fillText(p === 1 ? '🏆 YOU WIN!' : `🏁 FINISHED ${p}${['st', 'nd', 'rd'][p - 1] || 'th'}`, W / 2, 152);
  ctx.fillStyle = '#bfe6f2';
  ctx.font = '700 23px "Trebuchet MS", sans-serif';
  ctx.fillText('Sambal Circuit — final standings', W / 2, 190);
  ctx.textAlign = 'left';
  state.order.forEach((k, i) => {
    const y = 244 + i * 44;
    if (k === state.player) {
      ctx.fillStyle = 'rgba(255,210,63,0.22)';
      roundRect(ctx, W / 2 - 262, y - 30, 524, 40, 10); ctx.fill();
    }
    ctx.fillStyle = k.racer.body;
    roundRect(ctx, W / 2 - 244, y - 24, 26, 26, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.fillText(`${i + 1}.  ${k.racer.name}`, W / 2 - 204, y);
    ctx.textAlign = 'right';
    ctx.font = '700 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#bfe6f2';
    const label = k.finished
      ? `${Math.floor(k.finishTime / 60)}:${String(Math.floor(k.finishTime % 60)).padStart(2, '0')}.${Math.floor((k.finishTime % 1) * 10)}`
      : `lap ${Math.min(k.lap, state.lapsTotal)}`;
    ctx.fillText(label, W / 2 + 244, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.fillText('Press R or click to race again', W / 2, 606);
}

export function drawScene(ctx, state) {
  const { camera, time } = state;
  drawWater(ctx, camera, time);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawIsland(ctx);
  drawVolcano(ctx);
  drawShortcut(ctx);
  drawRoad(ctx);
  drawGrandstand(ctx, time);
  for (const item of state.scenery) drawSceneryItem(ctx, item, time);
  for (const box of state.boxes) drawItemBox(ctx, box, time);
  for (const h of state.hazards) drawHazard(ctx, h);

  // Smoke and confetti particles under the karts.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, time, k === state.player);
  for (const p of state.projectiles) drawProjectile(ctx, p);
  ctx.restore();

  // Boost speed-lines at the screen edges.
  if (state.player.boostTime > 0 && state.phase === 'race') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + time * 2;
      const r1 = 470 + (i % 3) * 40, r2 = r1 + 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2 * 0.62);
      ctx.stroke();
    }
  }

  if (state.phase === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.phase === 'countdown') {
      const n = Math.ceil(state.countdown);
      drawBanner(ctx, state.countdown > 0.15 ? String(Math.max(1, n)) : 'GO!', 'get ready…', time);
    } else if (state.banner && state.bannerTime > 0) {
      drawBanner(ctx, state.banner, state.bannerSub, time);
    }
    if (state.phase === 'results') drawResults(ctx, state);
  }
}
