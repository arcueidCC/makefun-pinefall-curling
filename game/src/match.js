// Match flow: ends, alternating throws, the hammer, scoring and the
// winner. The player skips Cedar (teal handles); the AI skips Ember.
// This module owns the state object every other module reads, but it does
// not draw or listen — main.js drives it.

import { HACK_X, CENTER_Y, MATCH, otherTeam } from './sheet-geometry.js';
import { makeStone, scoreEnd } from './physics.js';

export function createMatch() {
  return {
    phase: 'aim', // aim | charging | sliding | ai-think | end-result | match-result
    end: 1,
    extraEnd: false,
    hammer: 'cedar', // Cedar opens with last stone; Ember throws first
    currentTeam: 'ember',
    thrown: { cedar: 0, ember: 0 },
    endScores: [], // [{cedar, ember}] per finished end, in order
    totals: { cedar: 0, ember: 0 },
    stones: [],
    activeStone: null,
    aimAngle: 0,
    spin: 2, // chosen curl for the next delivery, -3..3
    power: 0, // charge meter, 0..100
    chargeDirection: 1,
    sweep: 0, // current sweeping intensity 0..1
    trails: [], // brush trails: [{points: [{x,y}], team, age}]
    particles: [],
    banner: 'Ember to throw — you hold the hammer',
    bannerSub: 'Watch the line, then answer with your first stone',
    feedback: '',
    feedbackUntil: 0,
    lastCall: '', // the AI skip's announced shot, e.g. "Ember calls a takeout"
    endResult: null, // {team, points, counting} while the end banner shows
    winner: null,
    difficulty: 'club', // rookie | club | championship — Ember's error scale
    callout: null, // {text, sub, color, until} big centre-sheet announcement
    rings: [], // expanding impact rings [{x, y, born, strength}]
    shake: 0, // screen-shake energy, decays in main.js
    stats: {
      cedar: { takeouts: 0, draws: 0, guards: 0, doubles: 0 },
      ember: { takeouts: 0, draws: 0, guards: 0, doubles: 0 },
    },
    time: 0,
    paused: false,
    helpOpen: false,
    muted: false,
    shotCount: 0,
  };
}

export function stonesRemaining(state, team) {
  return MATCH.stonesPerTeam - state.thrown[team];
}

export function isPlayerTurn(state) {
  return state.currentTeam === 'cedar';
}

export function isLastStoneOfEnd(state) {
  return (
    state.thrown.cedar + state.thrown.ember ===
    MATCH.stonesPerTeam * 2 - 1
  );
}

// Put a fresh stone in the hack for whoever throws next.
export function prepareDelivery(state) {
  const stone = makeStone(state.currentTeam, HACK_X, CENTER_Y);
  stone.delivered = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.aimAngle = 0;
  state.power = 0;
  state.sweep = 0;
  return stone;
}

// Launch the prepared stone. angle is radians from the centre line,
// speed is px/s, spin is -3..3.
export function launchStone(state, angle, speed, spin) {
  const stone = state.activeStone;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.touched = false;
  state.thrown[state.currentTeam] += 1;
  state.shotCount += 1;
  state.phase = 'sliding';
  return stone;
}

// After a delivery settles: hand over to the other skip, or close the end.
// Returns 'next' | 'end' so main.js can announce and schedule what follows.
export function settleDelivery(state) {
  if (state.activeStone) state.activeStone.delivered = false;
  state.activeStone = null;
  state.sweep = 0;
  const thrownTotal = state.thrown.cedar + state.thrown.ember;
  if (thrownTotal >= MATCH.stonesPerTeam * 2) return 'end';
  state.currentTeam = otherTeam(state.currentTeam);
  return 'next';
}

// Score the finished end, move the hammer to the team that did not score
// (a blank end keeps the hammer where it is), and decide whether the match
// is over. A tie after regulation goes to an extra end.
export function closeEnd(state) {
  const result = scoreEnd(state.stones);
  const line = { cedar: 0, ember: 0 };
  if (result.team) {
    line[result.team] = result.points;
    state.totals[result.team] += result.points;
    state.hammer = otherTeam(result.team);
  }
  state.endScores.push(line);
  state.endResult = result;

  const regulationDone = state.end >= MATCH.ends;
  if (regulationDone && state.totals.cedar !== state.totals.ember) {
    state.winner = state.totals.cedar > state.totals.ember ? 'cedar' : 'ember';
    state.phase = 'match-result';
    return 'match';
  }
  state.phase = 'end-result';
  return regulationDone ? 'extra' : 'next-end';
}

// Clear the sheet and set up the following end. The team without the
// hammer throws first, so the hammer team keeps last-stone advantage.
export function startNextEnd(state) {
  state.end += 1;
  state.extraEnd = state.end > MATCH.ends;
  state.stones = [];
  state.trails = [];
  state.particles = [];
  state.thrown = { cedar: 0, ember: 0 };
  state.currentTeam = otherTeam(state.hammer);
  state.endResult = null;
  state.phase = 'aim';
}

export function restartMatch(state) {
  const fresh = createMatch();
  fresh.muted = state.muted;
  fresh.difficulty = state.difficulty;
  Object.assign(state, fresh);
  return state;
}

// A short, skip-like verdict on the stone that just came to rest, shown
// under the sheet. `before` is the scoreEnd() snapshot from before the
// delivery, so takeouts and steals can be named as they happen.
export function describeShot(state, stone, before, removedCount) {
  const after = scoreEnd(state.stones);
  const teamName = stone.team === 'cedar' ? 'Cedar' : 'Ember';
  if (stone.removed && removedCount > 1) return `${teamName} cleans house — ${removedCount} stones gone`;
  if (removedCount >= 2) return `Double takeout! ${removedCount} stones cleared`;
  if (removedCount === 1 && stone.touched) return `${teamName} takeout — one stone removed`;
  if (stone.removed) return `${teamName} stone slides through and out`;
  const countingNow = after.counting.includes(stone);
  if (countingNow && after.team === stone.team && before.team !== stone.team) {
    return `${teamName} steals the count — lying ${after.points}`;
  }
  if (countingNow) return `${teamName} lying ${after.points} in the house`;
  if (stone.touched) return `${teamName} nudges the pack — nothing counting yet`;
  const dist = Math.hypot(stone.x - 1052, stone.y - CENTER_Y);
  if (dist < 150) return `${teamName} draws in close to the pin`;
  if (stone.x > 840 && stone.x < 950) return `${teamName} sets a guard out front`;
  return `${teamName} stone comes to rest`;
}
