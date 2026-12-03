// One car's drive model, shared by the player and the rivals: arcade physics with a
// velocity vector, steering that bites harder the faster you go (up to a point), drag, and
// a grass penalty when the car leaves the road. No drawing and no browser in here — the
// caller feeds throttle/steer each step and reads the car back out.

import { CAR, GRASS_MARGIN } from './config.js';

export function createCar(name, colour, x, y, angle) {
  return {
    name,
    colour,
    x,
    y,
    angle,
    speed: 0,
    vx: 0,
    vy: 0,
    offRoad: false,
    boostTimer: 0,
    boostCooldown: 0,
    // Race bookkeeping, owned by race.js but kept on the car so it travels with it.
    lap: 1,
    progress: 0,
    sample: 0,
    checkpoints: 0,
    finished: false,
    finishMs: 0,
    totalProgress: 0,
  };
}

// throttle: 1 forward, -1 brake/reverse, 0 coast. steer: -1 left, 1 right.
export function stepCar(car, throttle, steer, dt, onRoad) {
  const top = car.boostTimer > 0 ? CAR.topSpeed * 1.35 : CAR.topSpeed;
  const limit = onRoad ? top : CAR.grassTopSpeed;
  if (throttle > 0) car.speed += CAR.accel * throttle * dt;
  else if (throttle < 0) {
    if (car.speed > 30) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.reverseAccel * dt;
  }
  // Drag always pulls toward a stop; grass drags much harder.
  const drag = onRoad ? CAR.drag : CAR.grassDrag;
  car.speed -= car.speed * drag * dt;
  if (car.speed > limit) car.speed = Math.max(limit, car.speed - CAR.brake * 1.6 * dt);
  if (car.speed < -CAR.topSpeed * 0.35) car.speed = -CAR.topSpeed * 0.35;
  if (Math.abs(car.speed) < 2 && throttle === 0) car.speed = 0;

  // Steering authority grows with speed, then fades near the top so the car stays stable.
  const authority = Math.min(1, Math.abs(car.speed) / 220) * (1 - Math.min(0.45, Math.abs(car.speed) / CAR.topSpeed * 0.45));
  car.angle += steer * CAR.steerRate * authority * dt * Math.sign(car.speed || 1);

  // The velocity follows the nose, with a little slide: grip blends old velocity into the
  // new heading each step, so hard steering at speed scrubs speed off in a drift.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const blend = Math.min(1, CAR.grip * dt);
  car.vx += (nx * car.speed - car.vx) * blend;
  car.vy += (ny * car.speed - car.vy) * blend;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  if (car.boostTimer > 0) car.boostTimer -= dt;
  if (car.boostCooldown > 0) car.boostCooldown -= dt;
  car.offRoad = !onRoad;
}

// Two cars bumping: push them apart along the line between them and trade a little speed.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.length * 0.8;
  if (dist >= min || dist === 0) return;
  const push = (min - dist) / 2;
  const ux = dx / dist;
  const uy = dy / dist;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  // A bump trades only a little speed: a stationary car must not be launched by a
  // rival lapping it, and a fast car must not be stopped dead by a backmarker.
  const swap = (a.speed + b.speed) / 2;
  a.speed = a.speed * 0.85 + swap * 0.15;
  b.speed = b.speed * 0.85 + swap * 0.15;
}

// Is the car on the tarmac? The caller passes its distance from the centreline.
export function isOnRoad(distanceFromCentre, roadHalf) {
  return distanceFromCentre <= roadHalf + GRASS_MARGIN;
}
