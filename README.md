# Lake Dusk Bonspiel — 8 Ends · 6 Called Shots · 6 Rival Skips · 6 Living Ices · 12 Feats

A complete curling game on a frozen lake at sunset, built for the make.fun
"best curling game" bounty. No build step, no network requests: serve
`game/` with any static HTTP server and open `index.html`.

Pine forest and lantern strings frame the sheet. You skip the Ember team
through full 8-end matches (extra end on a tie) up a tournament ladder of
six rival skips — Maren Solberg the Lantern Keeper, Elif Demir the Ice
Cartographer, Tomasz Brine the Ferry Captain, Noor Haddad the Sweep
Whisperer, Casimir Vale the Peel Artist, and Ingrid Voss the Dusk
Champion — each with their own skill (0.35 → 0.85), aggression, colour
and dialogue. Beat one to unlock the next; beat Ingrid to take the title.

## How to play

- **Call your shot** before every delivery (keys `1`–`6` or click):
  Draw, Guard, Takeout, Freeze, Peel (clear a rival guard out of the
  free-guard zone) or Raise (bump your own stone into the house) — each
  with a stated target. Make the called shot to refill sweep stamina.
- **Aim** with the mouse (the dotted arc predicts the curl), set
  **weight** with the mouse wheel or ↑/↓, pick **in-turn / out-turn**
  with `Q`/`E`, then click **THROW** (or Enter/Space).
- **Sweep** by holding the mouse or Space (or scrubbing the mouse):
  the brush trail melts a film on the ice, cutting friction and curl —
  watch the stamina bar.
- `L` opens the rival ladder, `R` replays the last delivery as a ghost,
  `F` fast-forwards a sliding stone. Touch drag aims; tap THROW.

## Systems

- Full match: 8 ends × 8 stones per team, hammer alternates by the
  scoring rule (blank ends keep the hammer), per-end scoreboard grid,
  extra end on a tie, victory stats card (all 6 called-shot %, best
  draw in cm, feats earned).
- Curl physics: rotation-driven lateral curl that bites as the stone
  slows, elastic stone collisions, takeouts, peels, raises, guards, the
  free-guard-zone rule (first five stones protected) and the hog-line rule.
- 6 living ices in rotation — Glass dawn ice, Pebbled morning, Frosty
  left lane, Worn centre track, Frosty right lane, Heavy dusk ice — each
  with its own friction, curl and frost-lane behaviour; the HUD announces
  "ICE n/6" and the ice shifts between ends.
- Rival skips read the house and choose among all 6 called shots —
  including peeling your guards once the zone opens and raising their
  own stones in — with difficulty-scaled error; commentary ticker calls
  every shot.
- 12 feats to earn across the ladder climb (Button Draw, Double Takeout,
  Steal the End, Blank End, Hammer Time, Guard Wall, Freeze Frame, Peel
  Perfect, Raise the Roof, Comeback, Clean Sheet, Champion), tracked in
  the side panel, on the ladder and as chips on the victory card.
- House-cam zoom inset while aiming and after each end, ice-spray
  particles, score popups, snowfall and synthesized WebAudio (slide
  rumble, stone clack, sweep swish, score chime). Fully offline.

## Source layout

- `game/src/config.js` — sheet geometry, 6 called shots, 6 rival skips, 6 ices
- `game/src/feats.js` — the 12 feats and their unlock tracking
- `game/src/physics.js` — sliding, curl, collisions, rules, scoring
- `game/src/ai-skip.js` — rival skip brain and shot solver
- `game/src/render-sheet.js` — sunset lake, sheet, HUD, panels, cards
- `game/src/commentary.js` — shot-log ticker lines
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/main.js` — match flow, input, screenshot states, test hooks

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Sisyphus-19/lake-dusk-bonspiel/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Sisyphus-19/lake-dusk-bonspiel/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
