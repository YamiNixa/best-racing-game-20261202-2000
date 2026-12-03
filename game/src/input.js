// Keyboard and mouse, nothing else: arrows/WASD drive, Space or Enter confirms, P pauses,
// R restarts, M toggles sound, and a click or tap anywhere counts as a confirm. The game
// reads the held keys every frame and takes the one-shot actions out of a queue, so a key
// pressed between frames is never lost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

const DRIVE_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;

  function onKeyDown(event) {
    if (DRIVE_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) actions |= action;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointer(event) {
    event.preventDefault();
    actions |= ACTION_CONFIRM;
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('blur', onBlur);

  // { throttle, steer } from the keys held right now.
  function drive() {
    const up = held.has('ArrowUp') || held.has('KeyW');
    const down = held.has('ArrowDown') || held.has('KeyS');
    const left = held.has('ArrowLeft') || held.has('KeyA');
    const right = held.has('ArrowRight') || held.has('KeyD');
    return {
      throttle: up ? 1 : (down ? -1 : 0),
      steer: (left ? -1 : 0) + (right ? 1 : 0),
    };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { drive, takeActions };
}
