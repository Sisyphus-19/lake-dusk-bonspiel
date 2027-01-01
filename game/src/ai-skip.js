// ai-skip.js — rival skip brain: reads the house, picks draw / guard /
// takeout / freeze, then solves aim + weight against the real physics
// predictor and adds difficulty-scaled error.

import { SHEET } from './config.js';
import { distToButton, inHouse, predictPath, weightForDistance } from './physics.js';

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

export function solveTakeout(stones, team, target, turn, ice) {
  const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.houseY);
  // Arrive with hitting speed still on the stone.
  const base = weightForDistance(dist, ice);
  const speed = Math.sqrt(base * base + 165 * 165);
  let aimY = target.y;
  let shot = null;
  for (let i = 0; i < 4; i++) {
    const ang = Math.atan2(aimY - SHEET.houseY, target.x - SHEET.hackX);
    shot = { team, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, turn };
    const rest = predictPath([], shot, ice).rest;
    // Where would the ghost cross the target's x? Approximate with rest drift.
    const drift = rest.y - target.y;
    if (Math.abs(drift) < 3) break;
    aimY -= drift * 0.55;
  }
  return shot;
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
