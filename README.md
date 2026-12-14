# Emberfall Tactics — the last banner of Ashen Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/BIDGDCB/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/BIDGDCB/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that runs offline in a desktop
browser from static files. Five heroes — Wren the Scout, Sable the Archer,
Miren the Cleric, Orin the Mage and Bram the Knight — hold Ashen Vale against
the Ember Court across two maps: the river crossing at Millbrook Ford, then
the Ember Keep itself, where Vex the Warlord waits on his own keep tile.

Units act one at a time in speed order, shown on the turn-order strip. Blue
tiles are where the current hero can move, red rings are who they can hurt,
and hovering a foe prices the blow before you commit: damage, hit chance,
crit — and the counterattack coming back. Terrain answers every plan: forest
hides (+2 DEF, +20 evade), hills stretch bows and spells by a tile, the river
says no except at the bridge, and a keep mends whoever holds it. Orin's ember
splash punishes a crowd, Miren buys time with heals, and heroes level up
between maps. The enemy thinks, too: it takes killing blows, focuses the
wounded, uses cover, and Vex holds his keep until you come to him.

## Play

Serve `game/` with any static file server and open `index.html`, or open the
file directly in Chrome. No network, no build step.

- **Click a blue tile** — move · **click a red-ringed foe** — attack
- **Click a wounded ally** (as Miren) — heal · **Space** — wait
- **U** — undo move · **H** — help · **R** — restart map

## Layout

- `game/index.html` — the page; `game/src/main.js` — turn flow, movement,
  combat forecasts, enemy AI, panel and overlays; `game/src/units.js` —
  classes and terrain; `game/src/maps.js` — the two battlefields;
  `game/src/render.js` — painted tiles and unit tokens with class glyphs;
  `game/src/audio.js` — synthesised WebAudio sound, nothing loaded.
- `screenshots/` — four real renders (`?shot=battle|ember|keep|victory` states).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` via `vendor/makefun-game.ts` (the kit's copy, unchanged).

## License

MIT — see `LICENSE`.
