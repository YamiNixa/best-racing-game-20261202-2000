// Every tuning number, colour and the circuit's shape in one place. The world is a fixed
// 1600x1000 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The circuit is a closed loop of Catmull-Rom control points around a
// fictional sunset coast: a long start straight, a hairpin, sweepers and a twisty infield.

export const WORLD = { width: 1600, height: 1000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race, and cars on the grid (the player plus this many rivals). */
export const LAPS = 3;
export const RIVAL_COUNT = 3;

/** Half the road's width in world units; the grass begins beyond it. */
export const ROAD_HALF = 52;

/** How far a car may stray from the centreline before it is counted off the road. */
export const GRASS_MARGIN = 14;

/** Control points of the centreline, in world units, in driving order. */
export const TRACK_POINTS = [
  [300, 790], [560, 830], [830, 830], [1080, 800], [1290, 730],
  [1410, 600], [1380, 450], [1240, 360], [1080, 330], [980, 420],
  [900, 540], [760, 560], [640, 470], [560, 340], [430, 300],
  [290, 360], [210, 500], [210, 660],
];

/** Samples along the smoothed centreline; more samples, smoother steering. */
export const TRACK_SAMPLES = 720;

/** Where the boost pads sit, as progress fractions around the loop (0..1). */
export const BOOST_PADS = [0.08, 0.62];

/** A car's shape and drive feel. Speeds are world units per second. */
export const CAR = {
  length: 44,
  width: 22,
  accel: 430,
  brake: 620,
  reverseAccel: 260,
  topSpeed: 560,
  grassTopSpeed: 250,
  drag: 0.55,
  grassDrag: 1.9,
  steerRate: 2.9,
  grip: 8.5,
};

/** Each rival's personality: top speed factor, corner caution and racing line offset. */
export const RIVALS = [
  { name: 'Mara Voss', colour: '#f2b705', topSpeed: 0.985, caution: 0.92, line: -16 },
  { name: 'Theo Lindt', colour: '#2ec4b6', topSpeed: 0.96, caution: 0.86, line: 14 },
  { name: 'Iris Kade', colour: '#e4572e', topSpeed: 0.935, caution: 0.8, line: 4 },
];

export const PLAYER = { name: 'You', colour: '#e63946' };

export const PALETTE = {
  backdrop: '#0c1420',
  grassA: '#1d5c33',
  grassB: '#1a5230',
  sand: '#c9a86a',
  sea: '#14506e',
  road: '#33373f',
  roadEdge: '#e8e4d8',
  curbA: '#e63946',
  curbB: '#f4f1e6',
  startLine: '#f4f1e6',
  boost: '#38e1ff',
  panel: 'rgba(10, 16, 26, 0.78)',
  panelEdge: 'rgba(244, 241, 230, 0.25)',
  text: '#f4f1e6',
  muted: '#9fb0c3',
  gold: '#f2b705',
  toast: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best finish is kept between visits (this browser only). */
export const BEST_KEY = 'ember-coast-gp.best-ms';
