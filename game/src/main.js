// main.js — Lake Dusk Bonspiel game state and flow: 8-end match, hammer
// rule, called shots, sweeping stamina, rival ladder, replay, input,
// deterministic screenshot states and test hooks.

import { VIEW, SHEET, CALLED_SHOTS, RIVALS, ICE_CONDITIONS, MATCH } from './config.js';
import {
  makeStone, stepStones, anyMoving, predictPath, weightForDistance,
  scoreEnd, hogLineViolation, inHouse, inFreeGuardZone, distToButton, speedOf,
} from './physics.js';
import { chooseShot, solveDraw, solvePeel, solveRaise, solveTakeout } from './ai-skip.js';
import { createFeats, unlockFeat } from './feats.js';
import { makeCommentary, say, shotLine, endLine, ruleLine } from './commentary.js';
import { drawScene, BUTTONS, CALLED_RECTS, RIVAL_RECTS } from './render-sheet.js';
import { unlockAudio, setSlideSound, stoneClack, scoreChime, calledShotFanfare, uiClick } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function freshStats() {
  return Object.fromEntries(CALLED_SHOTS.map((s) => [s.id, { made: 0, att: 0 }]));
}

const state = {
  mode: 'aim', overlay: null, frozen: false, frozenTime: 12.5,
  stones: [], activeStone: null, counting: [],
  end: 1, score: { you: 0, rival: 0 }, endScores: [],
  hammer: 'rival', turnTeam: 'you', stoneIndex: 0,
  stonesLeft: { you: 8, rival: 8 },
  calledShot: 'draw', calledMade: 0, calledAtt: 0,
  stats: freshStats(),
  feats: createFeats(), maxDeficit: 0,
  bestDrawCm: null,
  aim: { x: SHEET.houseX, y: SHEET.houseY - 40, speed: 262, turn: 1 },
  prediction: null, aimDirty: true,
  sweeping: false, stamina: 1, brushTrail: [],
  particles: [], popups: [], banner: null, bannerTimer: 0,
  ice: ICE_CONDITIONS[0], iceIndex: 0, rival: RIVALS[0], rivalIndex: 0,
  unlocked: 0, wins: RIVALS.map(() => false), dialogue: '',
  commentary: makeCommentary(),
  zoom: 1, speedMul: 1, instant: false,
  aiTimer: 0, endTimer: 0, matchWon: false,
  lastPath: null, replayGhost: null, replayIndex: 0,
  rng: mulberry(20261228),
};
let snapshot = null;       // stone layout before the current delivery (FGZ rule)
let shotContext = null;    // what was called / who threw, for evaluation
let clackCooldown = 0;

function setBanner(main, sub, seconds = 2.4) {
  state.banner = { text: main, sub };
  state.bannerTimer = seconds;
}
function popup(x, y, text, color = '#ffd23e', size = 30) {
  state.popups.push({ x, y, text, color, size, life: 1.6 });
}
// Award a feat once, with a visible celebration on the sheet.
function awardFeat(id) {
  const def = unlockFeat(state.feats, id);
  if (def) popup(560, 592, `★ FEAT: ${def.name}`, '#ffd23e', 24);
  return def;
}
function spray(x, y, n, spread = 90) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: (Math.random() - 0.5) * spread, vy: (Math.random() - 0.5) * spread - 20,
      r: 1.5 + Math.random() * 3, life: 0.5 + Math.random() * 0.7,
    });
  }
}

// ---------- match flow ----------
function startMatch(rivalIndex) {
  state.rivalIndex = rivalIndex;
  state.rival = RIVALS[rivalIndex];
  state.score = { you: 0, rival: 0 };
  state.endScores = [];
  state.end = 1;
  state.hammer = 'rival';           // rival has last stone in end 1
  state.stats = freshStats();
  state.calledMade = 0; state.calledAtt = 0; state.bestDrawCm = null;
  state.maxDeficit = 0;   // feats persist across the ladder climb
  state.overlay = null; state.matchWon = false; state.stamina = 1;
  state.dialogue = state.rival.intro;
  say(state.commentary, `${state.rival.name} ${state.rival.title} — 8 ends, last light. You throw first.`);
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.activeStone = null;
  state.counting = [];
  state.stoneIndex = 0;
  state.brushTrail = [];
  state.iceIndex = (state.end - 1) % ICE_CONDITIONS.length;
  state.ice = ICE_CONDITIONS[state.iceIndex];
  state.turnTeam = state.hammer === 'you' ? 'rival' : 'you'; // non-hammer throws first
  updateStonesLeft();
  setBanner(state.end > MATCH.ends ? 'EXTRA END' : `END ${state.end} OF ${MATCH.ends}`,
    `Hammer: ${state.hammer === 'you' ? 'YOU' : state.rival.name} · Ice: ${state.ice.name}`, 2.2);
  nextTurn();
}

function updateStonesLeft() {
  const thrownYou = Math.ceil(state.stoneIndex / 2) + (state.turnTeam === 'rival' && state.stoneIndex % 2 ? 0 : 0);
  // Count directly from the order: first thrower is the non-hammer team.
  const first = state.hammer === 'you' ? 'rival' : 'you';
  let you = 0, rival = 0;
  for (let i = 0; i < state.stoneIndex; i++) {
    if ((i % 2 === 0) === (first === 'you')) you++; else rival++;
  }
  void thrownYou;
  state.stonesLeft = { you: MATCH.stonesPerTeam - you, rival: MATCH.stonesPerTeam - rival };
}

function nextTurn() {
  updateStonesLeft();
  if (state.stoneIndex >= MATCH.stonesPerTeam * 2) { finishEnd(); return; }
  if (state.turnTeam === 'you') {
    state.mode = 'aim';
    setAimForCalledShot();
  } else {
    state.mode = 'aiThink';
    state.aiTimer = state.instant ? 0 : 0.85;
  }
}

function setAimForCalledShot() {
  const id = state.calledShot;
  const turn = state.aim.turn;
  let shot = null, tx = SHEET.houseX;
  if (id === 'guard') {
    tx = SHEET.houseX - SHEET.houseR - 52;
    shot = solveDraw(state.stones, 'you', tx, SHEET.houseY - 62, turn, state.ice);
  } else if (id === 'takeout') {
    const target = state.stones.filter((s) => !s.removed && s.team === 'rival')
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    if (target) { tx = target.x; shot = solveTakeout(state.stones, 'you', target, turn, state.ice); }
    else shot = solveDraw(state.stones, 'you', SHEET.houseX, SHEET.houseY, turn, state.ice, 110);
  } else if (id === 'freeze') {
    const target = state.stones.filter((s) => !s.removed && s.team === 'rival' && inHouse(s))
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    tx = target ? target.x - 32 : SHEET.houseX - 32;
    shot = solveDraw(state.stones, 'you', tx, target ? target.y : SHEET.houseY, turn, state.ice, 6);
  } else if (id === 'peel') {
    // Aim heavy at the rival guard nearest the centre line.
    const target = state.stones.filter((s) => !s.removed && s.team === 'rival' && inFreeGuardZone(s))
      .sort((a, b) => Math.abs(a.y - SHEET.houseY) - Math.abs(b.y - SHEET.houseY))[0];
    if (target) { tx = target.x; shot = solvePeel(state.stones, 'you', target, turn, state.ice); }
    else {
      tx = SHEET.houseX - SHEET.houseR - 52;
      shot = solveDraw(state.stones, 'you', tx, SHEET.houseY, turn, state.ice, 120);
    }
  } else if (id === 'raise') {
    // Aim soft at your own stone nearest the house to bump it in.
    const target = state.stones.filter((s) => !s.removed && s.team === 'you' && !inHouse(s))
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    if (target) { tx = target.x; shot = solveRaise(state.stones, 'you', target, turn, state.ice); }
    else shot = solveDraw(state.stones, 'you', SHEET.houseX, SHEET.houseY, turn, state.ice);
  } else {
    shot = solveDraw(state.stones, 'you', SHEET.houseX, SHEET.houseY, turn, state.ice);
  }
  // Aim point sits on the solved release line, so the predicted arc
  // rests where the called shot says it should.
  state.aim.x = tx;
  state.aim.y = SHEET.houseY + (shot.vy / shot.vx) * (tx - SHEET.hackX);
  state.aim.speed = Math.hypot(shot.vx, shot.vy);
  state.aimDirty = true;
}

function refreshPrediction() {
  if (!state.aimDirty) return;
  state.aimDirty = false;
  const ang = Math.atan2(state.aim.y - SHEET.houseY, state.aim.x - SHEET.hackX);
  state.prediction = predictPath(state.stones, {
    team: 'you', vx: Math.cos(ang) * state.aim.speed,
    vy: Math.sin(ang) * state.aim.speed, turn: state.aim.turn,
  }, state.ice);
}

function deliver(team, shot, kind) {
  snapshot = state.stones.map((s) => ({ ...s }));
  const rivalLiveBefore = state.stones.filter((s) => !s.removed && s.team !== team).map((s) => s.id);
  // For peel / raise judging: which rival guards stood in the zone, and
  // where your own stones sat before the delivery.
  const rivalGuardIdsBefore = state.stones
    .filter((s) => !s.removed && s.team !== team && inFreeGuardZone(s)).map((s) => s.id);
  const ownBefore = state.stones.filter((s) => !s.removed && s.team === team)
    .map((s) => ({ id: s.id, dist: distToButton(s), inHouse: inHouse(s) }));
  const stone = makeStone(team, SHEET.hackX, SHEET.houseY);
  stone.vx = shot.vx; stone.vy = shot.vy; stone.turn = shot.turn;
  stone.spin = shot.turn * 1.4;
  stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.brushTrail = [];
  state.lastPath = [];
  shotContext = { team, kind, stoneId: stone.id, rivalLiveBefore, rivalGuardIdsBefore, ownBefore, stoneIndex: state.stoneIndex };
  state.mode = 'sliding';
  state.zoom = 1;
}

function playerThrow() {
  if (state.mode !== 'aim' || state.overlay) return;
  unlockAudio();
  const ang = Math.atan2(state.aim.y - SHEET.houseY, state.aim.x - SHEET.hackX);
  state.calledAtt++;
  state.stats[state.calledShot].att++;
  deliver('you', {
    vx: Math.cos(ang) * state.aim.speed, vy: Math.sin(ang) * state.aim.speed, turn: state.aim.turn,
  }, state.calledShot);
  say(state.commentary, `You call the ${state.calledShot.toUpperCase()} — away it goes. Sweep with HOLD!`);
}

function aiThrow() {
  const shot = chooseShot({
    stones: state.stones, team: 'rival', ice: state.ice,
    stoneIndex: state.stoneIndex, hammer: state.hammer,
    rival: state.rival, rng: state.rng,
  });
  say(state.commentary, `${state.rival.name.split(' ')[0]} ${shot.label}…`);
  deliver('rival', shot, shot.kind);
}

function evaluateCalledShot(stone) {
  const kind = shotContext.kind;
  const removedRivals = shotContext.rivalLiveBefore.filter((id) => {
    const s = state.stones.find((st) => st.id === id);
    return s && s.removed;
  });
  let made = false;
  if (kind === 'draw') made = !stone.removed && inHouse(stone);
  else if (kind === 'guard') made = !stone.removed && inFreeGuardZone(stone);
  else if (kind === 'takeout') made = removedRivals.length > 0;
  else if (kind === 'freeze') {
    made = !stone.removed && state.stones.some((s) => !s.removed && s.team === 'rival' &&
      Math.hypot(s.x - stone.x, s.y - stone.y) <= SHEET.stoneR * 2 + 12);
  } else if (kind === 'peel') {
    // Made only if a rival guard that stood in the free-guard zone is gone.
    made = shotContext.rivalGuardIdsBefore.some((id) => removedRivals.includes(id));
  } else if (kind === 'raise') {
    // Made if a pre-existing own stone was bumped into the house, or at
    // least a stone-width closer to the button than before the delivery.
    made = shotContext.ownBefore.some((before) => {
      const now = state.stones.find((s) => s.id === before.id);
      if (!now || now.removed) return false;
      return (!before.inHouse && inHouse(now)) || distToButton(now) <= before.dist - 16;
    });
  }
  // Feats that can trigger on any delivery, made or not.
  if (removedRivals.length >= 2) awardFeat('double-takeout');
  if (made) {
    state.calledMade++;
    state.stats[kind].made++;
    state.stamina = Math.min(1, state.stamina + 0.35);
    const def = CALLED_SHOTS.find((s) => s.id === kind);
    popup(SHEET.houseX - 60, SHEET.houseY - 150, 'CALLED & MADE! +STAMINA', '#ffd23e', 30);
    say(state.commentary, def.made);
    calledShotFanfare();
    if (kind === 'draw') {
      const cm = Math.round(distToButton(stone) * 1.55);
      if (state.bestDrawCm === null || cm < state.bestDrawCm) state.bestDrawCm = cm;
      if (distToButton(stone) <= 26) awardFeat('button-draw');
    }
    if (kind === 'guard') {
      const ownGuards = state.stones.filter((s) => !s.removed && s.team === 'you' && inFreeGuardZone(s));
      if (ownGuards.length >= 2) awardFeat('guard-wall');
    }
    if (kind === 'freeze') awardFeat('freeze-frame');
    if (kind === 'peel') awardFeat('peel-perfect');
    if (kind === 'raise') awardFeat('raise-roof');
  }
  return made;
}

function finishStone() {
  const stone = state.activeStone;
  state.sweeping = false;
  setSlideSound(0, false);
  // Hog-line rule.
  if (hogLineViolation(stone)) {
    stone.removed = true;
    say(state.commentary, ruleLine('hog'));
    popup(stone.x, stone.y - 40, 'HOG LINE!', '#ff8a5c', 26);
  }
  // Free-guard-zone rule (first five stones of the end).
  if (shotContext.stoneIndex < 5 && snapshot) {
    const guardRemoved = snapshot.some((before) => {
      if (before.team === shotContext.team || before.removed) return false;
      if (!inFreeGuardZone(before)) return false;
      const now = state.stones.find((s) => s.id === before.id);
      return now && now.removed;
    });
    if (guardRemoved) {
      state.stones = snapshot.map((s) => ({ ...s }));
      const shooter = { ...stone, removed: true, vx: 0, vy: 0 };
      state.stones.push(shooter);
      say(state.commentary, ruleLine('fgz'));
      popup(SHEET.houseX - 160, SHEET.houseY - 120, 'FREE-GUARD ZONE!', '#ffd23e', 28);
    }
  }
  const liveStone = state.stones.find((s) => s.id === shotContext.stoneId) || stone;
  if (shotContext.team === 'you') {
    const made = evaluateCalledShot(liveStone);
    if (!made) say(state.commentary, shotLine(shotContext.kind === 'draw' && !inHouse(liveStone) ? 'miss' : shotContext.kind, state.stoneIndex * 7 + state.end));
  } else {
    say(state.commentary, shotLine(shotContext.kind, state.stoneIndex * 5 + state.end));
  }
  state.activeStone = null;
  state.stoneIndex++;
  state.turnTeam = state.turnTeam === 'you' ? 'rival' : 'you';
  updateStonesLeft();
  nextTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const hammerBefore = state.hammer;
  state.counting = result.counting;
  state.zoom = 2;
  if (!result.team) awardFeat('blank-end');
  if (result.team === 'you' && hammerBefore === 'rival') awardFeat('steal-end');
  if (result.team === 'you' && hammerBefore === 'you' && result.points >= 3) awardFeat('hammer-time');
  if (result.team) {
    state.score[result.team] += result.points;
    if (state.end <= MATCH.ends) {
      state.endScores[state.end - 1] = {
        you: result.team === 'you' ? result.points : 0,
        rival: result.team === 'rival' ? result.points : 0,
      };
    }
    state.hammer = result.team === 'you' ? 'rival' : 'you';
    popup(SHEET.houseX, SHEET.houseY - 160,
      `${result.team === 'you' ? 'YOU' : 'RIVAL'} +${result.points}`,
      result.team === 'you' ? '#ff9a4d' : '#4dd8e8', 44);
    scoreChime(result.points);
  } else if (state.end <= MATCH.ends) {
    state.endScores[state.end - 1] = { you: 0, rival: 0 };
  }
  state.maxDeficit = Math.max(state.maxDeficit, state.score.rival - state.score.you);
  say(state.commentary, endLine(state.end, result, state.hammer));
  setBanner(result.team ? `${result.team === 'you' ? 'YOU SCORE' : 'RIVAL SCORES'} ${result.points}` : 'BLANK END',
    `Score — You ${state.score.you} : ${state.score.rival} ${state.rival.name}`, 2.6);
  state.mode = 'endPause';
  state.endTimer = state.instant ? 0 : 2.8;
  if (state.instant) advanceAfterEnd();
}

function advanceAfterEnd() {
  const tied = state.score.you === state.score.rival;
  if (state.end < MATCH.ends || (state.end >= MATCH.ends && tied)) {
    state.end++;
    state.dialogue = state.end === MATCH.ends
      ? 'Last end. Everything on the last stone.'
      : state.rival.intro;
    startEnd();
  } else {
    state.matchWon = state.score.you > state.score.rival;
    if (state.matchWon) {
      state.wins[state.rivalIndex] = true;
      state.unlocked = Math.max(state.unlocked,
        Math.min(RIVALS.length - 1, state.rivalIndex + 1));
      if (state.maxDeficit >= 3) awardFeat('comeback');
      if (state.score.rival <= 2) awardFeat('clean-sheet');
      if (state.rivalIndex >= RIVALS.length - 1) awardFeat('champion');
    }
    state.mode = 'done';
    state.overlay = 'victory';
    say(state.commentary, state.matchWon ? 'You win the bonspiel match!' : 'The rival takes the match.');
  }
}

// ---------- update ----------
const keys = new Set();
let pointerDown = false;
let pointerMovedFast = 0;

function update(dt) {
  if (state.frozen) return;
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
  }
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const p of state.popups) { p.y -= 26 * dt; p.life -= dt; }
  state.popups = state.popups.filter((p) => p.life > 0);
  clackCooldown = Math.max(0, clackCooldown - dt);
  pointerMovedFast = Math.max(0, pointerMovedFast - dt * 3);

  if (state.replayGhost && state.lastPath && state.lastPath.length) {
    state.replayIndex += dt * 42;
    const i = Math.floor(state.replayIndex);
    if (i >= state.lastPath.length) state.replayGhost = null;
    else state.replayGhost = { ...state.lastPath[i] };
  }

  if (state.mode === 'aim') {
    state.stamina = Math.min(1, state.stamina + dt * 0.08);
    refreshPrediction();
  } else if (state.mode === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiThrow();
  } else if (state.mode === 'endPause') {
    state.endTimer -= dt;
    if (state.endTimer <= 0) advanceAfterEnd();
  } else if (state.mode === 'sliding') {
    const wantSweep = (pointerDown || keys.has('Space') || pointerMovedFast > 0.4) && state.stamina > 0.02;
    const aiSweeps = state.activeStone && state.activeStone.team === 'rival' &&
      speedOf(state.activeStone) < 130 && state.activeStone.x < SHEET.houseX - 60;
    state.sweeping = wantSweep || aiSweeps;
    if (wantSweep) state.stamina = Math.max(0, state.stamina - dt * 0.2);
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    const sdt = (dt * state.speedMul) / steps;
    for (let i = 0; i < steps; i++) {
      const events = stepStones(state.stones, sdt, {
        ice: state.ice, sweeping: state.sweeping, activeStone: state.activeStone,
      });
      for (const ev of events) {
        if (ev.type === 'collide' && ev.impact > 24) {
          spray((ev.a.x + ev.b.x) / 2, (ev.a.y + ev.b.y) / 2, Math.min(26, ev.impact / 7));
          if (clackCooldown <= 0) { stoneClack(ev.impact); clackCooldown = 0.09; }
          if (ev.impact > 190) popup(ev.b.x, ev.b.y - 42, 'CLACK!', '#ffffff', 26);
        }
        if (ev.type === 'out') spray(ev.stone.x, ev.stone.y, 10, 60);
      }
    }
    const s = state.activeStone;
    if (s) {
      if (state.sweeping && speedOf(s) > 12) {
        state.brushTrail.push({ x: s.x + 26, y: s.y });
        if (state.brushTrail.length > 90) state.brushTrail.shift();
        spray(s.x + 30, s.y, 2, 70);
      }
      state.lastPath.push({ x: s.x, y: s.y, team: s.team, angle: s.angle });
      setSlideSound(Math.min(1, speedOf(s) / 380), state.sweeping);
    }
    if (!anyMoving(state.stones)) finishStone();
  }
  statusEl.textContent = state.commentary.current;
}

// ---------- input ----------
function toGameCoords(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

canvas.addEventListener('pointermove', (ev) => {
  const p = toGameCoords(ev);
  pointerMovedFast = Math.min(1, Math.hypot(ev.movementX || 0, ev.movementY || 0) / 26);
  if (state.mode === 'aim' && !state.overlay && p.x < SHEET.x + SHEET.w && p.y > SHEET.y && p.y < SHEET.y + SHEET.h) {
    state.aim.x = Math.max(SHEET.hackX + 60, Math.min(SHEET.x + SHEET.w - 10, p.x));
    state.aim.y = Math.max(SHEET.y + 16, Math.min(SHEET.y + SHEET.h - 16, p.y));
    state.aimDirty = true;
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  unlockAudio();
  const p = toGameCoords(ev);
  pointerDown = true;
  if (state.overlay === 'victory') {
    if (inRect(p, BUTTONS.nextRival)) {
      uiClick();
      startMatch(state.matchWon && state.rivalIndex < RIVALS.length - 1 ? state.rivalIndex + 1 : state.rivalIndex);
    }
    return;
  }
  if (state.overlay === 'ladder') {
    RIVAL_RECTS.forEach((r, i) => {
      if (inRect(p, r) && i <= state.unlocked) { uiClick(); startMatch(i); }
    });
    return;
  }
  if (inRect(p, BUTTONS.ladder)) { state.overlay = 'ladder'; uiClick(); return; }
  if (inRect(p, BUTTONS.replay)) { startReplay(); return; }
  if (inRect(p, BUTTONS.throwBtn)) { playerThrow(); return; }
  for (const r of CALLED_RECTS) {
    if (inRect(p, r) && state.mode === 'aim') {
      state.calledShot = r.id; setAimForCalledShot(); uiClick(); return;
    }
  }
  if (state.mode === 'aim' && p.x < SHEET.x + SHEET.w) {
    state.aim.x = Math.max(SHEET.hackX + 60, p.x);
    state.aim.y = Math.max(SHEET.y + 16, Math.min(SHEET.y + SHEET.h - 16, p.y));
    state.aimDirty = true;
  }
});
window.addEventListener('pointerup', () => { pointerDown = false; });
canvas.addEventListener('wheel', (ev) => {
  if (state.mode !== 'aim') return;
  ev.preventDefault();
  state.aim.speed = Math.max(170, Math.min(440, state.aim.speed - Math.sign(ev.deltaY) * 9));
  state.aimDirty = true;
}, { passive: false });

window.addEventListener('keydown', (ev) => {
  unlockAudio();
  keys.add(ev.code);
  if (ev.code === 'Space') ev.preventDefault();
  if (state.overlay === 'ladder' && (ev.code === 'Escape' || ev.code === 'KeyL')) { state.overlay = null; return; }
  if (state.overlay) return;
  const shot = CALLED_SHOTS.find((s) => s.key === ev.key);
  if (shot && state.mode === 'aim') { state.calledShot = shot.id; setAimForCalledShot(); return; }
  if (ev.code === 'KeyQ') { state.aim.turn = -1; state.aimDirty = true; }
  if (ev.code === 'KeyE') { state.aim.turn = 1; state.aimDirty = true; }
  if (ev.code === 'KeyL') state.overlay = 'ladder';
  if (ev.code === 'KeyR') startReplay();
  if (ev.code === 'KeyF') state.speedMul = state.speedMul === 1 ? 3 : 1;
  if (ev.code === 'ArrowUp') { state.aim.speed = Math.min(440, state.aim.speed + 8); state.aimDirty = true; }
  if (ev.code === 'ArrowDown') { state.aim.speed = Math.max(170, state.aim.speed - 8); state.aimDirty = true; }
  if (ev.code === 'ArrowLeft') { state.aim.y -= 10; state.aimDirty = true; }
  if (ev.code === 'ArrowRight') { state.aim.y += 10; state.aimDirty = true; }
  if ((ev.code === 'Enter' || ev.code === 'Space') && state.mode === 'aim') playerThrow();
});
window.addEventListener('keyup', (ev) => keys.delete(ev.code));

function startReplay() {
  if (!state.lastPath || state.lastPath.length < 5 || state.mode === 'sliding') return;
  state.replayIndex = 0;
  state.replayGhost = { ...state.lastPath[0] };
  say(state.commentary, 'Replay: watch the curl bend the line.');
}

// ---------- screenshot states (real renders, deterministic) ----------
function placeStone(team, x, y, angle = 0.5) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  state.stones.push(s);
  return s;
}
function baseShotState(end, score, hammer) {
  state.frozen = true;
  state.end = end; state.score = { ...score }; state.hammer = hammer;
  state.endScores = [
    { you: 2, rival: 0 }, { you: 0, rival: 1 }, { you: 1, rival: 0 },
    { you: 0, rival: 2 }, { you: 2, rival: 0 }, { you: 0, rival: 1 },
    { you: 0, rival: 0 }, { you: 0, rival: 0 },
  ].slice(0, end - 1);
  state.stones = []; state.counting = []; state.overlay = null; state.banner = null;
  state.iceIndex = (end - 1) % ICE_CONDITIONS.length;
  state.ice = ICE_CONDITIONS[state.iceIndex];
  state.stamina = 0.72;
}
function setShotFeats(ids) {
  state.feats = createFeats();
  for (const id of ids) unlockFeat(state.feats, id);
}
function houseCluster() {
  placeStone('rival', SHEET.houseX - 8, SHEET.houseY - 14, 0.4);
  placeStone('you', SHEET.houseX + 34, SHEET.houseY + 26, 2.2);
  placeStone('you', SHEET.houseX - 52, SHEET.houseY + 44, 1.1);
  placeStone('rival', SHEET.houseX + 66, SHEET.houseY - 48, 2.8);
  placeStone('you', SHEET.houseX - 126, SHEET.houseY - 88, 0.9);   // guard
  placeStone('rival', SHEET.houseX - 158, SHEET.houseY + 94, 1.9); // guard
  placeStone('you', SHEET.houseX + 8, SHEET.houseY + 84, 2.5);
  placeStone('rival', SHEET.houseX - 84, SHEET.houseY - 88, 0.2);
}
const SHOTS = {
  cover() {
    baseShotState(6, { you: 5, rival: 4 }, 'you');
    state.rival = RIVALS[3]; state.rivalIndex = 3; state.unlocked = 3;
    state.wins = [true, true, true, false, false, false];
    setShotFeats(['button-draw', 'steal-end', 'guard-wall', 'freeze-frame',
      'peel-perfect', 'raise-roof', 'double-takeout']);
    state.mode = 'sliding'; state.calledShot = 'takeout'; state.zoom = 0; state.aim.speed = 372;
    state.stoneIndex = 11; updateStonesLeft();
    houseCluster();
    const active = placeStone('you', 508, 320, 0.8);
    active.vx = 300; active.vy = 26; active.moving = true;
    state.activeStone = active;
    state.sweeping = true;
    state.brushTrail = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      state.brushTrail.push({ x: 240 + u * 292, y: 398 - u * 80 + Math.sin(u * 5) * 7 });
    }
    spray(548, 318, 36, 150);
    for (const p of state.particles) p.life = 0.9;
    state.dialogue = state.rival.intro;
    say(state.commentary, 'You call the TAKEOUT — sweepers on it, bending the line!');
    setBanner('CALLED: TAKEOUT', 'Remove the rival shot stone', 99);
  },
  sweep() {
    baseShotState(3, { you: 3, rival: 1 }, 'you');
    state.rival = RIVALS[0]; state.rivalIndex = 0; state.unlocked = 0;
    state.wins = RIVALS.map(() => false);
    setShotFeats(['button-draw', 'guard-wall']);
    state.mode = 'aim'; state.calledShot = 'draw'; state.zoom = 2;
    state.stoneIndex = 8; updateStonesLeft();
    houseCluster();
    state.aim.turn = 1; setAimForCalledShot(); refreshPrediction();
    state.dialogue = 'Mind the lanterns, friend. The lake ice is honest tonight.';
    say(state.commentary, 'Draw called — the arc curls to the button. Wheel sets weight, Q/E the turn.');
  },
  ladder() {
    baseShotState(4, { you: 3, rival: 3 }, 'rival');
    state.rival = RIVALS[2]; state.rivalIndex = 2; state.unlocked = 2;
    state.wins = [true, true, false, false, false, false];
    setShotFeats(['button-draw', 'steal-end', 'guard-wall', 'peel-perfect', 'raise-roof']);
    state.mode = 'aim'; state.calledShot = 'guard'; state.zoom = 0;
    state.stoneIndex = 6; updateStonesLeft();
    houseCluster();
    state.overlay = 'ladder';
    state.dialogue = state.rival.intro;
    say(state.commentary, 'The bonspiel ladder: six skips between you and the dusk title.');
  },
  victory() {
    baseShotState(8, { you: 7, rival: 5 }, 'you');
    state.endScores = [
      { you: 2, rival: 0 }, { you: 0, rival: 2 }, { you: 1, rival: 0 }, { you: 0, rival: 2 },
      { you: 2, rival: 0 }, { you: 0, rival: 1 }, { you: 1, rival: 0 }, { you: 1, rival: 0 },
    ];
    state.rival = RIVALS[5]; state.rivalIndex = 5; state.unlocked = 5;
    state.wins = [true, true, true, true, true, true];
    setShotFeats(['button-draw', 'double-takeout', 'steal-end', 'hammer-time',
      'guard-wall', 'peel-perfect', 'raise-roof', 'champion']);
    state.mode = 'done'; state.overlay = 'victory'; state.matchWon = true; state.zoom = 0;
    state.stoneIndex = 16; updateStonesLeft();
    houseCluster();
    state.counting = [state.stones[1].id];
    state.stats = { draw: { made: 9, att: 14 }, guard: { made: 5, att: 7 },
                    takeout: { made: 6, att: 9 }, freeze: { made: 2, att: 4 },
                    peel: { made: 3, att: 4 }, raise: { made: 2, att: 3 } };
    state.calledMade = 27; state.calledAtt = 41; state.bestDrawCm = 12;
    say(state.commentary, 'You win the Lake Dusk Bonspiel!');
  },
};

// ---------- test hooks ----------
function simulateInstantly() {
  let guard = 0;
  while (state.mode === 'sliding' && guard++ < 4000) {
    stepStones(state.stones, 1 / 60, { ice: state.ice, sweeping: false, activeStone: state.activeStone });
    if (!anyMoving(state.stones)) finishStone();
  }
}
window.__game = {
  state,
  startMatch,
  playerThrow,
  advanceAfterEnd,
  chooseShot,
  finishDelivery: simulateInstantly,
  setCalled(id) { state.calledShot = id; setAimForCalledShot(); },
  // One full delivery by the player's AI brain, simulated to rest.
  autoThrow() {
    if (state.mode === 'aiThink') { aiThrow(); simulateInstantly(); return state.mode; }
    if (state.mode !== 'aim') return state.mode;
    const shot = chooseShot({
      stones: state.stones, team: 'you', ice: state.ice,
      stoneIndex: state.stoneIndex, hammer: state.hammer,
      rival: { skill: 0.78, aggression: 0.55 }, rng: state.rng,
    });
    state.calledShot = shot.kind;
    state.calledAtt++; state.stats[shot.kind].att++;
    deliver('you', shot, shot.kind);
    simulateInstantly();
    return state.mode;
  },
  fastForwardMatch() {
    state.instant = true;
    let guard = 0;
    while (state.overlay !== 'victory' && guard++ < 400) {
      if (state.mode === 'aim' || state.mode === 'aiThink') window.__game.autoThrow();
      else if (state.mode === 'endPause') advanceAfterEnd();
      else break;
    }
    state.instant = false;
    return { score: { ...state.score }, won: state.matchWon, end: state.end, overlay: state.overlay };
  },
  solveDraw,
};

// ---------- boot + loop ----------
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName && SHOTS[shotName]) SHOTS[shotName]();
else startMatch(0);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  drawScene(ctx, state, state.frozen ? state.frozenTime : now / 1000);
  if (canvas.height > canvas.width * 1.15) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillStyle = '#cdbfe8'; ctx.textAlign = 'center';
    ctx.fillText('↻ Rotate for a bigger sheet', canvas.width / 2, canvas.height * 0.78);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
