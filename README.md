# AIGame — a little god

A self-contained, offline browser god-game. Type a word into the single
command line at the bottom and it appears in a living side-view world —
then the world keeps going on its own: fire spreads and burns, water
flows downhill and floods low ground, birds fly, beasts hunt, and
where fire meets water it looks like a fight.

**All intelligence is local.** A bundled word→trait vocabulary with fuzzy
matching resolves whatever you type (plurals and near-misses included).
No AI API, no model download, no network, no running cost — open
`index.html` and it works, even offline.

## How to play

- **One word** → a creature or object: `wolf`, `tree`, `boulder`, `storm`…
- **Two words fuse** into one being carrying traits from both:
  `stone bird` becomes a flying boulder that settles on the highest cliff;
  `fire wolf` hunts while burning; `water tree` douses flames.
- **`fire` / `water`** typed alone become raw material: fire falls, spreads
  along the ground and ignites flammable things; water pools in basins.
- **Click a being** to pluck it out of the world.
- **undo** takes back your last word · **clear** empties the scene ·
  **reset** births a fresh world on new land.
- **save** stores the world in this browser (localStorage).
  **share** copies a link encoding the whole world in the URL — a friend
  opens it as their own copy to poke at. No accounts, no live co-play.

## Run it

Any static file server, e.g.:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Or just open `index.html` from disk in a browser.

## How it works

| File | Role |
| --- | --- |
| `index.html`, `css/style.css` | Page shell: full-screen canvas, god-speech dock, help, legend. Deep indigo, bone-white outlines, chunky rounded type — system fonts only, so it stays offline. |
| `js/vocab.js` | ~160-entry word→trait presets (elements, locomotion, instinct, flammability, size, glyph), Levenshtein fuzzy + plural matching, substring heuristics for unknown words, and trait-merging for fusions. |
| `js/world.js` | The simulation: seeded procedural terrain with cliffs; a 160×96 cellular grid for fire (falls, spreads, decays, clashes into steam) and water (falling-sand flow that floods basins); entities with gravity and instincts (wander / hunt / flee / settle), predation, ignition, undo history, and RLE serialization. |
| `js/render.js` | Canvas renderer: indigo void with twinkling stars, bone-white terrain contour, flat elemental accents, additive fire glow, spawn flashes, steam/spark clash particles. |
| `js/share.js` | Save/load via localStorage and share-by-link (base64 world in the URL hash). |
| `js/main.js` | Wiring: the command input, buttons, click-to-remove, toast, legend, and the requestAnimationFrame loop. No dependencies. |
