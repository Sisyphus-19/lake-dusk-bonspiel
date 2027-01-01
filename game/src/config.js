// config.js — sheet geometry, called shots, rival skips and ice conditions
// for Lake Dusk Bonspiel. One clear job: every number the game is tuned by.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  x: 36, y: 110, w: 884, h: 520,         // the ice, seen from above
  hackX: 118,                            // where stones are released
  hogX: 548,                             // must cross this line to stay
  houseX: 768, houseY: 372,              // the house (target rings)
  houseR: 118,                           // outer ring radius
  stoneR: 15,
  teeX: 768,
};

export const TEAMS = {
  you:   { id: 'you',   name: 'YOU',   handle: '#ff7a2f', handleDark: '#c24e12', label: 'Ember' },
  rival: { id: 'rival', name: 'RIVAL', handle: '#19b8c9', handleDark: '#0b7d8c', label: 'Lake' },
};

// The 4 called shots the skip can call before every delivery.
export const CALLED_SHOTS = [
  { id: 'draw',    name: 'DRAW',    key: '1', target: 'Finish in the house',
    made: 'Drawn to the house — called and made!' },
  { id: 'guard',   name: 'GUARD',   key: '2', target: 'Sit in the free-guard zone',
    made: 'Guard posted in front — called and made!' },
  { id: 'takeout', name: 'TAKEOUT', key: '3', target: 'Remove a rival stone',
    made: 'Takeout! Rival stone gone — called and made!' },
  { id: 'freeze',  name: 'FREEZE',  key: '4', target: 'Freeze onto a rival stone',
    made: 'Frozen tight — called and made!' },
];

// 3 rival skips on the bonspiel ladder, weakest first.
export const RIVALS = [
  { name: 'Maren Solberg', title: 'The Lantern Keeper', skill: 0.42, aggression: 0.25,
    color: '#7fd4a8', portrait: 'MS',
    intro: 'Mind the lanterns, friend. The lake ice is honest tonight.',
    winLine: 'You read the dusk ice better than me. Go on, then.',
    loseLine: 'The lanterns saw it coming. Rematch under brighter ice?' },
  { name: 'Tomasz Brine', title: 'The Ferry Captain', skill: 0.62, aggression: 0.55,
    color: '#f2c14e', portrait: 'TB',
    intro: 'I have ferried this lake forty winters. Your guards will not hold.',
    winLine: 'Ha! Sunk by a fine skip. The ferry is yours tonight.',
    loseLine: 'Heavy ice, heavy hands. That is the lake talking.' },
  { name: 'Ingrid Voss', title: 'The Dusk Champion', skill: 0.82, aggression: 0.8,
    color: '#ff8fb2', portrait: 'IV',
    intro: 'Eight ends, last light. I have never lost a bonspiel at dusk.',
    winLine: 'The dusk has a new champion. Well curled, skip.',
    loseLine: 'Close. But the button belongs to me a little longer.' },
];

// Living ice: one condition per end, shifting friction and curl by lane.
export const ICE_CONDITIONS = [
  { name: 'Keen & clean',      note: 'Fast ice, true curl both lanes', friction: 1.0,  curl: 1.0,  frostLane: 0 },
  { name: 'Frosty left lane',  note: 'Top lane grabs — stones check up', friction: 1.0, curl: 1.05, frostLane: -1 },
  { name: 'Worn centre track', note: 'Centre lane is slick and straight', friction: 0.92, curl: 0.8, frostLane: 0 },
  { name: 'Frosty right lane', note: 'Bottom lane grabs — stones check up', friction: 1.0, curl: 1.05, frostLane: 1 },
  { name: 'Heavy dusk ice',    note: 'Cold deepens — everything slows', friction: 1.12, curl: 1.1, frostLane: 0 },
  { name: 'Keen & clean',      note: 'Sweepers polished it — fast again', friction: 0.96, curl: 1.0, frostLane: 0 },
];

export const MATCH = { ends: 8, stonesPerTeam: 8 };
