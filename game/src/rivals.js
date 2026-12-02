// Rival drivers: each follows the racing line with its own lateral offset and
// braking points, eases off when far ahead of the player and pushes a little
// when far behind, so the field stays close for a whole race.
import { PHYSICS } from './config.js';
import { sampleAt, SAMPLES } from './track.js';
import { angleDiff } from './physics.js';

export function makeRival(car, skill) {
  return { car, skill, offset: (skill.lane - 0.5) * 70, wobble: Math.random() * Math.PI * 2 };
}

// Steer + throttle for one rival. `playerProgress` is the player's unwrapped
// progress, used only for the rubber band.
export function driveRival(rival, track, playerProgress, dt) {
  const car = rival.car;
  const S = SAMPLES;
  // Look ahead further the faster we go.
  const ahead = Math.floor(26 + Math.abs(car.speed) * 0.10);
  const target = sampleAt(track, car.sample + ahead);
  // Corner ahead? Brake early: check the sharpest curvature in the next stretch.
  let maxCurve = 0;
  for (let k = 4; k < 90; k += 6) {
    const c = Math.abs(sampleAt(track, car.sample + k).curve);
    if (c > maxCurve) maxCurve = c;
  }
  const cornerSpeed = 560 - Math.min(300, maxCurve * 900);
  // Rubber band: keep the field close.
  const gap = car.progress - playerProgress;
  let targetSpeed = cornerSpeed * rival.skill.pace;
  if (gap > 700) targetSpeed *= 0.90;      // way ahead: ease off
  else if (gap < -700) targetSpeed *= 1.07; // way behind: push
  if (car.finished) targetSpeed = 0;

  // Aim at the racing line with our lateral offset.
  const off = rival.offset ?? 0;
  const nx = Math.cos(target.heading + Math.PI / 2), ny = Math.sin(target.heading + Math.PI / 2);
  const tx = target.x + nx * off, ty = target.y + ny * off;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.heading);
  car.steer = Math.max(-1, Math.min(1, diff * 2.4));
  car.handbrake = Math.abs(diff) > 1.1 && Math.abs(car.speed) > 320;
  if (car.speed < targetSpeed) { car.throttle = 1; car.brake = 0; }
  else { car.throttle = 0; car.brake = car.speed > targetSpeed + 60 ? 0.9 : 0; }
}

// Skill sets: pace near 1, a lane offset and a top-speed cap per rival.
export const SKILLS = [
  { pace: 0.985, lane: 0.30, top: 545 },
  { pace: 0.960, lane: 0.62, top: 535 },
  { pace: 0.935, lane: 0.45, top: 525 },
];

export { PHYSICS };
