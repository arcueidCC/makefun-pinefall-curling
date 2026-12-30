// Pinefall Curling Club — sheet geometry and shared constants.
// The whole game is drawn in a fixed 1280x480 logical space (a wide lodge
// window onto one sheet, seen from above) and scaled to fit the browser.
// Play runs left to right: hack on the left, house on the right.

export const VIEW = { width: 1280, height: 480 };

export const SHEET = { x: 24, y: 64, width: 1232, height: 368 };
export const CENTER_Y = SHEET.y + SHEET.height / 2; // 248, the centre line
export const HACK_X = 152; // where every stone is delivered from
export const HOUSE_X = 1052; // centre of the house (the pin)
export const HOUSE_R = 118; // outer ring radius
export const HOG_X = 876; // hog line: guards live between here and the house
export const BACK_X = 1194; // back line, behind the house
export const STONE_R = 15;

export const TEAMS = {
  cedar: {
    id: 'cedar',
    name: 'Cedar',
    short: 'CED',
    handle: '#0e7c86',
    handleDark: '#09555e',
    jacket: '#14666e',
    glow: '#37c8b4',
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    short: 'EMB',
    handle: '#e4572e',
    handleDark: '#a83a1a',
    jacket: '#b34a26',
    glow: '#ffb03a',
  },
};

export const MATCH = {
  ends: 4, // regulation ends; a tied match plays extra ends
  stonesPerTeam: 6, // stones each team throws per end
};

// Delivery weight: power 0..100 maps to launch speed in px/s. The tick marks
// on the power meter are derived from these so the meter never lies.
export const WEIGHT = { minSpeed: 230, maxSpeed: 700, curve: 1.5 }; // curve: fine control at draw weight
export function speedForPower(power) {
  return WEIGHT.minSpeed + (WEIGHT.maxSpeed - WEIGHT.minSpeed) * Math.pow(power / 100, WEIGHT.curve);
}
export function powerForSpeed(speed) {
  return Math.pow((speed - WEIGHT.minSpeed) / (WEIGHT.maxSpeed - WEIGHT.minSpeed), 1 / WEIGHT.curve) * 100;
}

// Named weights a skip would call, as launch speeds (see physics friction).
export const CALLED_WEIGHTS = [
  { label: 'Guard', speed: 342 },
  { label: 'Draw', speed: 375 },
  { label: 'Hack', speed: 394 },
  { label: 'Takeout', speed: 560 },
];

export function otherTeam(team) {
  return team === 'cedar' ? 'ember' : 'cedar';
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function distanceToPin(stone) {
  return Math.hypot(stone.x - HOUSE_X, stone.y - CENTER_Y);
}

// Deterministic PRNG so ice pebbling, particles and showcase scenes are
// identical on every load (and in every screenshot).
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
