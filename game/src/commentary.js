// commentary.js — the shot log ticker: play-by-play lines for every
// delivery, rule call and end result, in the bonspiel announcer's voice.

export function makeCommentary() {
  return { lines: [], current: 'Welcome to the Lake Dusk Bonspiel.' };
}

export function say(c, line) {
  c.current = line;
  c.lines.unshift(line);
  if (c.lines.length > 30) c.lines.length = 30;
}

const DRAW_LINES = [
  'Draw weight, curling in… settles in the rings.',
  'A soft draw rides the frost and stops in the house.',
  'Threaded past the guards — that is shot stone now.',
];
const TAKEOUT_LINES = [
  'Peel weight! The rival stone is gone.',
  'A thundering takeout under the lanterns.',
  'Hit and roll — the house changes hands.',
];
const GUARD_LINES = [
  'A guard posted in front of the house.',
  'Corner guard — now the draw has a door to hide behind.',
];
const FREEZE_LINES = [
  'Frozen tight against the shot stone — no room to breathe.',
  'A perfect freeze. That stone is going nowhere.',
];
const PEEL_LINES = [
  'Peeled clean off the front — the door to the house is open.',
  'The guard is gone and the shooter rolls away. Textbook peel.',
];
const RAISE_LINES = [
  'A gentle raise bumps it into the rings!',
  'Raised toward the button — soft hands, big result.',
];
const MISS_LINES = [
  'It slides through the house and out the back.',
  'Heavy. The lake ice gives nothing back.',
  'It checks up short on the frost.',
];

function pick(lines, seed) { return lines[Math.abs(seed) % lines.length]; }

export function shotLine(kind, seed) {
  if (kind === 'draw') return pick(DRAW_LINES, seed);
  if (kind === 'takeout') return pick(TAKEOUT_LINES, seed);
  if (kind === 'guard') return pick(GUARD_LINES, seed);
  if (kind === 'freeze') return pick(FREEZE_LINES, seed);
  if (kind === 'peel') return pick(PEEL_LINES, seed);
  if (kind === 'raise') return pick(RAISE_LINES, seed);
  return pick(MISS_LINES, seed);
}

export function endLine(endNo, result, hammerTeam) {
  if (!result.team) return `End ${endNo}: blank end — hammer stays with ${hammerTeam === 'you' ? 'you' : 'the rival'}.`;
  const who = result.team === 'you' ? 'You score' : 'Rival scores';
  return `End ${endNo}: ${who} ${result.points}. Hammer changes hands.`;
}

export function ruleLine(rule) {
  if (rule === 'hog') return 'Hog-line violation — stone removed.';
  if (rule === 'fgz') return 'Free-guard-zone: guard restored, shooter removed.';
  return '';
}
