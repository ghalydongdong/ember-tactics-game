[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ghalydongdong/ember-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ghalydongdong/ember-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built for the [make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600).

# Ember Banner — turn-based tactics


An original canvas tactics skirmish: a 10x8 terrain grid, four banner units with move/attack ranges and damage previews, a speed turn order, and an enemy raiding force with its own AI turn.

## Play

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts`, then http://localhost:8080) and play with keyboard and mouse.

## Entry

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged).
Competition: https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600

MIT licensed. All art is drawn in code; names and design are original.
