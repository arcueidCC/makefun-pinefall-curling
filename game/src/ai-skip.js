// The Ember skip: reads the house, calls a shot the way a club skip would
// (draw, guard, freeze or takeout), then searches angle / weight / curl
// with the real physics to find the delivery that best plays the call.
// A little human error is added at the end, so good shots are likely but
// never guaranteed — and the player can always answer back.

import { CENTER_Y, HACK_X, HOUSE_R, HOUSE_X, clamp, distanceToPin } from './sheet-geometry.js';
import { scoreEnd, simulateShot } from './physics.js';

const AI_TEAM = 'ember';
const PLAYER_TEAM = 'cedar';

// How good is this resting position for Ember? Counting stones dominate,
// then closeness to the pin, then guards that protect a counting stone,
// with a penalty for leaving Cedar a wide-open hit.
export function evaluatePosition(stones, context = {}) {
  const live = stones.filter((s) => !s.removed);
  const result = scoreEnd(live);
  let value = 0;
  if (result.team === AI_TEAM) value += 3.2 * result.points;
  if (result.team === PLAYER_TEAM) value -= 3.2 * result.points;

  for (const stone of live) {
    const dist = distanceToPin(stone);
    const closeness = Math.max(0, 1 - dist / (HOUSE_R + 60));
    if (stone.team === AI_TEAM) value += closeness * 0.9;
    else value -= closeness * 0.9;
    // A guard in front of the house is worth more when Ember is counting.
    const isGuard = stone.x > 845 && stone.x < 955 && Math.abs(stone.y - CENTER_Y) < 95;
    if (isGuard) {
      const guardValue = result.team === AI_TEAM ? 0.55 : 0.22;
      value += stone.team === AI_TEAM ? guardValue : -guardValue;
    }
  }
  // Last-stone context: with the hammer, a blank-ish house is fine; without
  // it, Ember must force something before Cedar's final stone.
  if (context.emberHasHammer && result.team !== PLAYER_TEAM) value += 0.35;
  if (!context.emberHasHammer && context.stonesLeft <= 1 && result.team !== AI_TEAM) value -= 0.6;
  return value;
}

// Decide the call from the state of the house, before searching deliveries.
export function callShot(state) {
  const live = state.stones.filter((s) => !s.removed && !s.delivered);
  const result = scoreEnd(live);
  const cedarBest = live
    .filter((s) => s.team === PLAYER_TEAM)
    .sort((a, b) => distanceToPin(a) - distanceToPin(b))[0];
  const emberStonesLeft = 6 - state.thrown.ember;
  const cedarCounting = result.team === PLAYER_TEAM;

  if (cedarCounting && cedarBest && distanceToPin(cedarBest) < HOUSE_R) {
    // Cedar is lying shot rock: hit it, unless it is buried behind a guard
    // with only a couple of stones left — then draw around instead.
    const buried = live.some(
      (s) => s.x > 845 && s.x < cedarBest.x - 40 && Math.abs(s.y - cedarBest.y) < 34,
    );
    if (!buried || emberStonesLeft > 2) {
      return { kind: 'takeout', label: 'Ember calls a takeout', target: cedarBest };
    }
    return { kind: 'draw', label: 'Ember draws around the guard', target: null };
  }
  if (result.team === AI_TEAM && result.points >= 1 && emberStonesLeft > 1) {
    const guarded = live.some(
      (s) => s.team === AI_TEAM && s.x > 845 && s.x < 955 && Math.abs(s.y - CENTER_Y) < 80,
    );
    if (!guarded) return { kind: 'guard', label: 'Ember sets a guard', target: null };
    return { kind: 'draw', label: 'Ember draws in behind the guard', target: null };
  }
  if (live.length === 0) return { kind: 'guard', label: 'Ember opens with a guard', target: null };
  return { kind: 'draw', label: 'Ember draws to the pin', target: null };
}

// Search deliveries for the called shot. Candidates are simulated with the
// same physics the player faces; the winner gets a nudge of human error.
export function chooseAiShot(state, random = Math.random) {
  const call = callShot(state);
  const context = {
    emberHasHammer: state.hammer === AI_TEAM,
    stonesLeft: 6 - state.thrown.ember,
  };
  const resting = state.stones.filter((s) => !s.removed && !s.delivered);

  // Aim points and weight bands per call. Angles are derived from the aim
  // point so the search covers the line a skip would actually pick.
  let aimPoints;
  let speeds;
  if (call.kind === 'takeout' && call.target) {
    aimPoints = [call.target];
    speeds = [505, 545, 585, 625];
  } else if (call.kind === 'guard') {
    aimPoints = [
      { x: 905, y: CENTER_Y - 18 },
      { x: 918, y: CENTER_Y + 22 },
      { x: 892, y: CENTER_Y },
    ];
    speeds = [330, 342, 354];
  } else {
    aimPoints = [
      { x: HOUSE_X, y: CENTER_Y },
      { x: HOUSE_X - 26, y: CENTER_Y - 30 },
      { x: HOUSE_X - 14, y: CENTER_Y + 34 },
      { x: HOUSE_X + 30, y: CENTER_Y + 8 },
    ];
    speeds = [362, 375, 388];
  }

  let best = null;
  for (const aim of aimPoints) {
    const baseAngle = Math.atan2(aim.y - CENTER_Y, aim.x - HACK_X);
    for (const spin of [-2, -1, 1, 2]) {
      // Start the line wide of the target by roughly the expected curl,
      // then search around that line.
      const curlOffset = spin * 0.021 * (call.kind === 'takeout' ? 0.35 : 1);
      for (const angleStep of [-0.012, -0.006, 0, 0.006, 0.012]) {
        for (const speed of speeds) {
          const angle = baseAngle - curlOffset + angleStep;
          const sim = simulateShot(
            resting,
            { team: AI_TEAM, x: HACK_X, y: CENTER_Y, angle, speed, spin },
            { dt: 1 / 60 },
          );
          let value = evaluatePosition(sim.stones, context);
          if (call.kind === 'takeout' && sim.contacts === 0) value -= 1.4;
          if (sim.thrown.removed) value -= 0.8;
          if (!best || value > best.value) best = { angle, speed, spin, value };
        }
      }
    }
  }

  // Human error: club-level, tighter on takeouts, looser on draws. This is
  // what keeps the match winnable and every end a story. The difficulty
  // setting scales it: a rookie skip sprays stones, a championship skip
  // barely misses.
  const difficultyScale = { rookie: 1.9, club: 1, championship: 0.42 }[state.difficulty] ?? 1;
  const errorScale = (call.kind === 'takeout' ? 0.7 : 1) * difficultyScale;
  const gaussian = () => (random() + random() + random() - 1.5) / 1.5;
  best.angle += gaussian() * 0.0075 * errorScale;
  best.speed += gaussian() * 11 * errorScale;
  best.speed = clamp(best.speed, 300, 680);
  return { ...best, kind: call.kind, label: call.label };
}
