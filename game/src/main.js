// Pinefall Curling Club — boot, input and the game loop. This module wires
// the match state (match.js), physics (physics.js), the Ember skip
// (ai-skip.js), rendering (renderer.js + hud.js) and sound (audio.js)
// together and drives the turn cycle: aim, charge, deliver, sweep, settle.

import { CENTER_Y, HACK_X, HOG_X, TEAMS, clamp, speedForPower } from './sheet-geometry.js';
import { anyMoving, markOutOfPlay, scoreEnd, simulateShot, stepPhysics, stoneSpeed } from './physics.js';
import {
  closeEnd,
  createMatch,
  describeShot,
  isLastStoneOfEnd,
  launchStone,
  prepareDelivery,
  restartMatch,
  settleDelivery,
  startNextEnd,
  stonesRemaining,
} from './match.js';
import { chooseAiShot } from './ai-skip.js';
import { createRenderer } from './renderer.js';
import { BUTTONS, drawHud, drawOverlays } from './hud.js';
import { createSoundKit } from './audio.js';
import { applyShowcaseScene } from './showcase-scenes.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const ctx = canvas.getContext('2d');
const sound = createSoundKit();
const state = createMatch();

const params = new URLSearchParams(window.location.search);
const showcase = applyShowcaseScene(state, params.get('shot'));

let aiShot = null;
let aiLaunchAt = 0;
let nextTurnAt = 0;
let launchedAt = 0;
let removedBefore = 0;
let scoreBefore = null;
let currentTrail = null;
let mouseHeld = false;
let spaceHeld = false;
let mouseEnergy = 0; // recent mouse movement, feeds sweeping
let lastMouse = null;

function setBanner(main, sub) {
  state.banner = main;
  state.bannerSub = sub;
  statusLine.textContent = `${main}. ${sub}`;
}

function callout(text, sub, color) {
  state.callout = { text, sub, color, born: state.time, until: state.time + 2.2 };
}

function spawnConfetti(x, y, count) {
  const colors = ['rgba(55,200,180,ALPHA)', 'rgba(255,176,58,ALPHA)', 'rgba(228,87,46,ALPHA)', 'rgba(255,255,255,ALPHA)'];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const v = 130 + Math.random() * 260;
    state.particles.push({
      x: x + (Math.random() - 0.5) * 120, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.9 + Math.random() * 0.9, maxLife: 1.8,
      size: 2 + Math.random() * 3.2,
      color: colors[i % colors.length],
    });
  }
}

function refreshCounting() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting.map((s) => s.id);
  state.countingText = result.team
    ? `Lying: ${TEAMS[result.team].name} ×${result.points}`
    : 'House empty — first stone counts';
  return result;
}

function startTurn() {
  aiShot = null;
  currentTrail = null;
  if (state.currentTeam === 'ember') {
    state.phase = 'ai-think';
    aiLaunchAt = state.time + 1.35;
    setBanner(
      isLastStoneOfEnd(state) ? 'Ember with the last stone' : 'Ember to throw',
      state.hammer === 'ember' ? 'Ember holds the hammer this end' : 'You hold the hammer — last stone is yours',
    );
  } else {
    prepareDelivery(state);
    state.phase = 'aim';
    const left = stonesRemaining(state, 'cedar');
    setBanner(
      isLastStoneOfEnd(state) ? 'Last stone — the hammer is yours' : `Your throw — ${left} Cedar stone${left === 1 ? '' : 's'} left`,
      'Aim with the mouse, Q/E for curl, hold to charge the weight',
    );
  }
  refreshCounting();
}

function beginDelivery(angle, speed, spin) {
  removedBefore = state.stones.filter((s) => s.removed).length;
  scoreBefore = scoreEnd(state.stones.filter((s) => s !== state.activeStone));
  currentTrail = { points: [{ x: HACK_X, y: CENTER_Y }], team: state.currentTeam, age: 0 };
  state.trails.push(currentTrail);
  launchStone(state, angle, speed, spin);
  launchedAt = state.time;
  sound.release();
}

function spawnChips(x, y, strength) {
  for (let i = 0; i < 6 + strength * 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 130 * strength;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 24,
      life: 0.35 + Math.random() * 0.4,
      maxLife: 0.75,
      size: 1.2 + Math.random() * 2.4,
      color: 'rgba(240,248,252,ALPHA)',
    });
  }
}

function spawnSweepSpray(stone) {
  const speed = stoneSpeed(stone);
  if (speed < 10) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  for (let i = 0; i < 3; i++) {
    const side = Math.random() > 0.5 ? 1 : -1;
    state.particles.push({
      x: stone.x + ux * 30 - uy * side * 14,
      y: stone.y + uy * 30 + ux * side * 14,
      vx: ux * 46 + (Math.random() - 0.5) * 70,
      vy: uy * 46 + (Math.random() - 0.5) * 70,
      life: 0.3 + Math.random() * 0.35,
      maxLife: 0.65,
      size: 1.3 + Math.random() * 2.6,
      color: 'rgba(255,255,255,ALPHA)',
    });
  }
}

function settle() {
  const stone = state.activeStone;
  markOutOfPlay(state.stones);
  // Hog-line rule: a delivered stone that stops short of the hog line
  // without touching anything is removed from play.
  let hogViolation = false;
  if (stone && !stone.removed && !stone.touched && stone.x < HOG_X) {
    stone.removed = true;
    hogViolation = true;
  }
  const removedCount = state.stones.filter((s) => s.removed).length - removedBefore;
  // Match stats and the big announcement for end-deciding shots.
  if (stone) {
    const stats = state.stats[stone.team];
    const after = scoreEnd(state.stones);
    if (removedCount >= 2) { stats.doubles += 1; stats.takeouts += removedCount; }
    else if (removedCount === 1 && stone.touched) stats.takeouts += 1;
    if (!stone.removed && after.counting.includes(stone)) stats.draws += 1;
    if (!stone.removed && !stone.touched && stone.x > 840 && stone.x < 955) stats.guards += 1;
    const name = TEAMS[stone.team].name;
    if (removedCount >= 2) callout('DOUBLE TAKEOUT!', `${name} clears ${removedCount} stones`, '#ffd97a');
    else if (removedCount === 1 && stone.touched) callout('TAKEOUT!', `${name} removes the shot rock`, TEAMS[stone.team].glow);
    else if (!stone.removed && after.counting.includes(stone) && after.team === stone.team && scoreBefore.team !== stone.team && after.points >= 2) {
      callout(`LYING ${after.points}!`, `${name} steals the count`, TEAMS[stone.team].glow);
    } else if (hogViolation) callout('HOG LINE!', 'Short stone removed', '#ff9d7a');
  }
  state.feedback = hogViolation
    ? 'Short of the hog line — stone removed'
    : describeShot(state, stone, scoreBefore, removedCount);
  state.feedbackUntil = state.time + 3.4;
  sound.stopSlide();
  refreshCounting();

  const outcome = settleDelivery(state);
  if (outcome === 'end') {
    const endOutcome = closeEnd(state);
    const r = state.endResult;
    if (endOutcome === 'match') {
      setBanner(
        state.winner === 'cedar' ? 'Cedar wins the match!' : 'Ember wins the match',
        `Final score Cedar ${state.totals.cedar} — ${state.totals.ember} Ember`,
      );
      sound.scoreChime(true);
      if (state.winner === 'cedar') spawnConfetti(1052, 248, 130);
    } else {
      setBanner(
        r.team ? `${TEAMS[r.team].name} scores ${r.points} in end ${state.end}` : `End ${state.end} blanked`,
        endOutcome === 'extra' ? 'Tied match — an extra end decides it' : `${TEAMS[state.hammer].name} takes the hammer`,
      );
      if (r.team) sound.scoreChime(r.points >= 3);
      if (r.team === 'cedar' && r.points >= 3) spawnConfetti(1052, 248, 90);
      else sound.blankEnd();
    }
    refreshCounting();
  } else {
    state.phase = 'between';
    nextTurnAt = state.time + 1.0;
  }
}

function advanceOverlay() {
  if (state.phase === 'end-result') {
    startNextEnd(state);
    startTurn();
    sound.click();
  } else if (state.phase === 'match-result') {
    restartMatch(state);
    startTurn();
    sound.click();
  }
}

function playerPreview() {
  if (!state.activeStone) return null;
  if (state.phase === 'aim' || state.phase === 'charging') {
    const power = state.phase === 'charging' ? state.power : state.power > 0 ? state.power : 46;
    return simulateShot(
      state.stones.filter((s) => s !== state.activeStone && !s.removed),
      { team: 'cedar', x: HACK_X, y: CENTER_Y, angle: state.aimAngle, speed: speedForPower(power), spin: state.spin },
      { recordPath: true },
    );
  }
  if (state.phase === 'ai-think' && aiShot && state.activeStone) {
    return simulateShot(
      state.stones.filter((s) => s !== state.activeStone && !s.removed),
      { team: 'ember', x: HACK_X, y: CENTER_Y, angle: aiShot.angle, speed: aiShot.speed, spin: aiShot.spin },
      { recordPath: true },
    );
  }
  return null;
}

function aiSweepTarget() {
  const stone = state.activeStone;
  if (!stone || !aiShot) return 0;
  const speed = stoneSpeed(stone);
  // Ember's sweepers work when the stone is dying short of its call, and
  // ease off on takeouts so the hit stays true.
  if (aiShot.kind === 'takeout') return speed < 130 && stone.x > 760 ? 0.55 : 0;
  if (stone.x > 500 && speed < 215 && speed > 24) return 0.85;
  return 0;
}

function update(dt) {
  state.time += dt;
  for (const trail of state.trails) trail.age += dt;
  state.trails = state.trails.filter((t) => t.age < 30);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy = p.vy * 0.92 + 26 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.rings = state.rings.filter((r) => state.time - r.born < 0.6);
  state.shake = Math.max(0, state.shake - dt * 3.2);
  mouseEnergy = Math.max(0, mouseEnergy - dt * 2.6);

  if (state.phase === 'charging') {
    state.power += state.chargeDirection * 58 * dt;
    if (state.power >= 100) {
      state.power = 100;
      state.chargeDirection = -1;
    } else if (state.power <= 2) {
      state.power = 2;
      state.chargeDirection = 1;
    }
  }

  if (state.phase === 'ai-think') {
    if (!aiShot && state.time >= aiLaunchAt - 0.55) {
      aiShot = chooseAiShot(state);
      state.lastCall = aiShot.label;
      prepareDelivery(state);
    }
    if (aiShot && state.time >= aiLaunchAt) {
      beginDelivery(aiShot.angle, aiShot.speed, aiShot.spin);
    }
  }

  if (state.phase === 'between' && state.time >= nextTurnAt) startTurn();

  if (state.phase === 'sliding') {
    const stone = state.activeStone;
    let sweepTarget = 0;
    if (state.currentTeam === 'cedar') {
      sweepTarget = clamp((mouseHeld || spaceHeld ? 0.85 : 0) + mouseEnergy * 0.55, 0, 1);
    } else {
      sweepTarget = aiSweepTarget();
    }
    state.sweep += (sweepTarget - state.sweep) * Math.min(1, dt * 9);

    const steps = Math.max(1, Math.round(dt / (1 / 180)));
    const stepDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      const events = stepPhysics(state.stones, stepDt, state.sweep);
      for (const event of events) {
        sound.clack(event.strength);
        spawnChips(event.x, event.y, event.strength);
        if (event.strength > 0.18) {
          state.rings.push({ x: event.x, y: event.y, born: state.time, strength: event.strength });
          state.shake = Math.min(1, state.shake + event.strength * 0.55);
        }
      }
      markOutOfPlay(state.stones);
    }
    if (stone && currentTrail && state.sweep > 0.18 && stoneSpeed(stone) > 14) {
      const last = currentTrail.points[currentTrail.points.length - 1];
      if (Math.hypot(stone.x - last.x, stone.y - last.y) > 13) {
        currentTrail.points.push({ x: stone.x, y: stone.y });
        currentTrail.age = 0;
      }
      spawnSweepSpray(stone);
    }
    if (stone) sound.setSlide(stoneSpeed(stone), state.sweep);
    if (state.time - launchedAt > 0.6 && !anyMoving(state.stones)) settle();
  }
}

// ---------- input ----------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 480,
  };
}

function buttonAt(point) {
  return BUTTONS.find(
    (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h,
  );
}

function handleButton(id) {
  sound.unlock();
  sound.click();
  if (id === 'help') state.helpOpen = !state.helpOpen;
  else if (id === 'sound') {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
  } else if (id === 'difficulty') {
    const order = ['rookie', 'club', 'championship'];
    state.difficulty = order[(order.indexOf(state.difficulty) + 1) % order.length];
    state.feedback = `Ember skip: ${{ rookie: 'Rookie — loose and learning', club: 'Club — a fair fight', championship: 'Championship — barely misses' }[state.difficulty]}`;
    state.feedbackUntil = state.time + 2.6;
  } else if (id === 'restart') {
    restartMatch(state);
    startTurn();
  } else if (id === 'curl-minus') state.spin = clamp(state.spin - 1, -3, 3);
  else if (id === 'curl-plus') state.spin = clamp(state.spin + 1, -3, 3);
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  if (lastMouse) {
    const moved = Math.hypot(point.x - lastMouse.x, point.y - lastMouse.y);
    mouseEnergy = clamp(mouseEnergy + moved / 260, 0, 1.2);
  }
  lastMouse = point;
  if (
    state.currentTeam === 'cedar' &&
    (state.phase === 'aim' || state.phase === 'charging') &&
    point.y < 432
  ) {
    state.aimAngle = clamp(
      Math.atan2(point.y - CENTER_Y, Math.max(240, point.x - HACK_X)),
      -0.15,
      0.15,
    );
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const point = canvasPoint(event);
  const button = buttonAt(point);
  if (button) {
    handleButton(button.id);
    return;
  }
  if (state.helpOpen) {
    state.helpOpen = false;
    return;
  }
  if (state.phase === 'end-result' || state.phase === 'match-result') {
    advanceOverlay();
    return;
  }
  mouseHeld = true;
  if (state.currentTeam === 'cedar' && state.phase === 'aim' && !state.paused) {
    state.phase = 'charging';
    state.power = 3;
    state.chargeDirection = 1;
  }
});

window.addEventListener('pointerup', () => {
  mouseHeld = false;
  if (state.phase === 'charging') {
    beginDelivery(state.aimAngle, speedForPower(state.power), state.spin);
  }
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (state.currentTeam === 'cedar' && (state.phase === 'aim' || state.phase === 'charging')) {
    state.spin = clamp(state.spin + (event.deltaY > 0 ? 1 : -1), -3, 3);
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' || key.startsWith('arrow')) event.preventDefault();
  if (event.repeat) return;
  sound.unlock();
  if (key === 'h') state.helpOpen = !state.helpOpen;
  else if (key === 'p') state.paused = !state.paused;
  else if (key === 'm') handleButton('sound');
  else if (key === 'r') handleButton('restart');
  else if (key === '1') state.difficulty = 'rookie';
  else if (key === '2') state.difficulty = 'club';
  else if (key === '3') state.difficulty = 'championship';
  else if (key === 'q') state.spin = clamp(state.spin - 1, -3, 3);
  else if (key === 'e') state.spin = clamp(state.spin + 1, -3, 3);
  else if (key === 'a' || key === 'arrowleft' || key === 'arrowup') {
    state.aimAngle = clamp(state.aimAngle - 0.004, -0.15, 0.15);
  } else if (key === 'd' || key === 'arrowright' || key === 'arrowdown') {
    state.aimAngle = clamp(state.aimAngle + 0.004, -0.15, 0.15);
  } else if (key === ' ' || key === 'enter') {
    spaceHeld = true;
    if (state.phase === 'end-result' || state.phase === 'match-result') advanceOverlay();
    else if (state.currentTeam === 'cedar' && state.phase === 'aim' && !state.paused && !state.helpOpen) {
      state.phase = 'charging';
      state.power = 3;
      state.chargeDirection = 1;
    }
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    spaceHeld = false;
    if (state.phase === 'charging') {
      beginDelivery(state.aimAngle, speedForPower(state.power), state.spin);
    }
  }
});

// ---------- loop ----------

if (!showcase) startTurn();
else refreshCounting();

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!showcase && !state.paused && !state.helpOpen) update(dt);
  ctx.save();
  if (state.shake > 0.01) {
    const amp = state.shake * 5;
    ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
  }
  renderer.draw(state, playerPreview());
  drawHud(ctx, state);
  drawOverlays(ctx, state);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
