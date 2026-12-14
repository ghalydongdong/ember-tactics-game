# Ember Banner — turn-based tactics

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/ghalydongdong/ember-tactics-game/rank.svg)
![reward](https://make.fun/badge/ghalydongdong/ember-tactics-game/reward.svg)

An original canvas tactics skirmish: a 10x8 terrain grid, four banner units with move/attack ranges and damage previews, a speed turn order, and an enemy raiding force with its own AI turn.

## Play

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts`, then http://localhost:8080) and play with keyboard and mouse.

## Entry

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged).
Competition: https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600

MIT licensed. All art is drawn in code; names and design are original.
