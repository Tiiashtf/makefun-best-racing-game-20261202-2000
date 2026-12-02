// Arcade car physics: throttle, braking, steering that bites harder at low
// speed, a drift model with a lateral slide vector, grass slowdown and a soft
// wall at the track edge. One update step per car per frame.
import { PHYSICS, TRACK_HALF } from './config.js';
import { nearestSample, sampleAt, sectorOf, SAMPLES } from './track.js';

export function makeCar(spec, index) {
  return {
    spec, index,
    x: 0, y: 0, heading: 0,
    speed: 0, slideX: 0, slideY: 0,
    steer: 0, throttle: 0, brake: 0, handbrake: false,
    sample: 0, dist: 0, offTrack: false,
    lap: 0, progress: 0, sectorsSeen: new Set([0]),
    lapStart: 0, lastLap: null, bestLap: null, totalTime: 0,
    finished: false, finishTime: null,
    skidding: false, scrape: false, lapFlash: 0,
  };
}

export function placeOnGrid(car, track, slot, slotsAcross = 2) {
  const row = Math.floor(slot / slotsAcross);
  const col = slot % slotsAcross;
  const idx = (track.startIndex - 26 - row * 34 + SAMPLES) % SAMPLES;
  const s = sampleAt(track, idx);
  const nx = Math.cos(s.heading + Math.PI / 2), ny = Math.sin(s.heading + Math.PI / 2);
  const lateral = (col === 0 ? -34 : 34);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.heading = s.heading;
  car.speed = 0; car.slideX = 0; car.slideY = 0;
  car.sample = idx; car.progress = idx - SAMPLES; // behind the line
  car.lap = 0; car.sectorsSeen = new Set([sectorOf(idx)]);
  car.finished = false; car.finishTime = null; car.totalTime = 0;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Drive one car. `dt` seconds. Returns events the race layer may use.
export function stepCar(car, track, dt, fx) {
  const p = PHYSICS;
  const wasOff = car.offTrack;

  // --- longitudinal ---
  if (car.throttle > 0) {
    const top = car.offTrack ? Math.min(p.maxSpeed, p.offTrackMax) : p.maxSpeed;
    car.speed += p.accel * car.throttle * dt * (1 - Math.max(0, car.speed) / (top * 1.25));
    if (car.speed > top) car.speed = Math.max(top, car.speed - p.brake * dt);
  }
  if (car.brake > 0) {
    if (car.speed > 5) car.speed -= p.brake * car.brake * dt;
    else car.speed = Math.max(-p.reverseMax, car.speed - p.accel * 0.55 * car.brake * dt);
  }
  if (car.throttle === 0 && car.brake === 0) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 140 * dt);
  if (car.offTrack) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), p.offTrackDrag * 220 * dt);

  // --- steering + drift ---
  // The velocity is a world-space vector (forward speed along the heading
  // plus a lateral slide). Steering turns the car, not the velocity: the
  // turn leaves part of the old velocity pointing sideways, and the tyres'
  // grip pulls it back. That leftover sideways speed is the drift.
  const speedAbs = Math.abs(car.speed);
  const spdF = Math.min(1, speedAbs / 260);
  const turn = p.turnRate * (1.25 - 0.75 * spdF) * (car.handbrake ? 1.45 : 1);
  const dHeading = car.steer * turn * Math.sign(car.speed || 1) * dt * Math.min(1, 0.35 + spdF);
  const oldHx = Math.cos(car.heading), oldHy = Math.sin(car.heading);
  car.heading += dHeading;
  const hx = Math.cos(car.heading), hy = Math.sin(car.heading);
  // Old velocity against the new heading: forward part stays speed, the
  // sideways part is the slide, decayed by grip (weak while drifting).
  const drift = car.handbrake || (Math.abs(car.steer) > 0.85 && speedAbs > 300);
  const grip = drift ? p.grip * 0.35 : p.grip;
  const vx = oldHx * car.speed + car.slideX, vy = oldHy * car.speed + car.slideY;
  const fwd = vx * hx + vy * hy;
  const keep = Math.exp(-grip * dt);
  car.slideX = (vx - hx * fwd) * keep;
  car.slideY = (vy - hy * fwd) * keep;
  car.speed = fwd;
  // A handbrake turn scrubs speed.
  if (car.handbrake) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 200 * dt);
  const slideMag = Math.hypot(car.slideX, car.slideY);
  car.skidding = drift && speedAbs > 240 && slideMag > 70;
  if (car.skidding && fx) fx.skid(car);

  car.x += (hx * car.speed + car.slideX) * dt;
  car.y += (hy * car.speed + car.slideY) * dt;

  // --- track position, grass, wall ---
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.dist = near.dist;
  car.offTrack = near.dist > TRACK_HALF - 6;
  if (near.dist > TRACK_HALF + 26) {
    const s = sampleAt(track, near.index);
    const nx = (car.x - s.x) / near.dist, ny = (car.y - s.y) / near.dist;
    car.x = s.x + nx * (TRACK_HALF + 26);
    car.y = s.y + ny * (TRACK_HALF + 26);
    // Kill the outward velocity component; keep the along-track part.
    const out = (hx * car.speed + car.slideX) * nx + (hy * car.speed + car.slideY) * ny;
    if (out > 0) {
      car.speed *= p.wallBounce;
      car.slideX *= 0.3; car.slideY *= 0.3;
    }
    car.scrape = true;
    if (fx) fx.scrape(car);
  } else {
    car.scrape = false;
  }
  if (car.offTrack && !wasOff && fx) fx.grass(car);
  return { offTrack: car.offTrack };
}

// Push two overlapping cars apart (circle test, radius 26).
export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d, ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const swap = a.speed; a.speed = a.speed * 0.92 + b.speed * 0.08; b.speed = b.speed * 0.92 + swap * 0.08;
}

export { angleDiff };
