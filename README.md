# Pinefall Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/arcueidCC/makefun-pinefall-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/arcueidCC/makefun-pinefall-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser, played under the lanterns of a
fictional timber lodge. You skip **Cedar** (teal handles) against the
**Ember** AI skip (orange handles) over 4 ends, 6 stones per team per end.
Static files only — no build step, no network requests, no libraries.

![Aiming a draw around the guard](screenshots/1-aiming-draw.jpg)
![Sweeping a stone home](screenshots/2-sweeping.jpg)
![Last stone of the match](screenshots/3-last-stone.jpg)
![End result scorecard](screenshots/4-end-result.jpg)

## Play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

## How it plays

- **Aim** — move the mouse. The dotted amber line is the true predicted path,
  simulated with the same physics that will throw the stone, including curl
  and collisions. The ring marks where the stone would come to rest.
- **Curl** — `Q` / `E`, the mouse wheel, or the − / + buttons choose how much
  the stone bends (chevrons show the direction). Curl bites harder as the
  stone slows, so draws bend late and takeouts run nearly straight.
- **Weight** — hold the mouse button or `Space` to charge the weight meter
  (ticked at guard / draw / hack / takeout weight), release to deliver.
- **Sweep** — while your stone slides, hold the mouse / `Space` or wiggle the
  mouse. Your two sweepers scrub the ice ahead of the stone, leaving a glossy
  brush trail: the stone carries farther and its curl straightens. Sweeping
  is how you rescue a light draw or hold a line past a guard.
- `H` help · `P` pause · `M` mute · `R` restart.
- **Difficulty** — the Rookie / Club / Champ button (or keys `1`–`3`) sets
  how sharply the Ember skip plays: a rookie sprays stones, a championship
  skip barely misses. Touch works too: drag to aim, press and hold to
  charge, release to deliver, hold to sweep.
- **Match night presentation** — festoon string lights over both boards,
  lantern light pooling on the ice, motion streaks and impact shockwaves
  on hard hits, a touch of screen shake, big centre-sheet callouts
  ("TAKEOUT!", "DOUBLE TAKEOUT!", "LYING 3!"), confetti over the house
  for a three-plus end or a Cedar match win, and a final stats line
  (takeouts, doubles, draws home, guards set for both skips).
- **The lodge sheet** — deeper blue ice with frozen cracks and frost
  creeping in from the boards, the club crest painted under the ice at
  centre sheet, gold-trimmed sponsor boards, and the full cast on the
  ice: the skip standing behind the house with the broom down as your
  target, the thrower settled in the hack, and two sweepers with legs,
  skates and scarves scrubbing ahead of a sliding stone. The predicted
  line glows as an amber ribbon with a rest marker, charging reads out
  the called weight (guard / draw / hack / takeout) as you hold, and
  the end-result card carries the end-by-end scorecard plus the match
  stats so far.

Real curling rules throughout: only the team with the stone closest to the
pin scores, one point per stone inside the opponent's best; the team that
does not score takes the hammer (last stone) next end; a blank end keeps the
hammer; stones short of the hog line are removed; a tied match goes to an
extra end. Guards, freezes, takeouts and doubles all emerge from the physics:
friction, speed-dependent curl, and elastic stone-on-stone collisions with
momentum transfer.

The Ember skip reads the house and calls its shot — guard, draw or takeout —
then searches angle / weight / curl combinations with the real physics to
play the call, with a little human error so every end stays winnable.

Sound is synthesized with WebAudio (slide rumble, granite clack, brush
swish, lodge-bell chime); there are no audio or image files. The pebbled
ice, wood panelling and granite speckle are generated in code from seeded
random numbers, so every load looks the same.

Deterministic showcase scenes for screenshots live at `?shot=1` … `?shot=4`.

## Layout

- `game/index.html` — page shell; loads `game/src/main.js` as a module.
- `game/src/sheet-geometry.js` — sheet dimensions, teams, weight curve.
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring.
- `game/src/match.js` — ends, hammer, turn order, shot commentary.
- `game/src/ai-skip.js` — the Ember skip: shot calls and delivery search.
- `game/src/renderer.js` — ice, house, stones, sweepers, brush trails.
- `game/src/hud.js` — scoreboard, weight meter, overlays.
- `game/src/audio.js` — synthesized WebAudio sound kit.
- `game/src/showcase-scenes.js` — frozen staged scenes (`?shot=1..4`).
- `game/src/main.js` — boot, input, game loop.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four 1280×480 renders of the game itself.

## License

MIT — see `LICENSE`.
