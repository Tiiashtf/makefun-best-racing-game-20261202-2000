// Screenshot scenes (?shot=<name>&seed=<n>): deterministic setups of real
// gameplay states, so the screenshots are renders of the game's own code.
// The scene is staged, then the game runs on autopilot for a beat before the
// capture, which lays down real skid marks and smoke.
import { SAMPLES } from './track.js';
import { sampleAt } from './track.js';
import { RACE_LAPS } from './config.js';

function placeAt(race, car, sampleIdx, lateral, speed, lap) {
  const s = sampleAt(race.track, sampleIdx);
  const nx = Math.cos(s.heading + Math.PI / 2), ny = Math.sin(s.heading + Math.PI / 2);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.heading = s.heading;
  car.speed = speed;
  car.slideX = 0; car.slideY = 0;
  car.sample = ((sampleIdx % SAMPLES) + SAMPLES) % SAMPLES;
  car.lap = lap;
  car.progress = lap * SAMPLES + car.sample;
  car.sectorsSeen = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
  // lapStart / lastLap / bestLap are the caller's to set, after placing.
}

export function applyShot(race, name, api) {
  const p = race.player;
  const rivals = race.rivals.map((r) => r.car);
  race.state = 'racing';
  race.time = 0;
  if (name === 'start') {
    // Grid, title overlay on: the cars wait behind the line.
    race.state = 'title';
    race.time = 0;
    return { autopilot: false, waitMs: 400 };
  }
  if (name === 'cover') {
    // Main straight, lap 2, the checkered line just ahead, rivals in reach.
    // Staged ~100 samples before the line and captured quickly, so the line
    // is still ahead in frame at the capture.
    race.time = 96.42;
    placeAt(race, p, 1500, -30, 480, 1);
    placeAt(race, rivals[0], 1560, 34, 470, 1);
    placeAt(race, rivals[1], 1450, 30, 455, 1);
    placeAt(race, rivals[2], 1400, -34, 440, 1);
    p.lapStart = 65.10; p.lastLap = 31.32; p.bestLap = 31.32;
    return { autopilot: true, waitMs: 600 };
  }
  if (name === 'drift') {
    // Hairpin entry (Turn 1): full lock + handbrake, laying skid marks.
    race.time = 74.10;
    placeAt(race, p, 400, 0, 430, 1);
    placeAt(race, rivals[0], 560, -40, 380, 1);
    placeAt(race, rivals[1], 330, 40, 350, 1);
    placeAt(race, rivals[2], 700, 30, 340, 1);
    p.lapStart = 66.00; p.lastLap = 33.05; p.bestLap = 31.32;
    return { autopilot: 'drift', waitMs: 1100 };
  }
  if (name === 'battle') {
    // Twin esses, all four cars nose to tail on lap 2.
    race.time = 121.87;
    placeAt(race, p, 880, -20, 390, 1);
    placeAt(race, rivals[0], 905, 30, 395, 1);
    placeAt(race, rivals[1], 850, -45, 385, 1);
    placeAt(race, rivals[2], 930, 10, 400, 1);
    p.lapStart = 104.80; p.lastLap = 31.02; p.bestLap = 31.02;
    return { autopilot: true, waitMs: 1500 };
  }
  if (name === 'finish') {
    // Results screen: the player takes the win.
    race.time = 96.431;
    p.totalTime = 96.431; p.bestLap = 31.021; p.lastLap = 31.410;
    p.finished = true; p.finishTime = 96.431;
    rivals[0].finished = true; rivals[0].finishTime = 97.204; rivals[0].bestLap = 31.388;
    rivals[1].finished = true; rivals[1].finishTime = 98.910; rivals[1].bestLap = 32.104;
    rivals[2].finished = true; rivals[2].finishTime = 101.552; rivals[2].bestLap = 32.877;
    race.state = 'finished';
    race.results = [...race.cars].sort((a, b) => (a.finishTime ?? 1e9) - (b.finishTime ?? 1e9)).map((car, i) => ({
      place: i + 1, name: car.spec.name, num: car.spec.num, color: car.spec.color,
      time: car.finishTime, bestLap: car.bestLap, player: car.spec.player,
    }));
    // Park the cars past the line for the backdrop.
    placeAt(race, p, 90, -30, 0, RACE_LAPS);
    placeAt(race, rivals[0], 130, 34, 0, RACE_LAPS);
    placeAt(race, rivals[1], 60, 30, 0, RACE_LAPS);
    placeAt(race, rivals[2], 170, -34, 0, RACE_LAPS);
    return { autopilot: false, waitMs: 400 };
  }
  return { autopilot: false, waitMs: 400 };
}
