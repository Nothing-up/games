# Nothing Up — Games

The browser game engine and cartridges (*Drake's World*, *Masaq's Reach*, *Rock Giant*, *Kraken*, *Harbour*), consumed by `Nothing-up/site` as `@nothingup/games`.

## Layout

- `index.ts` — package entrypoint
- `src/engine/` — shared game host, sandbox, persistence, replay, and playtest harness
- `src/registry.ts` — game catalogue
- `src/{drake,masaq-risk,rockgiant,kraken,harbour}/` — individual game simulations and views
- `scripts/` — playtest, voice-line, and scaffolding utilities (`new-game.mjs`, `drake-plays.ts`, `game-plays.ts`)
- `tests/drake/` — simulation tests (`node --test 'tests/drake/*.test.ts'`)

## Consuming in `Nothing-up/site`

Installed via `"@nothingup/games": "github:Nothing-up/games"`.
When changes are pushed here, run `pnpm update @nothingup/games` in `site`.
