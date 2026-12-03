// Sound from nothing but the Web Audio API: a two-oscillator engine hum whose pitch follows
// the player's speed, and short beeps for the countdown, a lap and the finish. Everything is
// created lazily on the first user gesture (browsers block audio before one) and every call
// is guarded, so a browser without audio simply stays silent.

export function createSound() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engine = context.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(frequency, seconds, when = 0) {
    if (muted || !ensure()) return;
    try {
      const start = context.currentTime + when;
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.05);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    get muted() {
      return muted;
    },
    countdown(final) {
      beep(final ? 880 : 440, 0.16);
    },
    lap() {
      beep(660, 0.12);
      beep(880, 0.18, 0.12);
    },
    finish() {
      beep(523, 0.14);
      beep(659, 0.14, 0.14);
      beep(784, 0.3, 0.28);
    },
    boost() {
      beep(1200, 0.1);
    },
    engine(speedFraction, racing) {
      if (!ensure() || muted) return;
      try {
        const target = racing ? 0.045 + speedFraction * 0.05 : 0;
        engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
        engine.frequency.setTargetAtTime(55 + speedFraction * 165, context.currentTime, 0.08);
      } catch {
        // See above.
      }
    },
  };
}
