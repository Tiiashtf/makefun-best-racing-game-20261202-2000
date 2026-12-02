// Sunset Ridge Grand Prix — configuration.
// Original track, cars, colours and names. Nothing here copies another game.
export const WORLD = { w: 2800, h: 1900 };
export const VIEW = { w: 1280, h: 720 };
export const RACE_LAPS = 3;
export const TRACK_WIDTH = 150;
export const TRACK_HALF = TRACK_WIDTH / 2;

// Crescent Ridge Circuit: a clockwise loop with a tight hairpin (Turn 1, bottom
// right), twin esses (top right), a sweeping carousel (top left) and a lakeside
// kink (bottom left). The infield holds a lake, so the shape reads at a glance.
export const CONTROL_POINTS = [
  [500, 1500], [1300, 1520], [2100, 1500], [2450, 1380],
  [2560, 1080], [2400, 800], [2100, 640], [1820, 720],
  [1620, 480], [1240, 380], [840, 420], [580, 640],
  [500, 980], [640, 1240], [560, 1420],
];

export const LAKE = { x: 1500, y: 1010, rx: 330, ry: 190 };

export const CARS = [
  { name: 'Ember',  color: '#e2483d', dark: '#8f1f18', num: 7,  shape: 'wedge',  player: true },
  { name: 'Comet',  color: '#2fb8a6', dark: '#14655c', num: 12, shape: 'hatch',  player: false },
  { name: 'Bolt',   color: '#f2b705', dark: '#8a6600', num: 23, shape: 'long',   player: false },
  { name: 'Nova',   color: '#7a5cff', dark: '#3d2a99', num: 41, shape: 'compact', player: false },
];

export const PHYSICS = {
  accel: 430,        // px/s^2
  brake: 760,
  reverseMax: 160,
  maxSpeed: 565,     // px/s ~ 282 km/h on the dial
  grip: 7.0,         // how fast the tyres pull velocity back to the heading
  turnRate: 2.55,    // rad/s at full lock, low speed
  offTrackDrag: 0.68, // extra decel off the asphalt (equilibrium ≈ offTrackMax)
  offTrackMax: 235,
  wallBounce: 0.55,
};

// km/h shown on the dial for a given px/s speed.
export function toKmh(speed) { return Math.round(speed * 0.5); }

// Deterministic RNG (mulberry32) so screenshots and replays match.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
