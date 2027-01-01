# Lake Dusk Bonspiel — 8 Ends · 4 Called Shots · 3 Rival Skips · Living Ice

A complete curling game on a frozen lake at sunset, built for the make.fun
"best curling game" bounty. No build step, no network requests: serve
`game/` with any static HTTP server and open `index.html`.

Pine forest and lantern strings frame the sheet. You skip the Ember team
through a full 8-end match (extra end on a tie) against three rival skips
on a tournament ladder — Maren Solberg, Tomasz Brine and the Dusk Champion
Ingrid Voss — each with their own skill, aggression and dialogue.

## How to play

- **Call your shot** before every delivery (keys `1`–`4` or click):
  Draw, Guard, Takeout or Freeze — each with a stated target. Make the
  called shot to refill sweep stamina.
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
  extra end on a tie, victory stats card (shot %, best draw in cm).
- Curl physics: rotation-driven lateral curl that bites as the stone
  slows, elastic stone collisions, takeouts, guards, the free-guard-zone
  rule (first five stones protected) and the hog-line rule.
- Living ice: pebble grain, frost patches and worn lanes visibly change
  friction lane by lane; the ice-condition panel announces each end's
  ice and it shifts between ends.
- Rival skips read the house and choose draw / guard / takeout / freeze
  with difficulty-scaled error; commentary ticker calls every shot.
- House-cam zoom inset while aiming and after each end, ice-spray
  particles, score popups, snowfall and synthesized WebAudio (slide
  rumble, stone clack, sweep swish, score chime). Fully offline.

## Source layout

- `game/src/config.js` — sheet geometry, called shots, rival skips, ice
- `game/src/physics.js` — sliding, curl, collisions, rules, scoring
- `game/src/ai-skip.js` — rival skip brain and shot solver
- `game/src/render-sheet.js` — sunset lake, sheet, HUD, panels, cards
- `game/src/commentary.js` — shot-log ticker lines
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/main.js` — match flow, input, screenshot states, test hooks

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Sisyphus-19/lake-dusk-bonspiel/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Sisyphus-19/lake-dusk-bonspiel/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
