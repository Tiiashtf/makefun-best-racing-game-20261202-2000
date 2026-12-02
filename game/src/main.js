// Sunset Ridge Grand Prix — boot and game loop.
// Canvas 1280x720, fixed timestep-ish updates, keyboard + mouse driving,
// synthesised audio, and the ?shot= scene hooks used for the screenshots.
import { VIEW, mulberry32 } from './config.js';
import { buildTrack } from './track.js';
import { makeRace } from './race.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { applyShot } from './shots.js';
import { driveRival } from './rivals.js';

const canvas = document.getElementById('game');
const track = buildTrack();
const rng = mulberry32(20261202);
const race = makeRace(track, rng);
const renderer = makeRenderer(canvas, track);
const input = makeInput(canvas);
const audio = makeAudio();
race.audioMuted = false;

input.attach();

// Effects: skid marks from the rear wheels, smoke puffs, scrape sparks.
let lastSkid = new Map();
race.fx = {
  skid(car) {
    const back = { x: car.x - Math.cos(car.heading) * 16, y: car.y - Math.sin(car.heading) * 16 };
    const prev = lastSkid.get(car);
    if (prev) {
      renderer.addSkid(prev.x - 5, prev.y, back.x - 5, back.y);
      renderer.addSkid(prev.x + 5, prev.y, back.x + 5, back.y);
      if (Math.random() < 0.5) renderer.addPuff(back.x, back.y);
    }
    lastSkid.set(car, back);
  },
  scrape() { /* sparks are drawn by the skid system; the sound is the scrape */ },
  grass() { /* off-track rumble: engine note already covers it */ },
};
race.onCount = (step) => { audio.ensure(); audio.count(step === 3); };
race.onLap = () => audio.lap();
race.onFinish = () => audio.finish();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autoDrive = params.get('autopilot') === '1'; // dev/self-drive demo only
let shot = null;
let shotStartedAt = 0;
if (shotName) {
  shot = applyShot(race, shotName, null);
  shotStartedAt = performance.now();
  window.__shotReadyAt = performance.now() + (shot.waitMs || 400);
}

function inButton(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

function handleClick() {
  if (!input.clicked) return;
  const { clickX: x, clickY: y } = input;
  input.clicked = false;
  audio.ensure();
  const b = renderer.buttons;
  if (race.state === 'title' && b.start && inButton(x, y, b.start)) {
    audio.click(); race.startCountdown(); return;
  }
  if (race.state === 'finished' && b.restart && inButton(x, y, b.restart)) {
    audio.click(); race.reset(); race.startCountdown(); return;
  }
  if (b.pause && inButton(x, y, b.pause)) { race.paused = !race.paused; audio.click(); return; }
  if (b.mute && inButton(x, y, b.mute)) {
    race.audioMuted = !race.audioMuted; audio.setMuted(race.audioMuted); return;
  }
}

function autopilotDrive() {
  // Drive the player with the same rival logic, for the screenshot scenes.
  const ghost = { car: race.player, skill: { pace: 0.99, lane: 0.5, top: 545 }, offset: 0 };
  driveRival(ghost, track, race.player.progress, 1 / 60);
  if (shot && shot.autopilot === 'drift') {
    // Drift shot: full lock + handbrake for the first beat to lay the skid,
    // then hand back to the racing line so the car recovers onto the track.
    if (performance.now() - shotStartedAt < 600) {
      race.player.steer = -1;
      race.player.handbrake = true;
      race.player.throttle = 1;
    }
  }
  return {
    steer: race.player.steer, throttle: race.player.throttle,
    brake: race.player.brake, drift: race.player.handbrake,
  };
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  window.__frames = (window.__frames || 0) + 1;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;

  if (input.wasPressed('Enter') && race.state === 'title') { audio.ensure(); race.startCountdown(); }
  if ((input.wasPressed('r') || input.wasPressed('R')) && (race.state === 'finished' || race.state === 'racing')) {
    race.reset(); race.startCountdown();
  }
  if (input.wasPressed('p') || input.wasPressed('P') || input.wasPressed('Escape')) race.paused = !race.paused;
  if (input.wasPressed('m') || input.wasPressed('M')) {
    race.audioMuted = !race.audioMuted; audio.setMuted(race.audioMuted);
  }
  handleClick();

  if (!race.paused) {
    acc += dt;
    const step = 1 / 120;
    let guard = 0;
    while (acc >= step && guard < 12) {
      const drive = (shot && shot.autopilot) || autoDrive
        ? autopilotDrive()
        : input.drive(VIEW.w / 2);
      race.step(step, drive);
      acc -= step;
      guard++;
    }
    if (guard >= 12) acc = 0;
  }

  const p = race.player;
  audio.engine(p.speed, race.state === 'racing');
  audio.skid(p.skidding ? 1 : 0);
  renderer.render(race, dt);
  if (!window.__ready) window.__ready = true;
}
requestAnimationFrame(frame);

window.__game = { race, track, renderer, input };
