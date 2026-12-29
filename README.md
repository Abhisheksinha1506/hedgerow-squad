# Hedgerow Squad

![Concept art: A five-man squad holds a hedgerow as a medic tends the wounded and machine-gun fire crosses the field.](docs/concept-art.svg)

Lead a five-soldier squad in small tactical battles with cover, suppression, line of sight and flag capture.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://hedgerow-squad.vercel.app

![hedgerow-squad Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["leafy, tree, field, stone"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Local Runtime"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Five-unit squads** — three riflemen, one medic, one MG team per
  side, mirrored as an honest AI opponent.
- **Drag-select tactics** — box-select or click-select your squad,
  right-click to move; units auto-acquire and fire at visible enemies.
- **Line-of-sight combat** — raycast sight checks; hedgerows and rubble
  block both movement and vision.
- **Cover system** — tiles adjacent to hedges/rubble grant defenders an
  accuracy edge and halve suppression taken.
- **Suppression & pinning** — fire builds suppression; at 80 a unit
  pins (can't move or shoot) until it decays below 40.
- **Medic support** — heals the most-wounded ally in radius every two
  seconds.
- **Two victory paths** — capture both flags via sole presence, or
  eliminate the enemy squad.
- **Pseudo-3D presentation** — extruded terrain, unit discs with
  facing, HP and suppression bars, flag capture rings.
- **Synthesized audio** — gunfire, hits, orders, capture stingers via
  Web Audio; mutable with `M`.

## How to Play

You command the blue squad (left). The red squad (right) obeys the
same rules. Issue move orders by dragging a selection box and
right-clicking a destination — units engage any enemy they can see
and reach on their own.

Terrain is the weapon: hedgerows and rubble block sightlines, so
flanking matters, and hugging cover blunts enemy fire. Watch the
yellow suppression bars — pinned troops are dead weight until they
recover. Keep the medic alive and near the wounded.

### Controls

| Input | Action |
|---|---|
| Left-drag / click | Select units (box or nearest) |
| Right-click | Move selected units |
| A | Select all squad units |
| Esc | Quit to title |
| M | Mute / unmute |

## Getting Started

### Requirements

Any modern browser. No install; `game/index.html` works from `file://`,
though serving over HTTP is recommended.

### Run

```bash
cd game
python3 -m http.server 8000
# open http://localhost:8000
```

### Tests

The simulation is DOM-free:

```bash
cd game
node tests/smoke.js
```

The smoke test covers squad setup, map connectivity (BFS), move
orders, firefights, cover vs. open suppression, pinning, medic healing,
flag-capture victory, elimination victory/defeat, and a 90-second
stability soak.

## Game Content

One battlefield, one mission — matching the demo's scope. The 16×13 map is original: hedgerow belts, a central rubble complex, open lanes, and two flags on the mid lane.

## Project Structure

```
├── game/                  # the playable game (open game/index.html)
│   ├── index.html         # shell: screens, HUD, canvas
│   ├── css/style.css      # presentation
│   └── js/
│       ├── data.js        # map, units, tunables (GF_DATA)
│       ├── sim.js         # pure simulation core (GF_SIM)
│       ├── render.js      # pseudo-3D canvas renderer (GF_RENDER)
│       └── game.js        # input, orders, audio (GF)
│   └── tests/smoke.js     # headless Node test of the sim
├── wiki/                  # knowledge base (md + self-contained index.html)
├── docs/                  # BUILD_PLAN, PLAYTEST, KNOWN_ISSUES
├── README.md              # this file
├── DESCRIPTION.txt        # one-line repo description
├── TOPICS.txt             # GitHub topics
├── LICENSE                # MIT
└── TODO.md                # future work
```

## Development

Plain JavaScript modules on `globalThis` — no bundler, framework, or
npm dependencies. `node --check` lints; `node tests/smoke.js` is the
smoke gate. Balance lives in `game/js/data.js` (`unitDefs`, `rules`).

## Roadmap and Known Issues

See `docs/KNOWN_ISSUES.md`. Highlights: enemy AI is a mirror match
with no doctrine, units path greedily (no real pathfinding around
complex terrain), and there is one map and one mission.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
