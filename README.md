# Tideglass Maze — The Drowned Observatory

![Tideglass Maze](https://make.fun/badge/best-maze-game-20261212-1200.svg)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/lixiong8703/tideglass-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/lixiong8703/tideglass-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A brass-helmet diver, three flooded depths of a sunken observatory, and a
chart that fills in as you swim. In each depth, raise **3 Tide Shards ◆** to
open the **Brass Gate**, then escape through the marked **EXIT** — while
Reef Wardens patrol the corridors and tide pools drag at your fins. Every
run is **timed and step-counted**, and the side chart fills tile by tile
with everywhere you have been.

## Play

Serve it first — `node serve.ts`, then open http://localhost:8080 — no build
step, no network requests, no libraries. Pure hand-written Canvas 2D and
synthesised WebAudio sound. (Opening the file directly does not work: ES
modules need HTTP.)

| Input | Action |
| --- | --- |
| WASD / arrow keys | Swim the corridors |
| Mouse click | Chart a course — the diver follows the brass line |
| Shift (hold) | Dash, draining the stamina bar |
| P / M / R | Pause / mute / restart the run |

## What's in the game

- **Three depths** — the Chart Room, the Tide Engine, the Brass Dome — each
  a bigger seeded maze (25×17 → 29×19 → 33×21) with more wardens and pools
- **A maze you can see, a way out worth finding**: the EXIT gate is marked
  and labelled, locked behind brass bars until all 3 shards are raised
- **A map that fills as you go**: explored stone lights up on the board and
  on the side chart (`CHART n% FILLED`), with shard/exit dots once found
- **A run that is timed and counted**: clock, step counter, shard tally,
  warden hits, dash stamina and a compass to the current objective
- **Reef Wardens** patrol real BFS routes, watch you with eye stalks, and
  cost +5 seconds and a knockback on contact; tide pools slow you down
- **Click-to-chart pathfinding** with a dashed brass course line, keyboard
  always takes the helm back
- Title → three depths → escape panel with total time, steps, shards and an
  S/A/B/C grade; best escape kept in localStorage

## Screenshots

`?shot=` stages a deterministic scene (fixed seed, walked along the real
solution route): `cover` (mid-run, chart half filled, 2/3 shards),
`play` (Depth II, brass course line charted), `gate` (Depth III, gate open),
`win` (escape panel with the run totals).

## Entry

Built for the [make.fun bounty "Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200).
Serve locally with `node serve.ts` (http://localhost:8080), hand in with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.
