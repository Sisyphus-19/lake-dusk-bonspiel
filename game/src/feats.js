// feats.js — the 12 bonspiel feats: named achievements with real trigger
// conditions checked in main.js (called shots, end results, match results).
// Feats persist in game state across the whole ladder climb, so the count
// on the ladder / victory screens is a campaign total, not per-match.

export const FEATS = [
  { id: 'button-draw',    icon: '🎯', name: 'Button Draw',    desc: 'Draw to within a stone of the button' },
  { id: 'double-takeout', icon: '💥', name: 'Double Takeout', desc: 'Remove two rival stones with one delivery' },
  { id: 'steal-end',      icon: '🦊', name: 'Steal the End',  desc: 'Score in an end without the hammer' },
  { id: 'blank-end',      icon: '🧊', name: 'Blank End',      desc: 'Finish an end with nobody scoring' },
  { id: 'hammer-time',    icon: '🔨', name: 'Hammer Time',    desc: 'Score 3 or more with the hammer' },
  { id: 'guard-wall',     icon: '🧱', name: 'Guard Wall',     desc: 'Stand two of your guards in the zone' },
  { id: 'freeze-frame',   icon: '❄',  name: 'Freeze Frame',   desc: 'Make a called freeze' },
  { id: 'peel-perfect',   icon: '🍊', name: 'Peel Perfect',   desc: 'Make a called peel' },
  { id: 'raise-roof',     icon: '🙌', name: 'Raise the Roof', desc: 'Make a called raise' },
  { id: 'comeback',       icon: '📈', name: 'Comeback',       desc: 'Win a match after trailing by 3+' },
  { id: 'clean-sheet',    icon: '🛡',  name: 'Clean Sheet',    desc: 'Win a match conceding 2 or fewer' },
  { id: 'champion',       icon: '👑', name: 'Champion',       desc: 'Beat Ingrid Voss, the Dusk Champion' },
];

export function createFeats() {
  return { unlocked: {}, order: [] };
}

// Mark a feat unlocked. Returns the feat definition the first time only,
// so callers can celebrate exactly once; later triggers return null.
export function unlockFeat(feats, id) {
  const def = FEATS.find((f) => f.id === id);
  if (!def || feats.unlocked[id]) return null;
  feats.unlocked[id] = true;
  feats.order.push(id);
  return def;
}

export function featCount(feats) {
  return feats ? feats.order.length : 0;
}

// Unlocked feat definitions, in the order they were earned.
export function unlockedFeats(feats) {
  if (!feats) return [];
  return feats.order
    .map((id) => FEATS.find((f) => f.id === id))
    .filter(Boolean);
}
