// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, countdown, play, paused and over.
// ?seed=N fixes the rivals' jitter. ?shot=title|grid|race|finish (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRace, EVENT_BOOST, EVENT_FINISH, EVENT_LAP, EVENT_OFFROAD, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING } from './race.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
// Test hook only: lets an automated play-test read lap, position, speed and phase.
window.__race = race.state;
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const state = race.state;
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCount = 4;
  let offroadAnnounced = false;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race.reset();
    accumulator = 0;
    lastCount = 4;
    screen = SCREEN_COUNTDOWN;
    sound.unlock();
    sound.countdown(false);
    announce('Ember Coast Grand Prix. Three laps. Lights out on GO.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    sound.finish();
    if (state.player.finishMs > 0 && (best === 0 || state.player.finishMs < best)) {
      best = state.player.finishMs;
      saveBest(best);
    }
    const rank = (state.results ?? []).findIndex((r) => r.name === 'You') + 1;
    announce(`Race over. You finish ${rank === 1 ? 'first' : `in place ${rank}`}. Best ${renderer.formatTime(best)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startRace();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    const count = Math.ceil(state.countdown);
    if (state.phase === PHASE_COUNTDOWN && count !== lastCount && count > 0) {
      lastCount = count;
      sound.countdown(false);
    }
    const events = race.step(input.drive(), STEP);
    if (events & EVENT_LAP) {
      sound.lap();
      announce(`Lap ${state.lap} of 3.`);
    }
    if (events & EVENT_BOOST) sound.boost();
    if (events & EVENT_OFFROAD) {
      if (!offroadAnnounced) {
        announce('Off track. Back on the road to recover speed.');
        offroadAnnounced = true;
      }
    } else if (!state.player.offRoad) offroadAnnounced = false;
    if (events & EVENT_FINISH) finishRace();
    if (state.phase === PHASE_RACING && state.countdown <= 0 && lastCount !== 0) {
      lastCount = 0;
      sound.countdown(true);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    sound.engine(Math.abs(state.player.speed) / 560, state.phase === PHASE_RACING);
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
      if (state.phase === PHASE_FINISHED && screen !== SCREEN_OVER) finishRace();
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best);
  }

  // Leaving the tab pauses a running race rather than letting rivals drive off unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Coast Grand Prix. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
