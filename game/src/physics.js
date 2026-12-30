// Stone physics: pebbled-ice friction, curl that grows as a stone slows,
// sweeping that stretches and straightens the line, and elastic stone-on-
// stone collisions. Pure functions over plain stone objects, so the same
// code drives the live game, the aim preview, the AI's shot search and the
// offline sanity checks. No DOM in here.

import { CENTER_Y, HOUSE_R, HOUSE_X, STONE_R, clamp, distanceToPin } from './sheet-geometry.js';

export const FRICTION = 78; // px/s^2 of deceleration on unswept ice
export const SWEPT_FRICTION = 0.85; // sweeping multiplies friction by this
export const SWEPT_CURL = 0.45; // ...and curl by this: swept stones run straighter
export const CURL_STRENGTH = 7.6; // lateral accel per unit of spin, scaled by slowness
export const RESTITUTION = 0.92; // granite on granite: lively, not perfect
export const STOP_SPEED = 5; // below this a stone is at rest

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -3..3, sign picks the curl direction, size the amount
    angle: 0, // handle orientation, rotates with spin
    moving: false,
    delivered: false, // the stone currently being thrown
    touched: false, // has made contact during this delivery
    removed: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && stoneSpeed(s) > STOP_SPEED);
}

// Advance every stone by dt seconds. `sweep` is 0..1 for the delivered
// stone only (the sweepers work on their own stone). Returns collision
// events [{x, y, strength, a, b}] for sound and ice chips.
export function stepPhysics(stones, dt, sweep = 0) {
  const events = [];
  const live = stones.filter((s) => !s.removed);
  for (const stone of live) {
    const speed = stoneSpeed(stone);
    if (speed <= 0) continue;
    const swept = stone.delivered ? clamp(sweep, 0, 1) : 0;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Curl: lateral acceleration perpendicular to travel. It bites harder
    // as the stone slows, which is why a draw bends late and a takeout
    // barely bends at all. Positive spin curls toward the bottom of the
    // sheet on a left-to-right delivery.
    const slowness = 130 / (speed + 80);
    const curlAccel =
      stone.spin * CURL_STRENGTH * slowness * (1 - swept * (1 - SWEPT_CURL));
    stone.vx += -uy * curlAccel * dt;
    stone.vy += ux * curlAccel * dt;

    // Friction opposes travel; sweeping melts a film of water ahead of the
    // stone, so it glides farther.
    const friction = FRICTION * (1 - swept * (1 - SWEPT_FRICTION));
    const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
    if (newSpeed <= STOP_SPEED && speed <= STOP_SPEED + friction * dt) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    } else {
      const scale = newSpeed / stoneSpeed(stone);
      stone.vx *= scale;
      stone.vy *= scale;
      stone.moving = true;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 0.55 * Math.min(1, speed / 160);
  }

  // Stone-on-stone: equal masses, so the normal components of velocity are
  // exchanged (scaled by restitution) and the tangential parts ride through.
  // That is what makes a dead-on hit stop the shooter and send the target
  // straight on, while a thin clip deflects both.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones so they never stick or tunnel.
      const push = (minDist - dist) / 2 + 0.01;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const aNormal = a.vx * nx + a.vy * ny;
      const bNormal = b.vx * nx + b.vy * ny;
      const closing = aNormal - bNormal;
      if (closing <= 0) continue;
      const impulse = ((1 + RESTITUTION) / 2) * closing;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // A struck stone picks up a whisper of the shooter's rotation.
      b.spin = clamp(b.spin + a.spin * 0.18, -3, 3);
      a.spin *= 0.82;
      a.touched = true;
      b.touched = true;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = true;
      events.push({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        strength: clamp(closing / 420, 0.08, 1),
        a,
        b,
      });
    }
  }
  return events;
}

// Stones that have left play: over the back line, off either side, or
// knocked so far back toward the hack that they can never matter again.
export function markOutOfPlay(stones) {
  const removedNow = [];
  for (const stone of stones) {
    if (stone.removed) continue;
    if (stone.x > 780) stone.inPlay = true; // has reached the playing end
    const out =
      stone.x > HOUSE_X + HOUSE_R + STONE_R + 34 ||
      stone.y < CENTER_Y - 176 ||
      stone.y > CENTER_Y + 176 ||
      (stone.inPlay && stone.x < 700); // knocked back toward the hack
    if (out) {
      stone.removed = true;
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      removedNow.push(stone);
    }
  }
  return removedNow;
}

// Real curling scoring: only the team with the stone closest to the pin
// scores, one point for each of its stones closer than the opponent's best.
// A stone counts if any part of it touches the outer ring.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.removed && distanceToPin(s) <= HOUSE_R + STONE_R * 0.55)
    .map((s) => ({ stone: s, dist: distanceToPin(s) }))
    .sort((p, q) => p.dist - q.dist);
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const scoringTeam = inHouse[0].stone.team;
  const counting = [];
  for (const entry of inHouse) {
    if (entry.stone.team !== scoringTeam) break;
    counting.push(entry.stone);
  }
  return { team: scoringTeam, points: counting.length, counting };
}

// Simulate a whole delivery on cloned stones and report where everything
// ends up. Used for the dotted aim preview and by the AI skip to search
// angle / weight / curl combinations before committing to a call.
export function simulateShot(stones, shot, options = {}) {
  const dt = options.dt ?? 1 / 60;
  const maxTime = options.maxTime ?? 14;
  const sweep = options.sweep ?? 0;
  const sim = cloneStones(stones.filter((s) => !s.removed));
  const thrown = makeStone(shot.team, shot.x, shot.y);
  thrown.vx = Math.cos(shot.angle) * shot.speed;
  thrown.vy = Math.sin(shot.angle) * shot.speed;
  thrown.spin = shot.spin;
  thrown.delivered = true;
  thrown.moving = true;
  sim.push(thrown);
  const path = options.recordPath ? [{ x: thrown.x, y: thrown.y }] : null;
  let contacts = 0;
  let time = 0;
  let stillFor = 0;
  while (time < maxTime) {
    const events = stepPhysics(sim, dt, sweep);
    contacts += events.length;
    markOutOfPlay(sim);
    time += dt;
    if (path && Math.round(time / dt) % 4 === 0) path.push({ x: thrown.x, y: thrown.y });
    if (!anyMoving(sim)) {
      stillFor += dt;
      if (stillFor > 0.05) break;
    }
  }
  return { stones: sim, thrown, path, contacts, time };
}
