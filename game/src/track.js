// The circuit: a closed Catmull-Rom loop through the control points, sampled into a dense
// centreline. Everything that needs the road — steering, lap counting, the minimap, the
// renderer — asks this module for a point, a heading or a distance along it. Progress is a
// fraction 0..1 around the loop; the start/finish line sits at progress 0.

import { BOOST_PADS, ROAD_HALF, TRACK_POINTS, TRACK_SAMPLES } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const points = TRACK_POINTS;
  const count = points.length;
  const samples = [];
  const perSegment = Math.max(1, Math.floor(TRACK_SAMPLES / count));
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let k = 0; k < perSegment; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  // Cumulative length, so a progress fraction maps to equal road distance, not equal samples.
  const lengths = [0];
  let total = 0;
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(total);
  }
  const n = samples.length;

  function pointAt(progress) {
    const target = (((progress % 1) + 1) % 1) * total;
    let lo = 0;
    let hi = lengths.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] <= target) lo = mid;
      else hi = mid;
    }
    const span = lengths[lo + 1] - lengths[lo] || 1;
    const t = (target - lengths[lo]) / span;
    const a = samples[lo % n];
    const b = samples[(lo + 1) % n];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  function headingAt(progress) {
    const a = pointAt(progress - 0.001);
    const b = pointAt(progress + 0.001);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  // How sharply the road bends ahead, 0 on a straight, up to ~1 in the hairpin.
  function curvatureAt(progress) {
    const h1 = headingAt(progress);
    const h2 = headingAt(progress + 0.012);
    let turn = h2 - h1;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    return Math.min(1, Math.abs(turn) / 0.35);
  }

  // Nearest sample index to (x, y), searched in a window around a previous guess so a car
  // cannot teleport its progress across the loop. Returns the sample index.
  function nearestIndex(x, y, guess) {
    const window = 40;
    let best = guess;
    let bestDist = Infinity;
    for (let d = -window; d <= window; d += 1) {
      const i = (guess + d + n) % n;
      const p = samples[i];
      const dist = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function distanceFromCentre(x, y, index) {
    const p = samples[index];
    return Math.hypot(p[0] - x, p[1] - y);
  }

  // A sample's progress as an arc-length fraction, so a car's progress (from its nearest
  // sample) and pointAt's progress (by road distance) are the same scale. Sample index
  // alone is not: the spline's segments differ in length, so index fractions lag or lead
  // the road by up to a hundred units and an AI aiming by them chases a point behind it.
  function progressAt(index) {
    return lengths[((index % n) + n) % n] / total;
  }

  const boostPads = BOOST_PADS.map((progress) => {
    const [x, y] = pointAt(progress);
    return { progress, x, y, angle: headingAt(progress) };
  });

  return {
    samples,
    totalLength: total,
    roadHalf: ROAD_HALF,
    pointAt,
    headingAt,
    curvatureAt,
    nearestIndex,
    distanceFromCentre,
    progressAt,
    boostPads,
  };
}
