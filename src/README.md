# The games

The games share one small engine (27 November 2026). A game is a folder here plus one entry in `registry.ts`; the
engine does everything else. Most of the games were designed by children answering five questions.

| Game | Folder | Designed by | Engine |
| --- | --- | --- | --- |
| Rock Giant | `rockgiant/` | an eight-year-old | cartridge |
| Inky the Kraken | `kraken/` | a five-year-old | cartridge |
| Drake's World | `drake/` | the house | frame game: its own screen and sandboxed frame (the chat console uses it too), on the engine for its page, plays, report and gamepad (`drake/plays.ts`, `drake/view/pad.ts`) |

## Making a new game

1. **Ask the five questions** (below) and write the answers down in the child's own words. Those answers are the
   spec. Only change the design with their say-so.
2. **Scaffold it:** `pnpm new-game <id> "<Title>"`. This writes `src/game/<id>/` (rules, cartridge, SPEC.md), a test
   that must win, and the registry entry. The scaffold is a small working game (catch the stars, dodge the rocks), so
   the page and the tests pass from the first minute.
3. **Change the rules** in `sim.ts` towards the answers. Keep the rules pure: chance comes only from the seeded `rng`,
   and time only from fixed steps. Then plays can be recorded, watched again (R on the end card) and tested.
4. **Keep it winnable:** grow the scripted player in `tests/games/<id>.test.ts` with the game. `pnpm check` runs it.
5. **Sound:** list effects from the shared library (`public/drake/sounds`, licences in `sources.json`) in the
   cartridge's `sounds`. Use `audio.tone`, `noise` and `jingle` for quick synth sounds, and `audio.music.play(song)`
   for music made in code.
6. **A narrator** (for children who do not read yet): write `lines.ts` with `allLines()`, then run
   `uv run --with kokoro --with soundfile python backend/scripts/game_voices.py <id>`. A missing file falls back to
   the browser's own speech.
7. **Look at it** at `/play/<id>` (`#checkpoint` starts at the checkpoint, `?sandbox` runs it in the sandbox).

## The five questions

Ask them one at a time, with 3–4 picture-able choices each, and always leave room for their own answer. Each answer
maps onto part of the build.

| # | Ask | It decides |
| --- | --- | --- |
| 1 | **Who are you in the game?** (a monster, a hero, a trainer, a boss…) | the player's character, and so the actions |
| 2 | **What can you do?** (powers; pick more than one) | `meta.actions` and the touch buttons |
| 3 | **Where does it happen?** | the backdrop, the music and the obstacles |
| 4 | **Who or what is against you?** | the enemies, and the boss |
| 5 | **How do you win?** | `status()`: when the phase becomes `won` |

For a child who does not read yet, ask two more: **tap, or buttons?** (`meta.taps`, `shell: 'own'`) and **should it
talk?** (a narrator in `lines.ts`). Give the game a name only when they name it.

Rules of the house for children's games: nobody is hurt for real (knocked-over soldiers run away, sailors swim off),
little ones cannot lose, and every instruction a non-reader needs is spoken.

## Playtesting with children

Every play is kept in the browser it was played in (the last 40 per game), whether it was won, lost or given up. A
play is saved when it ends and again when the page is hidden or closed, because plays a child gave up on say the most.

1. Let them play on the device they will really use, at the play copy (`https://nothing-up-play.netlify.app/play`).
   Don't coach; watch where they get stuck.
2. Afterwards, tap **Save my plays** under each game. It downloads one small file, `<game>-plays-<date>.json`. On an
   iPad it goes to Files; AirDrop or mail it from there.
3. Read them: `pnpm games:plays -- <files or a folder> [--out reports/playtest-<date>.md]`.

The report replays every play through the game as it is now, so a play whose rules have since changed is marked
"(changed)". It shows, per game:
- wins, losses and plays given up, with the fastest and the typical win;
- how far plays got (each game's `summary().reached`);
- controls nobody ever used: a power they never found;
- waits over 10 s with nothing pressed, held or tapped: where the game lost them.

Tune from the plays, not by feel, and keep the scripted players winning.

## How it fits together

```
registry.ts           every game: title, blurb, where it lives, trust ('house' or 'outside')
engine/types.ts       the cartridge: meta, create(svc) -> { step(input), draw(ctx), status() }
engine/host.ts        canvas, fixed-step loop, pause, full screen, sound switch, title/pause/end cards, bests, replays
engine/input.ts       actions, not keys: keyboard, touch buttons, gamepads, taps, and drags (a tapping game also
                      gets `point`, where the finger is held, and `flings`, drags let go of; both are recorded)
engine/audio.ts       one sound graph: shared samples, synth, music in code, the narrator
engine/kit.ts         particles, comic words, rocks, gears, bars, cards
engine/record.ts      a play as seed + input log, and playing it back
engine/harness.ts     playing a cartridge with no screen, for tests
engine/sandbox.ts     running a game from outside the house in a sandboxed frame
engine/plays.ts       every play kept in the browser (with its device and any error); Save my plays
engine/assets.ts      pictures and sounds counted as they arrive: the host's loading card waits for them (use gameImage)
engine/keep.ts        a child's things (gems, stickers, bests, drawings, voices) saved to a file and loaded back
engine/report.ts      the playtest report; a frame game brings a PlayReader (registry `reader`)
```

**Tablets and phones** (28 November 2026). Full screen first fills the window (works in every browser, including
child-safe browsers that refuse the real thing), then asks for the browser's full screen on top. On a touch screen
starting a play fills the screen by itself. A ❚❚ button on the picture holds pause, sound, full screen, watch again and
start again. Give a game `howToTouch` lines when its `howTo` names keys, fetch pictures with `gameImage`, and add a
`preload()` for pictures a play fetches later than create() or drawTitle().

A **frame game** (`kind: 'frame'`) brings its own screen in its own sandboxed frame, as Drake's World does with its
RTS interface. It joins the engine by registering, by handing its plays to `savePlay` (in its own format under
`native`, with a reader that replays them for the report), and by reading gamepads through `engine/input.ts`.

**Games from outside the house** (another child's, a model's) get `trust: 'outside'` in the registry. They always run
from their bundle (`pnpm run games` builds `public/games/<id>/sandbox.js`) in a frame with `sandbox="allow-scripts"`
and `default-src 'none'`: no storage, cookies, API or network. The page keeps their bests from postMessage. Read the
code before listing one; the sandbox limits what it can reach, not what it shows.
