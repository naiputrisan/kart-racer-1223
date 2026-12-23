// track.js — the Sambal Circuit island loop: a closed Catmull-Rom spline sampled
// into evenly spaced points, plus the dirt shortcut, item-box rows and scenery
// anchors. Everything the physics, AI and renderer need to ask about the road.

export const ROAD_HALF = 86;          // half the asphalt width, world units
export const SAMPLES = 720;           // spline samples around the whole lap

// Control points of the loop (world units, y down). A long start straight on the
// south shore, a hairpin around the volcano cone in the north-west, a fast
// eastern sweeper and an S-bend home. The dirt shortcut cuts the eastern loop.
const CONTROL = [
  [0, 620], [520, 640], [980, 560], [1240, 330], [1180, 40], [900, -90],
  [640, 60], [430, -160], [120, -330], [-260, -300], [-470, -60],
  [-380, 230], [-620, 470], [-430, 660], [-180, 640],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  while (pts.length > SAMPLES) pts.pop();
  while (pts.length < SAMPLES) pts.push(pts[pts.length - 1].slice());
  return pts.map(([x, y], i) => {
    const prev = pts[(i - 1 + SAMPLES) % SAMPLES];
    const next = pts[(i + 1) % SAMPLES];
    let tx = next[0] - prev[0], ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, curve: 0 };
  });
}

export const TRACK = buildSamples();

// Curvature per sample (signed angle change), smoothed — the AI brakes for it
// and the renderer paints chevron boards where it is sharp.
for (let i = 0; i < SAMPLES; i++) {
  const a = TRACK[(i - 6 + SAMPLES) % SAMPLES], b = TRACK[(i + 6) % SAMPLES];
  let d = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  TRACK[i].curve = d;
}

export const START_INDEX = 0; // sample 0 sits on the start/finish straight

// The dirt shortcut: a packed-earth chord across the eastern loop. Driving it
// is slower per metre than asphalt but much shorter — worth it with a boost.
export const SHORTCUT = { x1: 1010, y1: 470, x2: 905, y2: -40, half: 46 };

export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export function onShortcut(x, y) {
  return distToSegment(x, y, SHORTCUT.x1, SHORTCUT.y1, SHORTCUT.x2, SHORTCUT.y2) < SHORTCUT.half;
}

// Nearest spline sample to (x, y), searching a window around a hint index so a
// kart can never teleport its progress across the island.
export function nearestSample(x, y, hint, window = 46) {
  let best = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % SAMPLES + SAMPLES) % SAMPLES;
    const s = TRACK[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function sampleAt(index, lane = 0) {
  const i = ((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES;
  const s = TRACK[i];
  return { x: s.x + s.nx * lane, y: s.y + s.ny * lane, tx: s.tx, ty: s.ty, curve: s.curve, index: i };
}

// Signed lateral offset of a point from the centreline at a sample.
export function lateralOffset(x, y, index) {
  const s = TRACK[((index % SAMPLES) + SAMPLES) % SAMPLES];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

// Item-box rows: sample index + lanes across the road.
export const ITEM_ROWS = [
  { at: 96, lanes: [-48, 0, 48] },
  { at: 238, lanes: [-48, 0, 48] },
  { at: 372, lanes: [-48, 0, 48] },
  { at: 505, lanes: [-48, 0, 48] },
  { at: 598, lanes: [-48, 0, 48] },
];

// Deterministic scenery: palms, rocks and beach umbrellas scattered off-road
// with a seeded generator so every run of the game looks the same.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildScenery() {
  const rnd = seededRandom(20261223);
  const items = [];
  for (let i = 0; i < 340; i++) {
    const x = -1050 + rnd() * 2700, y = -760 + rnd() * 1750;
    let nearRoad = false;
    for (let j = 0; j < SAMPLES; j += 6) {
      const s = TRACK[j];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < (ROAD_HALF + 42) ** 2) { nearRoad = true; break; }
    }
    if (nearRoad || onShortcut(x, y)) continue;
    const kind = rnd();
    items.push({
      x, y,
      kind: kind < 0.62 ? 'palm' : kind < 0.82 ? 'rock' : kind < 0.93 ? 'bush' : 'umbrella',
      scale: 0.75 + rnd() * 0.7,
      hue: Math.floor(rnd() * 360),
      lean: (rnd() - 0.5) * 0.35,
    });
  }
  return items;
}

export const WORLD_BOUNDS = { minX: -1150, maxX: 1750, minY: -860, maxY: 1080 };
