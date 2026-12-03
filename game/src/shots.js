// Screenshot staging: ?shot=title|grid|race|finish (with &seed=N) paints one scene instead
// of running the loop, twice, then sets window.__shotReady. The race shot autopilots the
// player with the same rival driver for a fixed number of steps, so the frame is identical
// on every run with the same seed. The finish shot presets a finished race with set times.

import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { EVENT_FINISH, EVENT_LAP, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING } from './race.js';
import { driveAi } from './ai.js';
import { LAPS } from './config.js';

function autopilot(race, steps) {
  const driver = { profile: { topSpeed: 0.99, caution: 0.95, line: -6 }, wobble: 0, pace: 1 };
  for (let i = 0; i < steps; i += 1) {
    const gap = 0;
    const input = driveAi(driver, race.state.player, race.state.track, gap);
    const events = race.step(input, 1 / 60);
    if (events & EVENT_FINISH) break;
    if (race.state.phase === PHASE_FINISHED) break;
  }
}

export function stageShot(name, race, random) {
  const state = race.state;
  if (name === 'title') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'grid') {
    // Countdown at "1" with the cars on the grid and the player's foot down.
    state.phase = PHASE_COUNTDOWN;
    state.countdown = 0.9;
    return { screen: SCREEN_COUNTDOWN, best: 0 };
  }
  if (name === 'race') {
    // Skip the countdown, then autopilot ~15 seconds: lap 2, mid-pack fight, speed on.
    state.phase = PHASE_RACING;
    state.countdown = 0;
    autopilot(race, 60 * 15);
    state.toast = '';
    state.toastTimer = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'finish') {
    // A finished race: the player wins by 1.4 s, rivals close behind.
    state.phase = PHASE_FINISHED;
    const ordered = race.rankCars();
    const base = 142300;
    state.results = [
      { name: 'You', colour: '#e63946', ms: base, finished: true },
      { name: 'Mara Voss', colour: '#f2b705', ms: base + 1400, finished: true },
      { name: 'Theo Lindt', colour: '#2ec4b6', ms: base + 3900, finished: true },
      { name: 'Iris Kade', colour: '#e4572e', ms: base + 7200, finished: true },
    ];
    state.raceMs = base;
    state.player.finishMs = base;
    state.bestMs = base;
    void ordered;
    void LAPS;
    void EVENT_LAP;
    return { screen: SCREEN_OVER, best: base };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
