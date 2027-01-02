// ai-skip.js — rival skip brain: reads the house, picks one of the 6
// called shots (draw / guard / takeout / freeze / peel / raise), then
// solves aim + weight against the real physics predictor and adds
// difficulty-scaled error.

import { SHEET } from './config.js';
import { anyMoving, distToButton, inFreeGuardZone, inHouse, makeStone, predictPath, stepStones, weightForDistance } from './physics.js';

function gauss(rng) {
  let u = 0, v = 0;
  while (!u) u = rng();
  while (!v) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Solve a delivery that rests near (tx, ty): iterate the predictor,
// correcting the aim line for curl each pass.
export function solveDraw(stones, team, tx, ty, turn, ice, extraWeight = 0) {
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.houseY);
  let speed = weightForDistance(dist, ice) + extraWeight;
  let aimY = ty;
  let shot = null;
  for (let i = 0; i < 4; i++) {
    const ang = Math.atan2(aimY - SHEET.houseY, tx - SHEET.hackX);
    shot = { team, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, turn };
    const rest = predictPath([], shot, ice).rest;
    const errY = ty - rest.y;
    const errX = tx - rest.x;
    if (Math.abs(errY) < 2 && Math.abs(errX) < 4) break;
    aimY += errY * 0.9;
    speed += errX * 0.22;
  }
  return shot;
}

// Hit shots (takeout / peel / raise) share one solver: arrive at the
// target with `arrival` speed still on the stone, and correct the aim
// line by where the ghost actually crosses the target's x — correcting
// by the rest position instead misses laterally, because the curl bends
// the line back after the target.
function solveHit(team, target, turn, ice, arrival) {
  const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.houseY);
  const base = weightForDistance(dist, ice);
  const speed = Math.sqrt(base * base + arrival * arrival);
  let aimY = target.y;
  let shot = null;
  for (let i = 0; i < 5; i++) {
    const ang = Math.atan2(aimY - SHEET.houseY, target.x - SHEET.hackX);
    shot = { team, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, turn };
    const ghost = makeStone(team, SHEET.hackX, SHEET.houseY);
    ghost.vx = shot.vx; ghost.vy = shot.vy; ghost.turn = turn;
    let crossY = null, prev = { x: ghost.x, y: ghost.y };
    for (let t = 0; t < 14; t += 1 / 60) {
      stepStones([ghost], 1 / 60, { ice, sweeping: false, activeStone: null });
      if (prev.x < target.x && ghost.x >= target.x) {
        const u = (target.x - prev.x) / Math.max(1e-6, ghost.x - prev.x);
        crossY = prev.y + (ghost.y - prev.y) * u;
        break;
      }
      prev = { x: ghost.x, y: ghost.y };
      if (!anyMoving([ghost])) break;
    }
    if (crossY === null) break;
    const err = target.y - crossY;
    if (Math.abs(err) < 2) break;
    aimY += err * 0.9;
  }
  return shot;
}

export function solveTakeout(stones, team, target, turn, ice) {
  return solveHit(team, target, turn, ice, 165);
}

// Peel weight is heavier than takeout weight: the guard has to leave
// the sheet entirely, not just move into the house.
export function solvePeel(stones, team, target, turn, ice) {
  return solveHit(team, target, turn, ice, 235);
}

// Raise: arrive with just enough pace to bump your own stone forward
// into the house without blasting it through the back.
export function solveRaise(stones, team, target, turn, ice) {
  return solveHit(team, target, turn, ice, 88);
}

// ctx: { stones, team, ice, stoneIndex (0..15), hammer, rival, rng }
export function chooseShot(ctx) {
  const { stones, team, ice, stoneIndex, hammer, rival, rng } = ctx;
  const foe = team === 'you' ? 'rival' : 'you';
  const live = stones.filter((s) => !s.removed);
  const foeInHouse = live.filter((s) => s.team === foe && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const ownInHouse = live.filter((s) => s.team === team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const guards = live.filter((s) => s.x > SHEET.hogX && s.x < SHEET.houseX - 60);
  const foeGuards = live.filter((s) => s.team === foe && inFreeGuardZone(s))
    .sort((a, b) => Math.abs(a.y - SHEET.houseY) - Math.abs(b.y - SHEET.houseY));
  // Own stone parked just short of the rings: a raise can bump it in.
  const raiseTarget = live.filter((s) => s.team === team && !inHouse(s) &&
      s.x > SHEET.hogX && s.x < SHEET.houseX + 20 &&
      distToButton(s) < SHEET.houseR + 85)
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  const lastStone = stoneIndex >= 14;
  const turn = rng() < 0.5 ? 1 : -1;
  let kind, shot, label;

  const foeShot = foeInHouse[0];
  const ownShot = ownInHouse[0];
  const foeCounting = foeShot && (!ownShot || distToButton(foeShot) < distToButton(ownShot));

  if (foeCounting && stoneIndex >= 4 && rng() < 0.35 + rival.aggression * 0.6) {
    kind = 'takeout';
    shot = solveTakeout(stones, team, foeShot, turn, ice);
    label = 'calls the takeout';
  } else if (foeCounting && ownShot && distToButton(ownShot) < 70 && rng() < 0.4) {
    kind = 'freeze';
    const tx = foeShot.x - SHEET.stoneR * 2 - 2, ty = foeShot.y;
    shot = solveDraw(stones, team, tx, ty, turn, ice, 6);
    label = 'freezes onto shot stone';
  } else if (foeGuards.length && stoneIndex >= 5 && !lastStone &&
             rng() < 0.3 + rival.aggression * 0.55) {
    // Peel: once the free-guard zone opens up (after five stones), clear
    // the rival guard blocking the door — especially when we hold shot.
    kind = 'peel';
    shot = solvePeel(stones, team, foeGuards[0], turn, ice);
    label = 'peels the guard away';
  } else if (raiseTarget && stoneIndex >= 3 && rng() < 0.6) {
    kind = 'raise';
    shot = solveRaise(stones, team, raiseTarget, turn, ice);
    label = 'raises their own stone in';
  } else if (stoneIndex < 4 && guards.length < 2 && rng() < 0.65) {
    kind = 'guard';
    const ty = SHEET.houseY + (rng() < 0.5 ? -1 : 1) * (46 + rng() * 40);
    shot = solveDraw(stones, team, SHEET.houseX - SHEET.houseR - 52, ty, turn, ice);
    label = 'posts a guard';
  } else {
    kind = 'draw';
    // Draw to the button, or behind a guard if one is up.
    const guard = guards.find((g) => g.team === team);
    const tx = SHEET.houseX + (lastStone && hammer === team ? 0 : (rng() - 0.5) * 50);
    const ty = guard ? guard.y + (rng() - 0.5) * 24
                     : SHEET.houseY + (rng() - 0.5) * 56;
    shot = solveDraw(stones, team, tx, ty, turn, ice);
    label = lastStone ? 'draws for the end' : 'draws into the house';
  }

  // Difficulty error: weaker skips spray line and weight.
  const lineSigma = (1 - rival.skill) * 0.011;
  const weightSigma = (1 - rival.skill) * 0.04;
  const ang = Math.atan2(shot.vy, shot.vx) + gauss(rng) * lineSigma;
  const spd = Math.hypot(shot.vx, shot.vy) * (1 + gauss(rng) * weightSigma);
  shot.vx = Math.cos(ang) * spd;
  shot.vy = Math.sin(ang) * spd;
  return { ...shot, kind, label };
}
