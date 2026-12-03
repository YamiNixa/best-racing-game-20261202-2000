// The rivals' driver: each one chases a point on the racing line a little ahead of itself,
// brakes for bends in proportion to its caution, and holds its own lateral offset so the
// three of them do not stack on the same line. A gentle rubber band keeps a race close
// without ever handing a rival free speed on a straight.

import { CAR } from './config.js';

function angleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff;
}

export function createDriver(profile, random) {
  const wobble = (random() - 0.5) * 10;
  return {
    profile,
    wobble,
    // Small per-driver jitter in target speed so rivals do not drive in lockstep.
    pace: 0.97 + random() * 0.05,
  };
}

// Returns { throttle, steer } for this step. `leaderGap` is how far ahead of this car the
// race leader is, in progress fractions; a big gap lets the car push a little harder.
export function driveAi(driver, car, track, leaderGap) {
  // Aim well ahead: at speed the point under the nose is already behind the car, and
  // chasing it is how a driver ends up circling. Further ahead when faster.
  const speedFraction = Math.abs(car.speed) / CAR.topSpeed;
  const lookAhead = 0.02 + Math.min(0.03, speedFraction * 0.03);
  const aimProgress = car.progress + lookAhead;
  const [ax, ay] = track.pointAt(aimProgress);
  const heading = track.headingAt(aimProgress);
  // Offset sideways from the centreline: perpendicular to the road direction.
  const px = -Math.sin(heading);
  const py = Math.cos(heading);
  const tx = ax + px * (driver.profile.line + driver.wobble);
  const ty = ay + py * (driver.profile.line + driver.wobble);

  const targetAngle = Math.atan2(ty - car.y, tx - car.x);
  const turn = angleDiff(targetAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, turn * 2.4));

  // Corner speed: the sharper the bend ahead, the slower, scaled by this driver's caution.
  const bend = track.curvatureAt(car.progress + 0.03);
  const cornerSpeed = CAR.topSpeed * (1 - bend * 0.55 * driver.profile.caution);
  let targetSpeed = Math.min(
    CAR.topSpeed * driver.profile.topSpeed * driver.pace,
    cornerSpeed,
  );
  // Rubber band: up to +6% when a long way behind the leader, never when ahead.
  if (leaderGap > 0.06) targetSpeed *= 1 + Math.min(0.06, (leaderGap - 0.06) * 0.4);
  // Sharp steering at speed means lift off, not full throttle into the wall.
  if (Math.abs(turn) > 0.5) targetSpeed = Math.min(targetSpeed, CAR.topSpeed * 0.55);

  const throttle = car.speed < targetSpeed ? 1 : (car.speed > targetSpeed + 40 ? -0.4 : 0);
  return { throttle, steer };
}
