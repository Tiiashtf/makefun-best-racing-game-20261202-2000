// Crescent Ridge Circuit geometry: a closed Catmull-Rom spline through the
// control points, densely sampled, with progress / lap / checkpoint logic.
import { CONTROL_POINTS, TRACK_HALF } from './config.js';

export const SAMPLES = 1600;
export const SECTORS = 8;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense centreline samples plus per-sample heading and curvature.
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const per = SAMPLES / n;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Resample to even arc length so progress maps evenly to distance.
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const total = cum[cum.length - 1] + Math.hypot(raw[0][0] - raw[raw.length - 1][0], raw[0][1] - raw[raw.length - 1][1]);
  const samples = [];
  for (let s = 0; s < SAMPLES; s++) {
    const target = (s / SAMPLES) * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < target) lo = mid + 1; else hi = mid; }
    const i1 = Math.max(1, lo), i0 = i1 - 1;
    const segLen = cum[i1] - cum[i0] || 1;
    const f = (target - cum[i0]) / segLen;
    const a = raw[i0], b = raw[i1 % raw.length];
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, heading: 0, curve: 0 });
  }
  for (let s = 0; s < SAMPLES; s++) {
    const a = samples[(s - 2 + SAMPLES) % SAMPLES], b = samples[(s + 2) % SAMPLES];
    samples[s].heading = Math.atan2(b.y - a.y, b.x - a.x);
    const h0 = samples[(s - 6 + SAMPLES) % SAMPLES].heading;
    const h1 = samples[(s + 6) % SAMPLES].heading;
    let d = h1 - h0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    samples[s].curve = d; // signed heading change over 12 samples: corner detector
  }
  // Rotate the centreline so sample 0 is the start/finish line, mid-straight
  // at (1300, 1510): the grid then faces down the straight instead of into
  // the lakeside kink that feeds it.
  let start = 0, bestD = Infinity;
  for (let s = 0; s < SAMPLES; s++) {
    const d = (samples[s].x - 1300) ** 2 + (samples[s].y - 1510) ** 2;
    if (d < bestD) { bestD = d; start = s; }
  }
  const rotated = samples.slice(start).concat(samples.slice(0, start));
  return { samples: rotated, length: total, startIndex: 0 };
}

// Nearest centreline sample to (x, y), searching a window around `hint`.
export function nearestSample(track, x, y, hint) {
  const { samples } = track;
  let best = hint, bestD = Infinity;
  const W = 90;
  for (let k = -W; k <= W; k++) {
    const i = (hint + k + SAMPLES) % SAMPLES;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function sampleAt(track, index) {
  return track.samples[((index % SAMPLES) + SAMPLES) % SAMPLES];
}

// Sector (0..SECTORS-1) a sample index falls in.
export function sectorOf(index) {
  return Math.floor((((index % SAMPLES) + SAMPLES) % SAMPLES) / SAMPLES * SECTORS);
}

export { TRACK_HALF };
