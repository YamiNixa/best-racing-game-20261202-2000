// The race itself: the grid, the countdown, laps and checkpoints, positions, the clock and
// the results. It owns no drawing and no input — step() takes the player's throttle/steer
// and returns what happened as event flags, so the caller can announce and paint.

import { CAR, LAPS, PLAYER, RIVALS, STEP } from './config.js';
import { buildTrack } from './track.js';
import { collideCars, createCar, isOnRoad, stepCar } from './car.js';
import { createDriver, driveAi } from './ai.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;
export const EVENT_OFFROAD = 8;

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

/** Checkpoints a car must pass, in order, before a lap counts: quarter, half, three-quarter. */
const CHECKPOINTS = [0.25, 0.5, 0.75];

function gridSlot(track, slot) {
  // Grid in two columns behind the line: slots 0/1 front row, 2/3 back row. Rows sit
  // ~38 units apart along the road, just clear of a car's length, so nobody starts
  // overlapping and shoving.
  const row = slot >> 1;
  const col = slot & 1;
  const progress = 1 - 0.006 - row * 0.012;
  const [x, y] = track.pointAt(progress);
  const heading = track.headingAt(progress);
  const side = col === 0 ? -24 : 24;
  return {
    progress,
    x: x - Math.sin(heading) * side,
    y: y + Math.cos(heading) * side,
    angle: heading,
  };
}

export function createRace(random) {
  const track = buildTrack();
  const cars = [];
  const drivers = [];
  const entries = [{ name: PLAYER.name, colour: PLAYER.colour }, ...RIVALS];
  // Player starts last (slot 3) so there is always someone to chase.
  const order = [1, 2, 3, 0];
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[order[i]];
    const slot = gridSlot(track, i);
    const car = createCar(entry.name, entry.colour, slot.x, slot.y, slot.angle);
    car.sample = track.nearestIndex(car.x, car.y, 0);
    car.progress = slot.progress;
    cars.push(car);
    drivers.push(i === 3 ? null : createDriver(RIVALS[order[i] - 1], random));
  }
  const player = cars[3];
  const state = {
    track,
    cars,
    player,
    phase: PHASE_COUNTDOWN,
    countdown: 3.2,
    raceMs: 0,
    lap: 1,
    position: 4,
    toast: '',
    toastTimer: 0,
    bestMs: 0,
    results: null,
  };

  function rankCars() {
    const ordered = [...cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      return b.totalProgress - a.totalProgress;
    });
    return ordered;
  }

  function finishRace() {
    state.phase = PHASE_FINISHED;
    const ordered = rankCars();
    // Rivals still on track get an estimated finish: their remaining road at their average.
    state.results = ordered.map((car) => {
      let ms = car.finishMs;
      if (!car.finished) {
        const remaining = Math.max(0, (LAPS - car.totalProgress) * track.totalLength);
        const avg = Math.max(120, Math.abs(car.speed) || 300);
        ms = state.raceMs + (remaining / avg) * 1000;
      }
      return { name: car.name, colour: car.colour, ms: Math.round(ms), finished: car.finished };
    });
    if (player.finishMs > 0 && (state.bestMs === 0 || player.finishMs < state.bestMs)) {
      state.bestMs = player.finishMs;
    }
  }

  function advanceCar(car, driver, dt, events) {
    const wasProgress = car.progress;
    car.sample = track.nearestIndex(car.x, car.y, car.sample);
    const centreDist = track.distanceFromCentre(car.x, car.y, car.sample);
    const onRoad = isOnRoad(centreDist, track.roadHalf);
    car.progress = track.progressAt(car.sample);

    // Lap bookkeeping: checkpoints in order, then the line. Cutting a corner skips a
    // checkpoint, so the lap simply does not count until the car goes back through it.
    for (const mark of CHECKPOINTS) {
      if (car.checkpoints < CHECKPOINTS.indexOf(mark) + 1 && wasProgress < mark && car.progress >= mark) {
        car.checkpoints += 1;
      }
    }
    if (wasProgress > 0.9 && car.progress < 0.1 && car.checkpoints >= CHECKPOINTS.length) {
      car.checkpoints = 0;
      car.lap += 1;
      car.totalProgress += 1;
      if (car.lap > LAPS) {
        // Any car that completes the race is done, rivals included: their real finish
        // time is what the results table ranks on, and a finished car stops on track.
        car.finished = true;
        car.finishMs = state.raceMs;
        if (car === player) return EVENT_FINISH;
        return events;
      }
      if (car === player) {
        state.lap = car.lap;
        state.toast = car.lap === LAPS ? 'FINAL LAP!' : `LAP ${car.lap}/${LAPS}`;
        state.toastTimer = 2;
        return EVENT_LAP;
      }
    }
    if (wasProgress > 0.9 && car.progress < 0.1 && car.checkpoints < CHECKPOINTS.length) {
      // Crossed the line without the checkpoints: no lap, keep the count where it was.
      car.checkpoints = 0;
    }
    car.totalProgress = (car.lap - 1) + car.progress;

    // Boost pads: a short burst, once per pass.
    for (const pad of track.boostPads) {
      const d = Math.hypot(car.x - pad.x, car.y - pad.y);
      if (d < 46 && car.boostCooldown <= 0 && onRoad) {
        car.boostTimer = 0.9;
        car.boostCooldown = 4;
        if (car === player) return EVENT_BOOST;
      }
    }
    if (!onRoad && car === player) return EVENT_OFFROAD;
    return events;
  }

  function step(playerInput, dt) {
    let events = 0;
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.phase = PHASE_RACING;
        state.toast = 'GO!';
        state.toastTimer = 1.2;
      }
      return 0;
    }
    if (state.phase !== PHASE_RACING) return 0;
    state.raceMs += dt * 1000;
    if (state.toastTimer > 0) state.toastTimer -= dt;

    const ordered = rankCars();
    const leader = ordered[0];
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) continue;
      let input = playerInput;
      if (drivers[i] !== null) {
        const gap = leader.totalProgress - car.totalProgress;
        input = driveAi(drivers[i], car, track, gap);
      }
      const centreDist = track.distanceFromCentre(car.x, car.y, car.sample);
      stepCar(car, input.throttle, input.steer, dt, isOnRoad(centreDist, track.roadHalf));
    }
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) collideCars(cars[i], cars[j]);
    }
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) continue;
      const ev = advanceCar(car, drivers[i], dt, events);
      events |= ev;
      if (ev & EVENT_FINISH && car === player) {
        // Let the rivals' positions settle for the results table, then close the race.
        finishRace();
        return EVENT_FINISH;
      }
    }
    const ranked = rankCars();
    state.position = ranked.indexOf(player) + 1;
    return events;
  }

  function reset() {
    for (let i = 0; i < cars.length; i += 1) {
      const slot = gridSlot(track, i);
      const car = cars[i];
      car.x = slot.x;
      car.y = slot.y;
      car.angle = slot.angle;
      car.speed = 0;
      car.vx = 0;
      car.vy = 0;
      car.lap = 1;
      car.progress = slot.progress;
      car.sample = track.nearestIndex(car.x, car.y, 0);
      car.checkpoints = 0;
      car.finished = false;
      car.finishMs = 0;
      car.totalProgress = 0;
      car.boostTimer = 0;
      car.boostCooldown = 0;
    }
    state.phase = PHASE_COUNTDOWN;
    state.countdown = 3.2;
    state.raceMs = 0;
    state.lap = 1;
    state.position = 4;
    state.toast = '';
    state.toastTimer = 0;
    state.results = null;
  }

  return { state, step, reset, rankCars };
}
