# AIGame — a little god, in 3D

A self-contained, offline browser god-game in a blocky Roblox-style 3D
world. Type a word into the single command line at the bottom and it
appears in the world as a creature you can actually recognise — type
`duck` (or «اردک») and a yellow duck with an orange beak and flat feet
waddles in, then lives by its instincts: fire spreads and burns, water
flows downhill and floods the basin, beasts hunt their prey, birds fly.

**All intelligence is local.** A bundled word→trait vocabulary with fuzzy
matching (English **and Persian**) resolves whatever you type. No AI API,
no model download, no network, no running cost — open `index.html` and
it works, even offline. The 3D view is a tiny software renderer written
for this project: no WebGL, no libraries.

## How to play

- **Look around:** drag to orbit the camera, scroll or pinch to zoom,
  **view** resets it. Left alone for a few seconds, the camera slowly
  circles the world by itself.
- **One word** → a recognisable creature or object: `duck`, `chicken`,
  `wolf`, `elephant`, `tree`, `house`… or in Persian: «اردک» «سگ» «گربه»
  «درخت» «خانه».
- **Two words fuse** into one being carrying traits from both:
  `stone bird` becomes a flying boulder that settles on the highest
  peak; `fire wolf` hunts while burning; `water tree` douses flames.
- **`fire` / `water`** typed alone become raw material on the terrain:
  fire spreads cell-to-cell and ignites flammable things; water flows
  downhill and fills the pond basin where ducks and fish swim.
  Where they meet — steam and sparks.
- **Click a being** (without dragging) to pluck it out of the world.
- **undo** takes back your last word · **clear** empties the scene ·
  **reset** births a fresh world on new land · **sound** toggles the
  synthesized effects and weather ambience.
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
| `index.html`, `css/style.css` | Page shell: full-screen 3D canvas, god-speech dock, help, legend, camera hint chip. System fonts only, so it stays offline. |
| `js/vocab.js` | 266-entry word→trait presets (elements, locomotion, instinct, flammability, size, glyph), Levenshtein fuzzy + plural matching, Persian aliases («اردک»→duck, «سنگ»→stone…), a 1,100+-fragment compositional describer (see below), substring heuristics for unknown words, and trait-merging for fusions. |
| `js/models.js` | Blocky 3D models assembled from boxes/balls/cylinders/cones/wedges: duck (orange beak, flat feet), chicken (red comb), wolf, elephant (trunk & tusks), giraffe, penguin, crocodile, dragon, oak/pine/palm, house, sword… plus fusion modifiers (stone-grey wings, flame manes, fins). Animated: wing flap, gait, tail wag. |
| `js/world.js` | The simulation: seeded heightmap terrain (48×48 cells to start, growable to 128×128) (hills, cliffs, a pond basin, a highest peak); fire/water on the terrain grid (fire spreads & ignites, water flows downhill & pools, clash → steam); 3D entities with wander/hunt/flee/swim/settle instincts, satiation cooldowns so predators don't empty the world, undo history, and serialization. |
| `js/render.js` | Software 3D renderer: perspective orbit camera, back-face culling, sun shading with distance haze, painter-sorted faces for terrain/water/fire cones/creatures/clouds, blob shadows, spawn-flash rings, steam/spark particles, sky gradient with sun. |
| `js/share.js` | Save/load via localStorage and share-by-link (base64 world in the URL hash). |
| `js/main.js` | Wiring: the command input, buttons, orbit/pinch camera, click-to-pluck picking (screen projection + terrain ray-march), toast, legend, and the requestAnimationFrame loop. No dependencies. |

## Speaking to the environment

Some words don't spawn a being — they change the world itself. They are
checked *before* the creature vocabulary, in English or فارسی:

| word | effect |
| --- | --- |
| `earthquake` / «زلزله» («زلزله قوی» = stronger) | the camera shakes and the terrain heaves — new hills and valleys |
| `rain` / «باران» | rain falls and fills the low ground with water |
| `snow` / «برف» | snow falls and frosts the high ground white |
| `storm` / «طوفان» | heavy rain, strong wind, lightning flashes |
| `wind` / «باد» | a wind pushes beings and spreads fire faster downwind |
| `fog` / «مه» | fog rolls in and visibility drops |
| `flood` / «سیل» | the basin overflows and the lowlands submerge |
| `night` / «شب», `day` / «روز» | night falls (stars, moon) or the sun returns and the sky clears |
| `نقشه بزرگ` / `map بزرگتر` / `bigger map` (any order, either language) | the world **grows** +16 cells a step, up to 128×128 — terrain, beings and camera follow |

Typing `lake` («دریاچه») or `sea` («دریا») digs a real pond in the land
right where you speak it and fills it with water, instead of raining
material down. Earthquakes, dug ponds and map growth are all saved and
shared with the world.

## Sound

Everything you hear is synthesized live with WebAudio — spawn pops,
character chimes, explosion booms, thunder cracks, earthquake rumbles,
fireworks sparkle, splashes, and rain/wind ambience that follows the
weather. No audio files are ever downloaded; the dock's **sound**
button mutes it. Under the hood the world just queues named cues
(`boom`, `crack`, `rumble`...) and `js/sound.js` performs them.

## Famous characters

The resolver now understands celebrities — type their name (English,
فارسی, or even two words like «بن تن» / «مرد عنکبوتی», which resolve as
*one person*, never a fusion) and they walk in wearing their famous
outfit: Shrek (شرک) with his antenna ears and belly, Ben 10 (بن تن)
with the glowing Omnitrix on his wrist, Spider-Man, Batman's cape,
Superman flying with fist-first hero pose, Pikachu with lightning
tail, Mario & Luigi, Sonic, SpongeBob, Harry Potter with glasses and
scar, Godzilla vs King Kong, and Ben's aliens Heatblast, Four Arms,
XLR8, Ghostfreak and Diamondhead.

Input is forgiving about keyboards: Arabic ي/ك, the ZWNJ in «بن‌تن»,
Persian digits in «بن۱۰», and spellings like «بطمن» all resolve to the
same person. When a character is summoned a toast announces them
(«✦ شرک!»), and they survive save/share links like any other being.

## Building anything (compositional creatures)

Beyond the named vocabulary, `Vocab.describe()` decomposes **any**
typed word or phrase into a creature spec — body plan, palette,
horns/antlers, wings, tail, crest, spikes, mane, fangs, tusks, trunk,
beak, antennae, shell, scales/stripes/spots, whiskers, beard, extra
heads/eyes, accessories (crown, hat, cape, sword, gem, scarf), size
and material — from over 1,100 English/Persian meaning fragments
(`horn`, «شاخ», `wing`, «بال», `golden`, «طلایی», `giant`, «غول»,
counts like «سه سر» / "three-headed"). The lexicon covers several
hundred creature names directly — mammals, birds, fish, reptiles,
insects, sea life and people, in both languages (`giraffe`, «زرافه»,
`crocodile`, «تمساح», `phoenix`, «ققنوس»…) — plus morphology
(`-saurus` beasts, `ptera-` fliers, `hydro-`/`pyro-`/`cryo-`
elements, `-ماهی` fish), so compounds nobody listed still decompose.
`Game.Models` then assembles the model with a universal `R.creature`
builder over seven body plans: «اسب بالدار» is a flying horse,
«مار آتشین» is a serpent with flame cones, «گربه سه‌سر» has three
cat heads. Because plans, palettes, parts, counts, sizes, colors and
materials multiply, the reachable creature space runs into the
millions of distinct beings.

Whole-word seeds cover the classics (unicorn, pegasus, griffin,
hydra, phoenix, kraken, snowman, «سیمرغ», «اسب دریایی»…). Words with
no known fragments at all get a seeded *procedural* creature: the
same invented word («glorpax») always builds the same being, and
different words build different ones — a 370,105-word dictionary
probe describes 100% of sampled words into ~224,000 distinct
creatures by single words alone. Described creatures persist their
spec in saves and share links.

## Things & events (compositional objects and phenomena)

The same decompose-and-build trick covers **everything else**.
`Vocab.describeObject()` (~340 English/Persian object words across 12
archetypes — land vehicles, trains, aircraft, boats, furniture,
buildings, tools, weapons, containers, instruments, props and food)
composes a build spec from the longest meaning fragment plus color,
material (wood/glass/metal/stone/fabric), size and playful part extras:
«ماشین قرمز» is a red car, *fire truck* is a truck carrying the fire
element, *wooden throne* a flammable gold-accented throne. Any word or
phrase naming a thing — *glass bottle*, *velvet sofa*, a *winged
grandfather clock* — becomes a static, clickable, undoable entity built by
the universal `R.objectSpec` builder (169 named sub-builders: cars,
trams, blimps, pianos, castles, mosques, haunted nothing… and every
vehicle/furniture/food in between), and persists in saves/share links
through its spec, exactly like described creatures. Exact one-word
presets (`car`, `chair`, `volcano`) keep their classic models; the
object describer owns phrases and everything else.

`Vocab.describeEvent()` does the same for phenomena — 21 kinds:
*explosion* («انفجار»), *meteor, fireworks, eruption, party* («جشن»,
with confetti and guests), *tornado* (a moving dust funnel that drags
nearby beings), *tsunami, lightning, wildfire, drought, hail,
rainbow, eclipse, aurora*, plus the weather words. Intensifiers scale
it («انفجار شدید», *light rain*). When you speak, creature/object/event
descriptions compete by longest meaning hit and the winner acts:
events reuse the weather, terrain, fire and particle systems (a meteor
digs a crater, an eruption raises the peak, a tsunami floods the
basin), sky states (rainbow arc, aurora ribbons, eclipse dimming) are
drawn by the renderer, and every event is undoable. The old
flying-star placeholders for *rainbow*/*lightning* gave way to the real
sky events.

## Testing

`tests/chaos-test.js` is a seeded Node-only fuzz/stress harness: each
suite (~2,820 assertions) hammers resolution (typos, mutations,
invented words, mixed scripts), `describe()` invariants and the
creature lexicon (body-plan and trait checks for hundreds of EN/FA
animals, combination distinctness), object/event describers and
builders plus creature/object/event world arbitration, model builds, a chaotic world
(spawns, fusions, quakes, weather, map growth, 1,500 ticks,
mid-chaos save/share round-trips), the renderer at random
cameras/weather, undo/clear and garbage inputs.

```
node tests/chaos-test.js            # loop until 100 consecutive clean suites
node tests/chaos-test.js --quick    # a single suite
node tests/coverage-probe.js        # lexicon coverage vs a real wordlist
```

Failures print their exact seed for reproduction.
