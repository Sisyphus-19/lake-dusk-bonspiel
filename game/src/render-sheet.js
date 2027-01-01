// render-sheet.js — all drawing: sunset lake frame, pebbled sheet, house,
// stones, brush trail, HUD (end / hammer / score), called-shot panel,
// scoreboard, ice panel, house-cam zoom, ladder and victory cards.

import { VIEW, SHEET, TEAMS, CALLED_SHOTS, RIVALS } from './config.js';
import { distToButton } from './physics.js';

// Clickable regions shared with input handling in main.js.
export const BUTTONS = {
  ladder: { x: 1096, y: 10, w: 84, h: 38, label: 'LADDER' },
  replay: { x: 1190, y: 10, w: 80, h: 38, label: 'REPLAY' },
  throwBtn: { x: 1064, y: 666, w: 180, h: 44, label: 'THROW ▸' },
  nextRival: { x: 490, y: 596, w: 300, h: 52, label: 'NEXT RIVAL ▸' },
};
export const CALLED_RECTS = CALLED_SHOTS.map((s, i) => ({
  id: s.id, x: 948 + (i % 2) * 152, y: 404 + Math.floor(i / 2) * 62, w: 144, h: 54,
}));
export const RIVAL_RECTS = RIVALS.map((r, i) => ({ x: 104 + i * 376, y: 372, w: 348, h: 196 }));

// Deterministic decoration: pebble grain, ice cracks, pines, snowfall.
function seeded(n) { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const pebbles = (() => {
  const rnd = seeded(12345), pts = [];
  for (let i = 0; i < 900; i++) pts.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, r: 0.8 + rnd() * 1.8, a: 0.05 + rnd() * 0.16 });
  return pts;
})();
const cracks = (() => {
  const rnd = seeded(777), lines = [];
  for (let i = 0; i < 26; i++) {
    let x = SHEET.x + rnd() * SHEET.w, y = SHEET.y + rnd() * SHEET.h;
    const pts = [{ x, y }];
    for (let j = 0; j < 5; j++) { x += (rnd() - 0.3) * 70; y += (rnd() - 0.5) * 44; pts.push({ x, y }); }
    lines.push(pts);
  }
  return lines;
})();
const pines = (() => {
  const rnd = seeded(4242), trees = [];
  for (let x = 8; x < VIEW.w; x += 26 + rnd() * 30) trees.push({ x, h: 34 + rnd() * 40, w: 15 + rnd() * 12 });
  return trees;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `500 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lineH; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawBackdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#2b2350'); sky.addColorStop(0.35, '#7a3b63');
  sky.addColorStop(0.62, '#e2703a'); sky.addColorStop(1, '#3a2b4d');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Low sun over the lake, left of the sheet.
  const sun = ctx.createRadialGradient(884, 84, 4, 884, 84, 150);
  sun.addColorStop(0, 'rgba(255,214,140,0.95)'); sun.addColorStop(0.25, 'rgba(255,150,80,0.55)');
  sun.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = sun; ctx.fillRect(700, 0, 380, 240);
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath(); ctx.arc(884, 84, 24, 0, Math.PI * 2); ctx.fill();
  // Pine forest silhouette along the far shore.
  for (const tree of pines) {
    ctx.fillStyle = '#1d2b3a';
    ctx.beginPath();
    ctx.moveTo(tree.x, 112 - tree.h);
    ctx.lineTo(tree.x - tree.w / 2, 112); ctx.lineTo(tree.x + tree.w / 2, 112);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,220,0.75)';
    ctx.beginPath();
    ctx.moveTo(tree.x, 112 - tree.h);
    ctx.lineTo(tree.x - tree.w / 5, 112 - tree.h * 0.72); ctx.lineTo(tree.x + tree.w / 5, 112 - tree.h * 0.72);
    ctx.closePath(); ctx.fill();
  }
  // Lantern strings sagging over the sheet.
  for (const [y0, sag] of [[118, 26], [634, 20]]) {
    ctx.strokeStyle = 'rgba(30,20,40,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, y0);
    ctx.quadraticCurveTo(VIEW.w / 2, y0 + sag * 2, VIEW.w - 20, y0); ctx.stroke();
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = 20 + u * (VIEW.w - 40);
      const y = y0 + sag * 2 * 2 * u * (1 - u) + 8;
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 26);
      glow.addColorStop(0, 'rgba(255,190,90,0.9)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i % 2 ? '#ffb84d' : '#ff8a5c';
      rr(ctx, x - 5, y - 7, 10, 14, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,240,0.9)'; ctx.fillRect(x - 2, y - 4, 4, 8);
    }
  }
  // Snowfall.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173 + t * (14 + (i % 5) * 6)) % (VIEW.w + 40)) - 20;
    const y = ((i * 97 + t * (26 + (i % 7) * 7)) % (VIEW.h + 20)) - 10;
    ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSheet(ctx, state) {
  const { x, y, w, h } = SHEET;
  // Snow bank frame + frozen lake apron.
  ctx.fillStyle = '#e8eef7'; rr(ctx, x - 14, y - 14, w + 28, h + 28, 26); ctx.fill();
  ctx.fillStyle = '#b9d2e8'; rr(ctx, x - 7, y - 7, w + 14, h + 14, 20); ctx.fill();
  const ice = ctx.createLinearGradient(x, y, x + w, y + h);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.5, '#c4e2f4'); ice.addColorStop(1, '#a9cfe9');
  ctx.fillStyle = ice; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 14); ctx.clip();
  // Sunset reflection sheen.
  const sheen = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
  sheen.addColorStop(0, 'rgba(255,170,90,0.20)'); sheen.addColorStop(0.5, 'rgba(255,170,90,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x, y, w, h);
  // Worn centre track + frost patches (living ice, visible).
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.fillRect(x, SHEET.houseY - 52, w, 104);
  const frost = (fx, fy, fr) => {
    const g = ctx.createRadialGradient(fx, fy, 4, fx, fy, fr);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
  };
  if (state.ice.frostLane === -1) { frost(330, y + 78, 150); frost(560, y + 64, 120); }
  if (state.ice.frostLane === 1) { frost(330, y + h - 78, 150); frost(560, y + h - 64, 120); }
  frost(200, y + h - 60, 90); frost(660, y + 56, 80);
  // Pebble grain + cracks.
  // Lane shading + sunset reflection streaks on the ice.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(70,130,190,0.07)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y + (h / 6) * i, w, h / 6);
  }
  ctx.strokeStyle = 'rgba(255,160,80,0.16)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 90 + i * 118, y + h - 30);
    ctx.lineTo(x + 190 + i * 118, y + 60);
    ctx.stroke();
  }
  for (const p of pebbles) {
    ctx.fillStyle = p.r > 1.9 ? `rgba(70,120,175,${p.a + 0.08})` : `rgba(255,255,255,${p.a + 0.06})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,140,180,0.35)'; ctx.lineWidth = 1;
  for (const line of cracks) {
    ctx.beginPath(); ctx.moveTo(line[0].x, line[0].y);
    for (const p of line.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  // Lines: centre, hog, tee, back.
  ctx.strokeStyle = 'rgba(40,90,140,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 10, SHEET.houseY); ctx.lineTo(x + w - 10, SHEET.houseY); ctx.stroke();
  ctx.strokeStyle = '#d64541'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, y + 8); ctx.lineTo(SHEET.hogX, y + h - 8); ctx.stroke();
  text(ctx, 'HOG LINE', SHEET.hogX - 8, y + 26, 15, '#b03030', 'right', 800);
  ctx.strokeStyle = 'rgba(40,90,140,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, y + 8); ctx.lineTo(SHEET.teeX, y + h - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.houseX + SHEET.houseR + 34, y + 8);
  ctx.lineTo(SHEET.houseX + SHEET.houseR + 34, y + h - 8); ctx.stroke();
  text(ctx, 'BACK LINE', SHEET.houseX + SHEET.houseR + 40, y + 26, 14, '#2c5a86', 'left', 800);
  // Free-guard zone shading.
  ctx.fillStyle = 'rgba(255,190,80,0.13)';
  ctx.fillRect(SHEET.hogX, SHEET.houseY - SHEET.houseR - 26,
    SHEET.houseX - SHEET.houseR - SHEET.hogX, (SHEET.houseR + 26) * 2);
  text(ctx, 'FREE-GUARD ZONE', SHEET.hogX + 6, SHEET.houseY - SHEET.houseR - 40, 14, '#9a6a14', 'left', 800);
  // Hack.
  ctx.fillStyle = '#31435c'; rr(ctx, SHEET.hackX - 26, SHEET.houseY - 30, 12, 60, 4); ctx.fill();
  text(ctx, 'HACK', SHEET.hackX - 20, SHEET.houseY + 52, 14, '#2c5a86', 'center', 800);
  drawHouse(ctx, SHEET.houseX, SHEET.houseY, SHEET.houseR);
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,60,95,0.6)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawHouse(ctx, cx, cy, R) {
  const rings = [[1, '#1f6fb4'], [0.66, '#f4f8fc'], [0.4, '#d64541'], [0.16, '#f4f8fc']];
  for (const [f, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,60,95,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = '#31435c';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

export function drawStone(ctx, s, scale = 1, highlight = false) {
  const r = SHEET.stoneR * scale;
  ctx.fillStyle = 'rgba(20,40,70,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 3 * scale, s.y + 5 * scale, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.15, s.x, s.y, r);
  body.addColorStop(0, '#f2f5f8'); body.addColorStop(0.65, '#b9c4cf'); body.addColorStop(1, '#7e8b98');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,75,0.65)'; ctx.lineWidth = 1.6 * scale; ctx.stroke();
  // Running band + handle in team colour, rotated by the stone's angle.
  ctx.strokeStyle = 'rgba(90,105,120,0.8)'; ctx.lineWidth = 2.4 * scale;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  const team = TEAMS[s.team];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle || 0);
  ctx.fillStyle = team.handleDark;
  rr(ctx, -r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.18); ctx.fill();
  ctx.fillStyle = team.handle;
  rr(ctx, -r * 0.62, -r * 0.2, r * 1.24, r * 0.24, r * 0.12); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(r * 0.42, 0, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 5, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawBrushTrail(ctx, state, t) {
  if (state.brushTrail.length > 1) {
    ctx.strokeStyle = 'rgba(255,138,60,0.38)';
    ctx.lineWidth = 36; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(state.brushTrail[0].x, state.brushTrail[0].y);
    for (const p of state.brushTrail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 20;
    ctx.stroke();
  }
  const s = state.activeStone;
  if (!s || s.removed) return;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp < 8 && !state.sweeping) return;
  const ux = sp > 0 ? s.vx / sp : 1, uy = sp > 0 ? s.vy / sp : 0;
  const sweepSwing = state.sweeping ? Math.sin(t * 26) * 20 : 0;
  const bx = s.x + ux * 34 - uy * sweepSwing;
  const by = s.y + uy * 34 + ux * sweepSwing;
  // Brush head + handle angled back toward the sweeper.
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * 58 - uy * 26, by - uy * 58 + ux * 26); ctx.stroke();
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = '#e8b13c'; rr(ctx, -7, -24, 14, 48, 5); ctx.fill();
  ctx.fillStyle = '#31435c'; rr(ctx, -7, -24, 14, 10, 4); ctx.fill();
  ctx.restore();
  if (state.sweeping) text(ctx, 'SWEEP!', bx, by - 44, 22, '#ffffff', 'center', 900);
}

function drawAim(ctx, state) {
  if (state.mode !== 'aim') return;
  // Predicted curl arc.
  if (state.prediction && state.prediction.points.length) {
    for (let i = 0; i < state.prediction.points.length; i++) {
      const p = state.prediction.points[i];
      ctx.fillStyle = i % 2 ? 'rgba(255,122,47,0.95)' : 'rgba(255,210,62,0.95)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    const rest = state.prediction.rest;
    ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR + 4, 0, Math.PI * 2); ctx.stroke();
    text(ctx, 'REST', rest.x, rest.y - 30, 14, '#c24e12', 'center', 900);
  }
  // Stone waiting in the hack + aim handle.
  drawStone(ctx, { x: SHEET.hackX, y: SHEET.houseY, team: 'you', angle: state.aim.turn * 0.6 }, 1, true);
  ctx.strokeStyle = 'rgba(255,122,47,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(SHEET.hackX, SHEET.houseY); ctx.lineTo(state.aim.x, state.aim.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(state.aim.x, state.aim.y, 13, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'AIM', state.aim.x, state.aim.y - 28, 14, '#c24e12', 'center', 900);
  ctx.beginPath();
  ctx.moveTo(state.aim.x - 20, state.aim.y); ctx.lineTo(state.aim.x + 20, state.aim.y);
  ctx.moveTo(state.aim.x, state.aim.y - 20); ctx.lineTo(state.aim.x, state.aim.y + 20);
  ctx.stroke();
}

function drawParticlesAndPopups(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of state.popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life);
    text(ctx, p.text, p.x, p.y, p.size || 30, p.color || '#ffd23e', 'center', 900);
    ctx.restore();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(24,18,44,0.88)'; rr(ctx, 12, 8, VIEW.w - 24, 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,90,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'LAKE DUSK BONSPIEL', 28, 31, 24, '#ffd98c', 'left', 900);
  text(ctx, '8 Ends · 4 Called Shots · 3 Rival Skips · Living Ice', 330, 31, 16, '#cdbfe8', 'left', 600);
  const endLabel = state.end > 8 ? 'EXTRA END' : `END ${state.end}/8`;
  ctx.fillStyle = '#ff7a2f'; rr(ctx, 700, 14, 118, 34, 8); ctx.fill();
  text(ctx, endLabel, 759, 32, 19, '#ffffff', 'center', 900);
  text(ctx, `YOU ${state.score.you} — ${state.score.rival} ${state.rival.name.split(' ')[0].toUpperCase()}`,
    950, 31, 21, '#ffffff', 'center', 900);
  for (const b of [BUTTONS.ladder, BUTTONS.replay]) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 14, '#ffe9c4', 'center', 800);
  }
  // Hammer + stones remaining, on the sheet's top-left corner.
  const hx = SHEET.x + 18, hy = SHEET.y + 24;
  ctx.fillStyle = 'rgba(24,32,52,0.85)'; rr(ctx, hx - 8, hy - 17, 368, 36, 9); ctx.fill();
  text(ctx, `🔨 HAMMER: ${state.hammer === 'you' ? 'YOU' : state.rival.name.split(' ')[0].toUpperCase()}`,
    hx + 4, hy + 1, 17, '#ffd23e', 'left', 900);
  const leftYou = state.stonesLeft.you, leftRiv = state.stonesLeft.rival;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i < leftYou ? TEAMS.you.handle : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(hx + 234 + i * 15, hy - 6, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < leftRiv ? TEAMS.rival.handle : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(hx + 234 + i * 15, hy + 9, 5.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawScoreboard(ctx, state, x, y, w) {
  text(ctx, 'SCOREBOARD', x, y, 15, '#ffd98c', 'left', 900);
  const cols = 9, cw = (w - 44) / cols;
  for (let i = 0; i < 8; i++) text(ctx, String(i + 1), x + 44 + cw * i + cw / 2, y + 20, 13, '#a99cc9', 'center', 700);
  text(ctx, 'T', x + 44 + cw * 8 + cw / 2, y + 20, 13, '#ffd98c', 'center', 900);
  const rows = [['YOU', 'you', TEAMS.you.handle], ['RIV', 'rival', TEAMS.rival.handle]];
  rows.forEach(([label, team, col], r) => {
    const ry = y + 42 + r * 24;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 8, ry, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, x + 20, ry, 14, '#ffffff', 'left', 800);
    for (let i = 0; i < 8; i++) {
      const v = state.endScores[i] ? state.endScores[i][team] : null;
      const isCurrent = i === state.end - 1;
      if (isCurrent) { ctx.fillStyle = 'rgba(255,210,62,0.22)'; rr(ctx, x + 44 + cw * i + 1, ry - 11, cw - 2, 22, 4); ctx.fill(); }
      text(ctx, v === null || v === undefined ? '·' : String(v), x + 44 + cw * i + cw / 2, ry, 15,
        v ? '#ffffff' : '#6f6395', 'center', 800);
    }
    text(ctx, String(state.score[team]), x + 44 + cw * 8 + cw / 2, ry, 17, '#ffd23e', 'center', 900);
  });
}

function drawRightPanel(ctx, state) {
  const x = 936, w = 308;
  ctx.fillStyle = 'rgba(24,18,44,0.88)'; rr(ctx, x, SHEET.y, w, SHEET.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,90,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Rival card + dialogue.
  const rival = state.rival;
  ctx.fillStyle = rival.color;
  ctx.beginPath(); ctx.arc(x + 38, SHEET.y + 38, 26, 0, Math.PI * 2); ctx.fill();
  text(ctx, rival.portrait, x + 38, SHEET.y + 39, 19, '#241a3d', 'center', 900);
  text(ctx, rival.name, x + 76, SHEET.y + 26, 20, '#ffffff', 'left', 900);
  text(ctx, rival.title, x + 76, SHEET.y + 48, 14, '#cdbfe8', 'left', 600);
  if (state.dialogue) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; rr(ctx, x + 14, SHEET.y + 72, w - 28, 46, 9); ctx.fill();
    wrapText(ctx, `“${state.dialogue}”`, x + 24, SHEET.y + 84, w - 48, 14, '#ffe9c4', 17);
  }
  drawScoreboard(ctx, state, x + 16, SHEET.y + 130, w - 32);
  // Living-ice panel.
  const iy = SHEET.y + 214;
  ctx.fillStyle = 'rgba(90,180,230,0.16)'; rr(ctx, x + 14, iy, w - 28, 56, 9); ctx.fill();
  text(ctx, `❄ ICE: ${state.ice.name}`, x + 26, iy + 17, 17, '#bfe6ff', 'left', 900);
  text(ctx, state.ice.note, x + 26, iy + 40, 13.5, '#d8ecfa', 'left', 600);
  // Called shots.
  text(ctx, 'CALL YOUR SHOT  (keys 1–4)', x + 16, SHEET.y + 284, 15, '#ffd98c', 'left', 900);
  for (const rect of CALLED_RECTS) {
    const shot = CALLED_SHOTS.find((s) => s.id === rect.id);
    const sel = state.calledShot === rect.id;
    ctx.fillStyle = sel ? '#ff7a2f' : 'rgba(255,255,255,0.10)';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 9); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke(); }
    text(ctx, `${shot.key} ${shot.name}`, rect.x + 10, rect.y + 17, 16, sel ? '#ffffff' : '#ffe9c4', 'left', 900);
    wrapText(ctx, shot.target, rect.x + 10, rect.y + 38, rect.w - 16, 11.5, sel ? '#fff3e0' : '#a99cc9', 13);
  }
  // Weight / turn / stamina.
  const wy = SHEET.y + 530;
  const weight01 = Math.max(0, Math.min(1, (state.aim.speed - 180) / 260));
  text(ctx, 'WEIGHT', x + 16, wy - 92, 13, '#a99cc9', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x + 92, wy - 100, 140, 15, 7); ctx.fill();
  const wg = ctx.createLinearGradient(x + 92, 0, x + 232, 0);
  wg.addColorStop(0, '#7fd4a8'); wg.addColorStop(0.6, '#ffd23e'); wg.addColorStop(1, '#ff5c39');
  ctx.fillStyle = wg; rr(ctx, x + 92, wy - 100, Math.max(8, 140 * weight01), 15, 7); ctx.fill();
  text(ctx, state.aim.speed < 292 ? 'DRAW' : state.aim.speed < 348 ? 'FIRM' : 'TAKEOUT',
    x + 242, wy - 92, 14, '#ffffff', 'left', 900);
  text(ctx, `TURN: ${state.aim.turn > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶'}  (Q/E)`, x + 16, wy - 64, 14.5, '#ffe9c4', 'left', 800);
  text(ctx, 'SWEEP STAMINA', x + 16, wy - 38, 13, '#a99cc9', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x + 128, wy - 46, 164, 14, 7); ctx.fill();
  ctx.fillStyle = state.stamina > 0.3 ? '#19b8c9' : '#ff5c39';
  rr(ctx, x + 128, wy - 46, Math.max(4, 164 * state.stamina), 14, 7); ctx.fill();
}

function drawTicker(ctx, state) {
  ctx.fillStyle = 'rgba(24,18,44,0.9)'; rr(ctx, 12, 658, 1036, 54, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,90,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, '🎙', 34, 686, 20, '#ffd98c', 'center', 900);
  wrapText(ctx, state.commentary.current, 58, 678, 700, 16.5, '#ffffff', 19);
  const hint = state.mode === 'aim'
    ? 'Mouse aim · wheel weight · click THROW'
    : state.mode === 'sliding' ? 'HOLD mouse / SPACE to sweep!'
    : 'F fast-forward';
  text(ctx, hint, 1028, 686, 14, '#a99cc9', 'right', 700);
  const b = BUTTONS.throwBtn;
  const ready = state.mode === 'aim';
  ctx.fillStyle = ready ? '#ff7a2f' : 'rgba(255,255,255,0.14)';
  rr(ctx, b.x, b.y, b.w, b.h, 11); ctx.fill();
  if (ready) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke(); }
  text(ctx, state.mode === 'sliding' ? 'SWEEPING…' : b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20,
    ready ? '#ffffff' : '#8d81ad', 'center', 900);
}

function drawZoomInset(ctx, state) {
  if (!state.zoom) return;
  const cx = 272, cy = 504, R = state.zoom === 2 ? 128 : 92;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#cfe6f6'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const scale = (R * 0.92) / SHEET.houseR;
  const map = (wx, wy) => ({ x: cx + (wx - SHEET.houseX) * scale, y: cy + (wy - SHEET.houseY) * scale });
  drawHouse(ctx, cx, cy, SHEET.houseR * scale);
  for (const s of state.stones) {
    if (s.removed) continue;
    const p = map(s.x, s.y);
    if (Math.hypot(p.x - cx, p.y - cy) > R + 20) continue;
    drawStone(ctx, { ...s, x: p.x, y: p.y }, scale);
  }
  if (state.mode === 'aim' && state.prediction) {
    const p = map(state.prediction.rest.x, state.prediction.rest.y);
    ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, SHEET.stoneR * scale + 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#241a3d'; rr(ctx, cx - 62, cy - R - 16, 124, 28, 8); ctx.fill();
  text(ctx, '🔍 HOUSE CAM', cx, cy - R - 1, 15, '#ffd98c', 'center', 900);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { text: main, sub } = state.banner;
  ctx.fillStyle = 'rgba(24,18,44,0.88)'; rr(ctx, 210, 150, 560, sub ? 96 : 68, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, main, 490, sub ? 182 : 185, 34, '#ffd23e', 'center', 900);
  if (sub) text(ctx, sub, 490, 218, 17, '#ffffff', 'center', 700);
}

function drawLadder(ctx, state) {
  ctx.fillStyle = 'rgba(16,12,34,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(28,20,52,0.97)'; rr(ctx, 64, 292, 1152, 392, 18); ctx.fill();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '🏆 BONSPIEL LADDER — 3 RIVAL SKIPS', 640, 326, 27, '#ffd98c', 'center', 900);
  RIVALS.forEach((rival, i) => {
    const r = RIVAL_RECTS[i];
    const locked = i > state.unlocked;
    const current = i === state.rivalIndex;
    ctx.fillStyle = current ? 'rgba(255,122,47,0.25)' : 'rgba(255,255,255,0.07)';
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.strokeStyle = current ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = current ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = locked ? '#5a5178' : rival.color;
    ctx.beginPath(); ctx.arc(r.x + 52, r.y + 52, 34, 0, Math.PI * 2); ctx.fill();
    text(ctx, locked ? '?' : rival.portrait, r.x + 52, r.y + 53, 24, '#241a3d', 'center', 900);
    text(ctx, locked ? '???' : rival.name, r.x + 100, r.y + 38, 21, '#ffffff', 'left', 900);
    text(ctx, locked ? 'Beat the skip before' : rival.title, r.x + 100, r.y + 64, 14.5, '#cdbfe8', 'left', 600);
    // Skill pips.
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < Math.round(rival.skill * 5) ? '#ffd23e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(r.x + 104 + p * 20, r.y + 88, 6, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, 'SKILL', r.x + 100, r.y + 88, 0.1, 'transparent', 'left', 700);
    if (!locked) wrapText(ctx, `“${rival.intro}”`, r.x + 22, r.y + 122, r.w - 44, 14.5, '#ffe9c4', 18);
    const status = state.wins[i] ? '✓ BEATEN' : current ? '▶ CURRENT MATCH' : locked ? '🔒 LOCKED' : 'CLICK TO CHALLENGE';
    text(ctx, status, r.x + r.w / 2, r.y + r.h - 20, 15,
      state.wins[i] ? '#7fd4a8' : current ? '#ffd23e' : '#a99cc9', 'center', 900);
  });
  text(ctx, `ICE NEXT END: ${state.ice.name} — ${state.ice.note}`, 640, 606, 16, '#bfe6ff', 'center', 800);
  text(ctx, 'Click a rival to play · L or Esc to return to the sheet', 640, 638, 14, '#a99cc9', 'center', 600);
}

function drawVictory(ctx, state) {
  ctx.fillStyle = 'rgba(16,12,34,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(28,20,52,0.97)'; rr(ctx, 250, 64, 780, 592, 20); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke();
  const won = state.matchWon;
  text(ctx, won ? '🏆' : '🌙', 640, 122, 54, '#ffd23e', 'center', 900);
  text(ctx, won ? 'BONSPIEL CHAMPION!' : 'THE DUSK WINS THIS TIME', 640, 172, 36, '#ffd98c', 'center', 900);
  text(ctx, `YOU ${state.score.you} — ${state.score.rival} ${state.rival.name.toUpperCase()}`,
    640, 216, 30, '#ffffff', 'center', 900);
  wrapText(ctx, `“${won ? state.rival.winLine : state.rival.loseLine}”`, 430, 248, 420, 15, '#ffe9c4', 19);
  drawScoreboard(ctx, state, 360, 292, 560);
  const stats = state.stats;
  const pct = (s) => (s.att ? Math.round((s.made / s.att) * 100) : 0);
  const rows = [
    ['Draws made', `${stats.draw.made}/${stats.draw.att} · ${pct(stats.draw)}%`],
    ['Takeouts made', `${stats.takeout.made}/${stats.takeout.att} · ${pct(stats.takeout)}%`],
    ['Guards made', `${stats.guard.made}/${stats.guard.att} · ${pct(stats.guard)}%`],
    ['Called shots', `${state.calledMade} of ${state.calledAtt}`],
    ['Best draw to button', state.bestDrawCm === null ? '—' : `${state.bestDrawCm} cm`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 402 + i * 34;
    text(ctx, label, 400, y, 17, '#cdbfe8', 'left', 700);
    text(ctx, value, 880, y, 18, '#ffffff', 'right', 900);
  });
  const b = BUTTONS.nextRival;
  ctx.fillStyle = '#ff7a2f'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, won && state.rivalIndex < 2 ? 'NEXT RIVAL ▸' : won ? 'PLAY AGAIN ▸' : 'REMATCH ▸',
    b.x + b.w / 2, b.y + b.h / 2 + 1, 21, '#ffffff', 'center', 900);
}

export function drawScene(ctx, state, t) {
  drawBackdrop(ctx, t);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state, t);
  // Counting stones glow after an end.
  for (const s of state.stones) {
    if (s.removed) continue;
    drawStone(ctx, s, 1, state.counting.includes(s.id));
  }
  if (state.replayGhost) {
    ctx.save(); ctx.globalAlpha = 0.55;
    drawStone(ctx, state.replayGhost, 1, true);
    ctx.restore();
    text(ctx, 'REPLAY', state.replayGhost.x, state.replayGhost.y - 36, 15, '#ffffff', 'center', 900);
  }
  drawAim(ctx, state);
  drawParticlesAndPopups(ctx, state);
  drawZoomInset(ctx, state);
  drawTopBar(ctx, state);
  drawRightPanel(ctx, state);
  drawTicker(ctx, state);
  drawBanner(ctx, state);
  if (state.overlay === 'ladder') drawLadder(ctx, state);
  if (state.overlay === 'victory') drawVictory(ctx, state);
}

// Closest-stone helper re-exported for HUD callers.
export { distToButton };
