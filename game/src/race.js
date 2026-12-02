// Race state machine: title -> countdown -> racing -> finished.
// Owns laps, positions, timing and the results table. The physics and the
// rivals live in their own modules; this one only scores the race.
import { RACE_LAPS, CARS } from './config.js';
import { SAMPLES, sectorOf } from './track.js';
import { makeCar, placeOnGrid, stepCar, collide } from './physics.js';
import { makeRival, driveRival, SKILLS } from './rivals.js';

export function makeRace(track, rng) {
  const cars = CARS.map((spec, i) => makeCar(spec, i));
  cars.forEach((car, i) => placeOnGrid(car, track, i));
  const rivals = cars.filter((c) => !c.spec.player).map((car, i) => makeRival(car, SKILLS[i % SKILLS.length]));
  const race = {
    track, cars, rivals,
    player: cars[0],
    state: 'title', // title | countdown | racing | finished
    countT: 0, countStep: -1,
    time: 0, message: '', messageT: 0,
    paused: false,
    results: null,
    fx: null, // set by main: { skid, scrape, grass }
    onLap: null, onFinish: null, onCount: null,
    reset() {
      cars.forEach((car, i) => placeOnGrid(car, track, i));
      race.state = 'title'; race.time = 0; race.countT = 0; race.countStep = -1;
      race.results = null; race.message = ''; race.messageT = 0; race.paused = false;
    },
    startCountdown() {
      cars.forEach((car, i) => placeOnGrid(car, track, i));
      race.state = 'countdown'; race.countT = 0; race.countStep = -1; race.time = 0;
    },
    positions() {
      return [...cars].sort((a, b) => b.progress - a.progress);
    },
    playerPosition() {
      return race.positions().indexOf(race.player) + 1;
    },
    // Advance one fixed step. `drive` supplies the player's controls.
    step(dt, drive) {
      if (race.state === 'countdown') {
        race.countT += dt;
        const step = Math.floor(race.countT);
        if (step !== race.countStep) {
          race.countStep = step;
          if (race.onCount) race.onCount(step);
        }
        if (race.countT >= 3) {
          race.state = 'racing';
          race.message = 'GO!'; race.messageT = 1.0;
        }
        return;
      }
      if (race.state === 'finished') {
        if (race.messageT > 0) race.messageT -= dt;
        return; // cars stay parked behind the results screen
      }
      if (race.state !== 'racing') return;
      race.time += dt;
      const p = race.player;
      if (!p.finished) {
        p.throttle = drive.throttle; p.brake = drive.brake;
        p.steer = drive.steer; p.handbrake = drive.drift;
      } else { p.throttle = 0; p.brake = 0.4; p.steer = 0; }
      for (const rival of rivals) {
        if (!rival.car.finished) driveRival(rival, track, p.progress, dt);
        else { rival.car.throttle = 0; rival.car.brake = 0.5; }
      }
      for (const car of cars) {
        const prevSample = car.sample;
        stepCar(car, track, dt, race.fx);
        // Lap bookkeeping from the unwrapped sample index.
        let delta = car.sample - prevSample;
        if (delta > SAMPLES / 2) delta -= SAMPLES;
        if (delta < -SAMPLES / 2) delta += SAMPLES;
        car.progress += delta;
        car.sectorsSeen.add(sectorOf(car.sample));
        // Crossing the line: sample wraps from the end back to the start.
        if (prevSample > SAMPLES * 0.75 && car.sample < SAMPLES * 0.25) {
          if (car.sectorsSeen.size >= 7) {
            car.lap += 1;
            const lapTime = race.time - car.lapStart;
            car.lapStart = race.time;
            car.lastLap = lapTime;
            if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
            car.sectorsSeen = new Set([0]);
            if (car === p) {
              if (car.lap >= RACE_LAPS) finishCar(race, car);
              else {
                race.message = car.lap === RACE_LAPS - 1 ? 'FINAL LAP!' : `LAP ${car.lap + 1}/${RACE_LAPS}`;
                race.messageT = 1.6;
                if (race.onLap) race.onLap(car.lap + 1);
              }
            } else if (car.lap >= RACE_LAPS) finishCar(race, car);
          } else {
            // Crossed without visiting the sectors (the first crossing is the
            // race start, from the grid behind the line): no lap, restart the
            // lap clock at the line.
            car.lapStart = race.time;
            car.sectorsSeen = new Set([sectorOf(car.sample)]);
          }
        }
      }
      // Car-to-car bumps.
      for (let i = 0; i < cars.length; i++)
        for (let j = i + 1; j < cars.length; j++) collide(cars[i], cars[j]);
      if (race.messageT > 0) race.messageT -= dt;
      // All done? Show the results once every car has finished.
      if (race.state === 'racing' && cars.every((c) => c.finished)) {
        race.state = 'finished';
        race.results = [...cars].sort((a, b) => (a.finishTime ?? 1e9) - (b.finishTime ?? 1e9)).map((car, i) => ({
          place: i + 1, name: car.spec.name, num: car.spec.num, color: car.spec.color,
          time: car.finishTime, bestLap: car.bestLap, player: car.spec.player,
        }));
      }
    },
  };
  return race;
}

function finishCar(race, car) {
  car.finished = true;
  car.finishTime = race.time;
  car.totalTime = race.time;
  if (car.spec.player) {
    race.message = 'FINISH!'; race.messageT = 2.2;
    if (race.onFinish) race.onFinish();
  }
}

export function fmtTime(t) {
  if (t == null) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
