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

// The 6 called shots the skip can call before every delivery.
export const CALLED_SHOTS = [
  { id: 'draw',    name: 'DRAW',    key: '1', target: 'Finish in the house',
    made: 'Drawn to the house — called and made!' },
  { id: 'guard',   name: 'GUARD',   key: '2', target: 'Sit in free-guard zone',
    made: 'Guard posted in front — called and made!' },
  { id: 'takeout', name: 'TAKEOUT', key: '3', target: 'Remove a rival stone',
    made: 'Takeout! Rival stone gone — called and made!' },
  { id: 'freeze',  name: 'FREEZE',  key: '4', target: 'Freeze onto rival stone',
    made: 'Frozen tight — called and made!' },
  { id: 'peel',    name: 'PEEL',    key: '5', target: 'Clear a rival guard',
    made: 'Peeled clean — the door is open, called and made!' },
  { id: 'raise',   name: 'RAISE',   key: '6', target: 'Bump yours into house',
    made: 'Raised into the rings — called and made!' },
];

// 6 rival skips on the bonspiel ladder, weakest first, champion last.
// Skill climbs 0.35 → 0.85 so every rung is a visibly sterner test.
export const RIVALS = [
  { name: 'Maren Solberg', title: 'The Lantern Keeper', skill: 0.35, aggression: 0.2,
    color: '#7fd4a8', portrait: 'MS',
    intro: 'Mind the lanterns, friend. The lake ice is honest tonight.',
    winLine: 'You read the dusk ice better than me. Go on, then.',
    loseLine: 'The lanterns saw it coming. Rematch under brighter ice?' },
  { name: 'Elif Demir', title: 'The Ice Cartographer', skill: 0.45, aggression: 0.35,
    color: '#6fc3ff', portrait: 'ED',
    intro: 'I chart every frost lane on this lake. Your line is already drawn.',
    winLine: 'You found a lane my charts missed. The map is yours.',
    loseLine: 'The frost took you exactly where my map said it would.' },
  { name: 'Tomasz Brine', title: 'The Ferry Captain', skill: 0.55, aggression: 0.5,
    color: '#f2c14e', portrait: 'TB',
    intro: 'I have ferried this lake forty winters. Your guards will not hold.',
    winLine: 'Ha! Sunk by a fine skip. The ferry is yours tonight.',
    loseLine: 'Heavy ice, heavy hands. That is the lake talking.' },
  { name: 'Noor Haddad', title: 'The Sweep Whisperer', skill: 0.65, aggression: 0.6,
    color: '#b49af5', portrait: 'NH',
    intro: 'My sweepers hear the ice breathe. We carry stones other teams bury.',
    winLine: 'Even my brushes could not save that one. Beautifully curled.',
    loseLine: 'We swept it home, stone by stone. Hear the ice next time.' },
  { name: 'Casimir Vale', title: 'The Peel Artist', skill: 0.75, aggression: 0.72,
    color: '#e86fd8', portrait: 'CV',
    intro: 'Guards are just doors, skip. I peel every door off its hinges.',
    winLine: 'You guarded the one door I could not peel. Bravo.',
    loseLine: 'Peeled, raised, buried. That is how the house stays mine.' },
  { name: 'Ingrid Voss', title: 'The Dusk Champion', skill: 0.85, aggression: 0.85,
    color: '#ff8fb2', portrait: 'IV',
    intro: 'Eight ends, last light. I have never lost a bonspiel at dusk.',
    winLine: 'The dusk has a new champion. Well curled, skip.',
    loseLine: 'Close. But the button belongs to me a little longer.' },
];

// Living ice: 6 distinct conditions, one per end in rotation, each with
// its own friction / curl / frost-lane behaviour the physics really uses.
export const ICE_CONDITIONS = [
  { name: 'Glass dawn ice',    note: 'Glassy and quick — curl runs true', friction: 0.94, curl: 0.95, frostLane: 0 },
  { name: 'Pebbled morning',   note: 'Fresh pebble bites — stones curl hard', friction: 1.06, curl: 1.18, frostLane: 0 },
  { name: 'Frosty left lane',  note: 'Top lane grabs — stones check up', friction: 1.0, curl: 1.05, frostLane: -1 },
  { name: 'Worn centre track', note: 'Centre lane is slick and straight', friction: 0.9, curl: 0.78, frostLane: 0, centreSlick: true },
  { name: 'Frosty right lane', note: 'Bottom lane grabs — stones check up', friction: 1.0, curl: 1.05, frostLane: 1 },
  { name: 'Heavy dusk ice',    note: 'Cold deepens — everything slows', friction: 1.14, curl: 1.12, frostLane: 0 },
];

export const MATCH = { ends: 8, stonesPerTeam: 8 };
