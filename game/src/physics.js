// physics.js — stone sliding, rotation-driven curl, elastic collisions,
// sweeping effect, hog-line / free-guard-zone rules and end scoring.

import { SHEET } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0, turn: 0,
    angle: Math.random() * Math.PI * 2, spin: 0,
    moving: false, removed: false, touched: false, trail: [],
  };
}

export function resetStoneIds() { nextStoneId = 1; }

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

export function inHouse(s) { return distToButton(s) <= SHEET.houseR + SHEET.stoneR; }

// Free-guard zone: between hog line and the front of the house, outside rings.
export function inFreeGuardZone(s) {
  return s.x > SHEET.hogX && s.x < SHEET.houseX && !inHouse(s) &&
    Math.abs(s.y - SHEET.houseY) < SHEET.houseR + 30;
}

const BASE_FRICTION = 52;      // px/s^2 deceleration on clean ice
const CURL_ACCEL = 21;         // lateral accel from rotation at low speed

// One physics step for every stone. env: { ice, sweeping, onCollide(a,b,impact) }
export function stepStones(stones, dt, env) {
  const events = [];
  for (const s of stones) {
    if (s.removed) continue;
    const sp = speedOf(s);
    if (sp <= 0) { s.moving = false; continue; }
    s.moving = true;
    const isSwept = env.sweeping && s === env.activeStone;
    // Lane effect: frosty lane grabs, worn centre runs slick.
    let friction = BASE_FRICTION * env.ice.friction;
    const lane = s.y < SHEET.houseY - 55 ? -1 : s.y > SHEET.houseY + 55 ? 1 : 0;
    if (env.ice.frostLane !== 0 && lane === env.ice.frostLane) friction *= 1.35;
    if (env.ice.name === 'Worn centre track' && lane === 0) friction *= 0.88;
    if (isSwept) friction *= 0.82;                       // sweeping melts a film
    const decel = Math.min(sp, friction * dt);
    const ux = s.vx / sp, uy = s.vy / sp;
    s.vx -= ux * decel; s.vy -= uy * decel;
    // Curl: rotation bites harder as the stone slows (real curling behaviour).
    if (s.turn !== 0 && sp > 4) {
      const bite = Math.max(0, 1 - sp / 430);
      let curl = CURL_ACCEL * env.ice.curl * (0.25 + bite) * s.turn;
      if (isSwept) curl *= 0.42;                         // sweeping straightens
      s.vy += curl * dt;                                 // turn +1 curls down-sheet side
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt;
    if (speedOf(s) < 3.2) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  // Elastic stone-on-stone collisions (equal mass, slight energy loss).
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        const impulse = -along * 0.94;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.touched = b.touched = true;
        events.push({ type: 'collide', a, b, impact: Math.abs(along) });
      }
    }
  }
  // Out of play: past the back line or off the sheet sides.
  for (const s of stones) {
    if (s.removed) continue;
    if (s.x > SHEET.houseX + SHEET.houseR + 46 ||
        s.y < SHEET.y + 6 || s.y > SHEET.y + SHEET.h - 6 ||
        s.x < SHEET.x + 4) {
      if (speedOf(s) > 0 || s.x > SHEET.houseX + SHEET.houseR + 46) {
        s.removed = true; s.vx = 0; s.vy = 0; s.moving = false;
        events.push({ type: 'out', stone: s });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && speedOf(s) > 0);
}

// Simulate a delivery without rendering — the aim arc and AI both use this.
export function predictPath(stones, shot, ice) {
  const ghost = makeStone(shot.team, SHEET.hackX, SHEET.houseY);
  ghost.vx = shot.vx; ghost.vy = shot.vy; ghost.turn = shot.turn;
  const copies = stones.filter((s) => !s.removed).map((s) => ({ ...s, trail: [] }));
  const all = [...copies, ghost];
  const points = [];
  for (let t = 0; t < 14; t += 1 / 60) {
    stepStones(all, 1 / 60, { ice, sweeping: false, activeStone: null });
    if (t % 0.12 < 1 / 60) points.push({ x: ghost.x, y: ghost.y });
    if (!anyMoving(all)) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y, removed: ghost.removed } };
}

// Weight (release speed) needed to reach a distance on this ice, unswept.
export function weightForDistance(distance, ice) {
  return Math.sqrt(2 * BASE_FRICTION * ice.friction * Math.max(0, distance));
}

// Score an end: closest stone's team counts every stone closer than the
// opponent's best. Returns { team|null, points, counting:[stoneIds] }.
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inPlay.length) return { team: null, points: 0, counting: [] };
  const winner = inPlay[0].team;
  const counting = [];
  for (const s of inPlay) {
    if (s.team !== winner) break;
    counting.push(s.id);
  }
  return { team: winner, points: counting.length, counting };
}

// Hog-line rule: a stone that stops short of the hog line without touching
// another stone is removed.
export function hogLineViolation(stone) {
  return !stone.removed && !stone.touched && stone.x < SHEET.hogX;
}
