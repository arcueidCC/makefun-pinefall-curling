// Deterministic showcase scenes, opened with ?shot=1..4. Each one stages a
// real match state — stones, brush trail, scoreboard, hammer — and freezes
// it, so screenshots are honest renders of the game's own code and anyone
// can reproduce them. They double as a quick visual check of every phase.

import { CENTER_Y, HACK_X, seededRandom } from './sheet-geometry.js';
import { makeStone, scoreEnd } from './physics.js';

function place(state, team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.inPlay = true;
  state.stones.push(stone);
  return stone;
}

function brushTrail(from, control, to, team) {
  const points = [];
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    points.push({
      x: a * from.x + b * control.x + c * to.x,
      y: a * from.y + b * control.y + c * to.y,
    });
  }
  return { points, team, age: 1.5 };
}

function iceSpray(state, x, y, count, seed) {
  const rand = seededRandom(seed);
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (rand() - 0.3) * 70,
      y: y + (rand() - 0.5) * 64,
      vx: 0,
      vy: 0,
      life: 0.5 + rand() * 0.5,
      maxLife: 1,
      size: 1.4 + rand() * 2.6,
      color: 'rgba(255,255,255,ALPHA)',
    });
  }
}

function refreshCounting(state) {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting.map((s) => s.id);
  state.countingText = result.team
    ? `Lying: ${result.team === 'cedar' ? 'Cedar' : 'Ember'} ×${result.points}`
    : 'House empty — first stone counts';
  return result;
}

function sceneAiming(state) {
  state.end = 2;
  state.endScores = [{ cedar: 1, ember: 0 }];
  state.totals = { cedar: 1, ember: 0 };
  state.hammer = 'cedar';
  state.currentTeam = 'cedar';
  state.thrown = { cedar: 2, ember: 3 };
  place(state, 'ember', 1036, 230, 0.4); // shot rock, just off the pin
  place(state, 'cedar', 1082, 272, 2.2);
  place(state, 'ember', 906, 228, 1.1); // guard to draw around
  place(state, 'cedar', 982, 306, 2.9);
  place(state, 'ember', 1112, 202, 0.9);
  state.trails.push(brushTrail({ x: 520, y: 352 }, { x: 760, y: 338 }, { x: 976, y: 302 }, 'cedar'));
  const stone = place(state, 'cedar', HACK_X, CENTER_Y, 0);
  stone.delivered = true;
  state.activeStone = stone;
  state.phase = 'aim';
  state.spin = -3;
  state.power = 48;
  state.aimAngle = 0.062;
  state.callout = { text: 'DRAW AROUND THE GUARD', sub: 'Curl −3 · draw weight · lying Ember ×1', color: '#ffd97a', born: state.time - 0.4, until: state.time + 30 };
  state.banner = 'Your throw — draw around the guard';
  state.bannerSub = 'Dotted line is the true path · hold to charge, release to deliver';
  refreshCounting(state);
}

function sceneSweeping(state) {
  state.end = 3;
  state.endScores = [
    { cedar: 1, ember: 0 },
    { cedar: 0, ember: 2 },
  ];
  state.totals = { cedar: 1, ember: 2 };
  state.hammer = 'cedar';
  state.currentTeam = 'cedar';
  state.thrown = { cedar: 3, ember: 3 };
  place(state, 'ember', 1044, 238, 0.3);
  place(state, 'cedar', 1090, 286, 2.4);
  place(state, 'ember', 912, 262, 1.4);
  place(state, 'cedar', 1002, 196, 2.0);
  const stone = place(state, 'cedar', 656, 292, 0.8);
  stone.delivered = true;
  stone.vx = 252;
  stone.vy = -22;
  stone.spin = 2;
  stone.moving = true;
  state.activeStone = stone;
  state.phase = 'sliding';
  state.sweep = 0.92;
  state.trails.push(brushTrail({ x: 330, y: 318 }, { x: 500, y: 332 }, { x: 650, y: 294 }, 'cedar'));
  iceSpray(state, 692, 288, 46, 5150);
  state.callout = { text: 'SWEEP!', sub: 'Hold the line to the pin', color: '#7fe8d8', born: state.time - 0.4, until: state.time + 30 };
  state.rings.push({ x: 692, y: 288, born: state.time - 0.16, strength: 0.7 });
  state.banner = 'Sweep! Hold the line to the pin';
  state.bannerSub = 'Sweeping carries the stone farther and straightens its curl';
  state.feedback = 'Sweeping — straighter & farther!';
  refreshCounting(state);
}

function sceneCrowdedHouse(state) {
  state.end = 4;
  state.endScores = [
    { cedar: 1, ember: 0 },
    { cedar: 0, ember: 2 },
    { cedar: 2, ember: 0 },
  ];
  state.totals = { cedar: 3, ember: 2 };
  state.hammer = 'cedar';
  state.currentTeam = 'cedar';
  state.thrown = { cedar: 5, ember: 6 };
  place(state, 'cedar', 1046, 244, 0.5); // shot rock
  place(state, 'cedar', 1076, 272, 2.1); // second counter
  place(state, 'ember', 1018, 282, 1.2);
  place(state, 'ember', 1098, 218, 0.8);
  place(state, 'ember', 986, 222, 2.7);
  place(state, 'cedar', 1128, 292, 1.9);
  place(state, 'ember', 902, 238, 0.2); // guards both ways
  place(state, 'cedar', 928, 292, 2.5);
  place(state, 'ember', 958, 318, 1.6);
  state.trails.push(brushTrail({ x: 470, y: 330 }, { x: 740, y: 322 }, { x: 1040, y: 252 }, 'cedar'));
  const stone = place(state, 'cedar', HACK_X, CENTER_Y, 0);
  stone.delivered = true;
  state.activeStone = stone;
  state.phase = 'aim';
  state.spin = 3;
  state.power = 46;
  state.aimAngle = -0.112;
  state.callout = { text: 'LAST STONE', sub: 'Hammer with Cedar · lying two', color: '#ffd97a', born: state.time - 0.4, until: state.time + 30 };
  state.banner = 'Last stone of the match — hammer with Cedar';
  state.bannerSub = 'Lying two — big curl around the guard to lie three';
  refreshCounting(state);
}

function sceneEndResult(state) {
  state.end = 3;
  state.endScores = [
    { cedar: 1, ember: 0 },
    { cedar: 0, ember: 2 },
    { cedar: 2, ember: 0 },
  ];
  state.totals = { cedar: 3, ember: 2 };
  state.hammer = 'ember'; // Cedar scored, so Ember takes the hammer
  state.currentTeam = 'cedar';
  state.thrown = { cedar: 6, ember: 6 };
  place(state, 'cedar', 1042, 240, 0.4);
  place(state, 'cedar', 1078, 268, 2.3);
  place(state, 'ember', 1012, 286, 1.1);
  place(state, 'ember', 1106, 214, 0.7);
  place(state, 'cedar', 972, 210, 2.8);
  place(state, 'ember', 914, 252, 1.5);
  state.trails.push(brushTrail({ x: 360, y: 368 }, { x: 700, y: 372 }, { x: 1036, y: 246 }, 'cedar'));
  const result = refreshCounting(state);
  state.endResult = result;
  state.phase = 'end-result';
  state.stats = {
    cedar: { takeouts: 3, doubles: 1, draws: 4, guards: 2 },
    ember: { takeouts: 2, doubles: 0, draws: 3, guards: 3 },
  };
  // Deterministic confetti over the house for the end-result frame.
  const confettiRand = seededRandom(31337);
  const confettiColors = ['rgba(55,200,180,ALPHA)', 'rgba(255,176,58,ALPHA)', 'rgba(228,87,46,ALPHA)', 'rgba(255,255,255,ALPHA)'];
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x: 880 + confettiRand() * 340,
      y: 110 + confettiRand() * 240,
      vx: 0, vy: 0,
      life: 1.6, maxLife: 1.8,
      size: 2 + confettiRand() * 3.4,
      color: confettiColors[i % confettiColors.length],
    });
  }
  state.banner = 'Cedar scores two in the third';
  state.bannerSub = 'Ember takes the hammer into the final end';
}

const SCENES = {
  1: sceneAiming,
  2: sceneSweeping,
  3: sceneCrowdedHouse,
  4: sceneEndResult,
};

// Returns true when a showcase scene was staged (the caller then freezes
// the simulation so the frame can be screenshotted exactly as composed).
export function applyShowcaseScene(state, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  state.time = 14.25;
  scene(state);
  state.feedbackUntil = state.time + 30;
  state.frozen = true;
  return true;
}
