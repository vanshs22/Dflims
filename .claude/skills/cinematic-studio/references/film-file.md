# The film file

One `film.json` describes the whole short. `scripts/film.py` checks it, speaks it and renders it. Nobody writes three.js. `film.py new <name> --shape <shape>` gives you a finished starter in that shape: keep its form, replace every line and picture.

## Top level
`loop` (true: the end runs into the start, see story.md), `title`, `remember` (the one sentence a viewer repeats), `question` (what the first picture makes people ask), `sources` (2+), `watermark` (small text in the top left corner, off by default), `voice` {name, speed, outro}, `music` (a file in `assets/music/`), `scenes`.

## Causality DAG
`causality_dag`: the causal chain the pictures must show, as ordered stages. Set `"medical": true` (or `"mechanism": true`) on a film that explains a body or a machine: it then must have one.
```json
"medical": true,
"causality_dag": [
  {"id": "swallow", "zone": "throat", "things": ["magnet"], "mode": "external", "say": "you swallow"},
  {"id": "travel", "zone": "bowel", "things": ["magnet", "loop"], "mode": "inside_lumen", "say": "into your bowel"}]
```
`things` are cast names. `say` is a run of words from the script; the stage's window goes from the first of them to the end of that line. `mode`: `inside_lumen` (each thing, other than the gut itself, stays within 1.05 x the radius of a `gut` centre line), `external`, `clinical`. `scripts/causality_check.py <project>` fails when stages are out of order, a thing is never on screen in its window, or it floats outside the lumen. It reads what `film.py look` measured; `film.py final` runs it and stops on a fail (`NOGATE=1` overrides). `film.py contact <name>` renders the beat stills to `review/qa_contact_clean.png` and `qa_contact_labeled.png`.

Which parts touch, hold or drive each other is not written here but as `rules` in `director_plan.json` (references/science.md, "Any topic"). They reach a thing by its cast name and a part of it as `thing.part`: a build part's `name`, or an object's `name` in a custom file or downloaded model.

## Scene
- `world`: `{"is": "studio", "color": "#62C6F2"}` (default, plain and bright), `room` (floor, wall), `place` (sky), `micro` (color, fog), `space` (black, stars), `car` (a moving road; pose `drive`), `clinic`, `body` (inside someone; color, edge). `workshop` (machine hall with lamps and windows: the place for anything metal; color, floor), `land` (`kind`: grass desert snow rock mars moon lava; `relief` metres of hills, `trees`, `rocks`, `fog` 0 to 1), `sea` (`waves` metres; only its surface shows, so use it for things on top, never to show sinking), `city` (a street; `tall`, `"night": true`). Any world also takes `"mood"`: warm, cool, danger or mystery (colour and darkened edges); pick it from what the story feels like there. In all of these the middle is flat ground at height 0: stand things there. `"light": 0.3` on a world makes it darker (1 is normal). `"sharp": true` on a scene keeps the whole depth in focus.
- Scene `"light"` (next to `world`): `clinical_blue_grid` (bright room with a blue grid floor), `bright_studio_cyclorama`, `daylight_diorama`, `dramatic_space`. A near-black studio gets the cyclorama by default. (A number in `world.light` still dims the lamps.)
- `"atmosphere"` on a scene or a beat (names in visuals.md): a beat's holds until another beat names one; a scene's covers it from the start. It replaces the scene's lights; `"light"` still gives the floor, `world.light` still dims.
- X-ray: `{"is": "xray", "at": [x, y, z]}` is a radiograph of a real adult trunk (BodyParts3D spine, ribs, pelvis, thigh bones, CC BY 4.0: credit it; soft-tissue shadow, gas, grain) on a dark film; true size in metres, zero = middle of the belly, `"plate": false` removes the film. Look `from` the front. Show anything foreign inside with `"inside": [{"thing": "<cast name>", "at": [x, y, z]}, {"size": 0.02, "at": [x, y, z]}]`: that object's own shape in solid white at its true size (cast it in the same scene with `"hidden": true` to keep it out of the world; `"size"` metres overrides its longest side, `[w, h, d]` without a thing is a block, `"rot": [degrees]` turns it; never under 3.5% of the belly width). `"metal": [[x, y, z, radius], ...]` is small beads, shown at 3 to 5% of the belly (`userData.probe()` gives `magnet_frac_of_abdomen`).
- Radiograph any object: `"xray": true` on a prop, custom or other thing (a machine, a suitcase): walls add up, edges glow, metal parts come out denser. Give it a dark world. `"mat": "xray"` (bone), `"xray-tissue"`, `"xray-metal"` force one look.
- Swallowing: `{"is": "head", "at": [x, y, z], "size": 4}` is a real person's head and neck cut down the middle, facing left, with their own face, teeth and hand (needs `assets/cast/man_casual.glb` from make_character.py; another one with `"model"`) (zero = back of the mouth; size 1 is life size, about 0.3 m tall). `{"who": "head", "act": "swallow", "bead": "mag1"}`: two fingers lay that thing on the tongue, lips close, tongue and larynx lift, the epiglottis covers the windpipe, the bead goes down the gullet and stops at its lower end. One bead takes 1.6 s (`over`); start the next 1 s later. The head moves the bead, so give the bead no `hidden`, `move` or `stick` before that; until its swallow it is out of sight. Bead radius about 0.0055 × `size`. Look `from` [-20 to -40, 6] so the far half of the face shows, at `size` 0.34 × the head's, a little left of it, so the fingers show. Parts to look at: `head.mouth`, `head.tongue`, `head.throat`, `head.exit` (the cut end of the gullet: its hollow is 0.0084 × `size` wide in radius, so start the next `gut` there with that radius, or cut to one). Checks read `userData.probe()`: lip_close, larynx_lift_m, epiglottis_deg (both of a life-size head), inside_oral, beads [{name, path_u 0 to 1, pos [x, y, z] in the world or null before its swallow}], events [{name: "gulp", t (film seconds), bead}].
- A thing with `"cut": {"axis": "z", "at": 0, "color": "#C9545E"}` is sliced, the cut face painted that colour; it needs closed meshes. `{"who": "x" or "x.part", "act": "glow", "to": "cold", "amount": 1}` lights the working part from inside (`amount` 0 puts it out): use it before reaching for an arrow or a label.
- `cast`: name -> thing.
  - `person`: model, pose, face, at [x, z], turn. Ready models: `man_casual` `woman_casual` `man_suit` `woman_suit` `worker` `old_man` (dressed, with shoes; the suits also fit the last 150 years), `h1` to `h4` (T-shirt and shorts, for body topics). Anyone else: `make_character.py <name> --sex --age --skin --hair --clothes --shoes` (`--list` shows the choices). Also `look`, `open`, `touch`, `swell` {place: [amount, size]} for how they start, `hairColor`, `gloves`, `outfit`, `cap`, `mask` (colours: one model can be a patient and a surgeon).
  - `prop`: model (`fetch_assets.py prop`), at, turn, height.
  - `organ`: of (a person), part (heart lungs liver stomach gut kidneys esophagus pancreas spleen bladder brain). Seen through open skin.
  - `windpipe`: a ringed tube that can bulge and tear (`torn`: starts with a hole; path from `lungs` adds the two branches). `air`: a stream of air inside the body. Same fields as a nerve, plus `side` [x, y, z], the way a tear faces.
  - `puff` `droplets` `bubbles` `sparks` `dust` `blood`: at (a place), dir or to, size, speed, spread, color.
  - `fire` (lights what is near) `smoke` `steam` `splash` `rain` `snow` `pollen` `jet` are sprays too. `"on": true` runs from the start; `area` [wide, deep] spreads the source, as for rain. `water` {size}: a tank, `fill` is the level. `crowd` {count}: people in rows, `fill` colours that share of them. `custom` {file}: your own three.js file. `skinblock`: a cut block of skin, fat and muscle that `fill` puffs up with air. `rice` `scalpel` `scan` (a ring) `fog` (on a window).
  - Operating room: `grasper` (`at` = the middle of what it holds, `dir` [x, y, z] where the shaft runs off, `grip` = width of what it holds in metres, `fill` 1 = starts open). Verbs `open` and `close`; `"close"` with `"grab": "one"` (or a list) carries those things from the moment the jaws are shut until `open`: move the grasper with `move`. They stay where they are until then. `"from": "loop"` names what they are taken out of (any thing in the cast), `"join": true` lets things gripped together close up until they touch. `tray` (`at` = its floor, inside 0.36 × 0.24 m): beads land with `{"who": "coin", "act": "fall", "onto": [x, tray y, z], "stay": true}`: `stay` makes them bounce, damped, where they land instead of rolling off to the floor. `theatre` (`at` = the work): lit slate wall, operating lamp, teal drape `drop` metres below (default 0.22); `"field": [0.44, 0.34]` hangs the drape round the work instead, with an opening of that size and the lamp over it, so only what lies in the opening is seen. The cloth stands up to 0.14 m in front of its `at`: keep a tray 0.3 m in front. Use it on `"world": {"is": "studio"}`.
    - Taking something out, in the order a viewer needs: the thing seen inside, one grasper holds the edge and pulls while the opening grows (`tear` on a bowel, `fill` on a lid), a second reaches in and shuts, draws out, the wall settles, `open` over the tray. A coin out of a bowel: `{"who": "hold", "act": "close", "on": 0.4}`, `{"who": "hold", "act": "move", "on": 0.6, "to": [-0.09, 1.05, 0.1], "over": 0.4}`, `{"who": "loop", "act": "tear", "on": 0.6, "amount": 0.9, "over": 0.4}`, `{"who": "grab", "act": "move", "on": 0.7, "to": [0, 1, 0.02], "over": 0.5}`, `{"who": "grab", "act": "close", "on": 1.2, "over": 0.2, "grab": "coin", "from": "loop"}`, `{"who": "grab", "act": "move", "on": 1.5, "to": [0.05, 1, 0.24], "over": 0.6}`, then `open` and `{"who": "coin", "act": "fall", "onto": [x, tray y, z], "over": 0.25, "stay": true}`, landing `over` seconds after the jaws open or a little later. All of it can `"stick"` to a place such as `"loop.pinch"`: `at` and `to` are then distances from it (`onto` never is).
    - Set `grip` to the width of what is held, all of it together. A grasper with a `grab` reports `userData.probe()`: {bead: what it holds, tip_to_bead_m, grip 0 to 1, opening: is the `from` thing open, events: [{name: grip or tray, t}]}.
  - `gut`: a soft thick-walled tube of living tissue (bowel, gullet, vessel wall close up). `path` [[x, y, z], ...] from its `at`, `radius` of the hollow (default 0.1; a list such as [0.04, 0.12, 0.06] spreads along the path into bulges), `wall` (0.4 × the widest radius), `"shape": "gullet"` (ribbed food pipe, 1 m long) or `"stomach"` (J-shaped bag, `fluid` 0 to 1 of its height in amber; both bring their own path, anything you give wins), `window`: degrees cut open towards the lens (130 is good), or {"open", "from", "to" (0 to 1 along it), "face" [x, y, z]}; the cut edge shows mucosa, muscle and serosa. `"sss": true` lets light shine through thin wall (slower; for a real GPU). Verbs, each with `on`, `over`, `amount` (0 to 1, 0 undoes):
    - `peristalsis`: rings of squeeze run along it, `speed` waves a second.
    - `pinch`: the wall is drawn `toward` another gut's name or a point [x, y, z] and pressed flat there. For two loops crushed together give each one `pinch` toward the other. `at` (0 to 1) picks the place when there is no `toward`.
    - `ischemia`: starts at the clamp contact only and spreads out as a round patch: 0 to 0.35 a pale blanched ring round the contact, 0.35 to 0.75 the capillary pulse stops and dark plum spreads outward, 0.75 to 1 a dead dark centre that goes soft and, above 0.92, tears open by itself. Take 2 s or more.
    - `tear`: a ragged hole with everted red lips opens towards the lens, dark inside. The window closes round that spot at the first `ischemia` or `tear` key, so the hole is in whole wall; put that key on a cut, and show what is inside before it.
    - Look at `"loop.pinch"` for the squeezed spot. Two U-shaped loops read as two when a gap about one `radius` wide is left between their outer walls.
  - `leak`: what comes out of a tear: thick amber-green drops that sag on a strand and fall, and sharp specks. `"stick": "loop.hole"`; `fill` 0 to 1 starts it. Use it for any fluid leaving a hole, never a spray or a cone.
  - `tract`: the whole way of a swallowed thing as one tube: pharynx, gullet, stomach (amber fluid; a bead leaves the gullet, falls through the air and meets the surface with a ripple and small bubbles), pylorus, five coils of small intestine at three depths with circular folds, dim loops behind. One flat window faces +z along all of it, in front of the centreline, so beads lie inside a deep half-pipe. `at` is its middle; it is 2.5 m tall at `unit` 0.24 (metres per unit; do not use `size`), so give `at` a height of 1.5. `fluid` 0 to 1, `window` degrees, `wall`. Keep one tract through a scene and move the camera, so the picture never jumps to another organ. Verbs `peristalsis`, `ischemia`, `tear` as for a `gut`, and:
    - `travel`, on the bead: `{"who": "mag1", "act": "travel", "along": "tract", "to": 0.4, "on": "slide", "over": 2}`. `to` is 0 to 1 or a place: pharynx gullet cardia stomach pylorus coil1 to coil5 clampA clampB. Only forward. The bead needs `radius` in the cast (0.026 is good) and rolls along the lining. It starts from the point nearest to its `at`; `"over": 0` puts it straight at `to` (use it in a camera's `set`).
    - `clamp`, on the tract, `amount` 0 to 1: bends the 3rd and 4th coil together. Send the bead ahead to `clampB` first and keep the one behind at 0.60 or less until the clamp starts (the check wants 0.18 between free beads), then send it to `clampA`; at 1 each is locked on its own wall. A partial amount (0.3) shows the pull before the snap: both walls lean toward each other, faint field lines join the beads.
    - `tear` after a `clamp` opens a ragged gap through both squeezed walls, with the beads on either side. `"stick": "tract.hole"` puts a `leak` on the tear. It seeps as thin wisps and soft clouds.
    - Look at `"tract.clamp"` or any place, `"tract.cardia"`. `userData.probe()` returns {junctions: [{name, gap}], travellers: [{name, u, loop, contact_dist, limit, pos, radial, in_front_of_cut}], depth: {z_range, xy_span}, events: [{name: splash, clack or tear, t}], pulling, clamped}, in metres; put the splash sound at the `splash` time; a bead is right while `contact_dist` <= `limit`.
  - `nerve` `artery` `vein` `airway`: of (a person), path (places on the body), branches, squeezeAt. Seen only through open skin.
  - `ball` `box` `cylinder` `ring` `cone` `arrow` `pencil` (for showing how small something is): color, size, at, hidden. `stick: "man.kneeR"` makes it, or any `ready` or `build` object, ride on a place (`man.handR`: in the hand); `at` is then the distance from it.
  - `planet`: kind (earth moon mars jupiter sun), size (1 = 1 m across), at. `fill` 1 puts its light out; the Earth then shows its city lights. `orbit` {r, speed (rounds a second), start and lean in degrees} makes it circle `at`; the act `fly` lets it go in a straight line.
  - `lock`: a cut-open pin lock. `fill` 0 no key, 1 key in, 2 turned. `"wrong": true` cuts the key wrong: the pins miss the line and it glows red. Its parts are listed under "Part names".
  - `helmet`: a glass bubble helmet, `stick: "man.head"`; `fill` mists it.
  - `ready`: a finished object, `"model": "printing-press"`. `"words": {"card": "163 marks"}` fills in its named labels, and the action `write` (`part`, `to`) changes them on a word: a price that jumps on the card itself says more than large text above it. `film.py list` says which there are, how large, and what `fill`, `run` and `flow` do to each. `at` is the spot on the floor. Look here first.
  - `stream`: many copies of a finished object flying from `at` to `to`: `{"is": "stream", "model": "banknote", "at": [1.6, 0.4, 0.3], "to": [0, 0.2, 0], "count": 40, "each": 0.4, "spread": 0.25, "arc": 0.4}`; the action `flow` starts it. For money pouring in, books, coins, letters.
  - `build`: any other object, made of parts. See "Build an object" below. Do this for every object the story is about: a bare `box` on screen looks like a white board, not a window. How to make it look real: references/build-real.md.
  - Shapes and parts take `mat`: plain paint plastic rubber paper wood wet ceramic concrete, metal steel brushed iron chrome copper brass gold rust, glass glow.
- `beats`: one line of speech and one picture each.

## Beat
`say` the line. `see` what a person with the sound off understands. `cam`, `do`, `sfx`, `hit`, `quiet`, `music`, `big`, `tag`, `key` (the one yellow word in the captions), `pace` (this line read faster or slower, 0.85 to 1.2), `gap` (silence after the line).

`on` = a word from the line, or seconds from its start. `over` = how long it takes.

- `cam`: **name what must be seen and let the camera measure**: `{"look": ["press", "bread"], "size": "fit", "from": [30, 10], "cut": true}` keeps all of them in the picture from the start to the end of the shot, above the captions. Never guess a point in space for a thing that has a name. The picture is tall: two things side by side come out small, so put one behind the other (0.6 m further back) and look from 30 to 50 degrees round, or show them one after the other. All fields: look ("man.footR", or a list of names), size (detail, close, medium, wide, huge, metres of height, or `fit`: just far enough to see the whole thing or part), from (front, front-left, left, back, above..., or [degrees round, degrees up]), cut, `push` (slow move in while it holds), `shift` [x, y]. `push` is how much the camera creeps in during the shot, a small number (default 0.02; 0 holds still).
    - `"move"`: `dolly_in_slow`, `orbit_45`, `macro_dive`, `pull_back_reveal` or `follow` (stays on the subject), run over the whole shot. Every shot also drifts like a hand-held lens. Without `"cut": true` the camera flies from the shot before, also into a new scene with the very same `world` (unless that scene has `enter`, or it is too far away).
  - `set`: [actions] that are already true when the shot opens. Anything that changes between two pictures (a hidden prop, a turned head, another colour) goes here, or the shot opens on the old picture for a moment.
- `do`: who, act, on.
  - person: pose, face, move, turn, look, colour, clear, open, close, pins, calm, touch, letgo, swell, sneeze, flinch (struck: head ducks, face tightens; `amount`), react (`to` lookup: head and eyes go up to `at`; hit: recoils and a hand goes to the temple; relief: breathes out and looks at `at`). `reveal` (or `"reveal": true` on the cast entry to start with it) is for a calm standing person who feels nothing yet: the skin and clothes over the belly fade smoothly to a see-through window with the lower ribs and loops of gut beneath, two pinched together and softly glowing; `close` shuts it, `amount` 0 to 1 is its size. Use it, never a glow sprite stuck on the shirt. Frame it from the front, `"look": "man.belly"` or `man` in `fit`. `open` with legR, legs, armL, torso, head or bust (head and chest) turns only that part to glass; body turns all of it. `"bones": false` hides the skeleton, brain and head vessels, so one organ is easy to see.
  - `reveal`: a round, soft-edged glass window in the skin and clothes, to show what is wrong inside. `{"who": "man", "act": "reveal", "part": "belly", "inside": "gut", "press": "R"}`. `part`: any place on the person (head, chest, belly, handL, thighR, ...). `inside`: `gut` (default), `bones`, or the name of a thing in the scene's cast (any prop, model or shape; give it `"hidden": true`, it is shrunk into the window) or of an `organ` cast entry (stays at its true place: chest or belly). `spot`: a pulsing red trouble spot (on by default with `gut`). `press`: "R" or "L", that hand rests beside the window; use the other side's hand for an arm, and no hand reaches a leg of a standing person. `amount` 0 closes it. For the reaction add pose `hurt` and face `pain` (or `strain`). A head window makes the whole face and hair go: show the face first, then the window. A long thin thing can stick out of an arm or leg: keep those insides small.
    - `touch`: `to` any place on anyone, `hand` R or L. `"how": "press"` points one finger; without it, finger and thumb pinch. The hand stays there while both move. On the neck, cheek, chest or face without a `how`, the whole hand rests flat. `letgo` ends it.
    - `swell`: `part` any place, `amount` and `size` in metres; amount 0 takes it back. Up to six places at once.
    - `crackle`: air popping under the skin at `part` for as long as `over`.
    - `sneeze`: the whole thing in one line. `on` is the burst, `lead` how long it builds, `then` the face afterwards (`relief`).
    - `open` with `"bones": false` stays without bones when it opens again.
    - To dress someone in a suit: `colour` with `part` armL, armR, legL, legR.
  - nerve, vessels, air, windpipe: flow, stop, squeeze, release, storm, calm, show, hide, grow, colour, bulge, tear, heal
  - sprays: burst, stream, stop, colour. Organs: show, hide, grow, colour, clear, pulse, calm
  - **Falling and breaking** (props, shapes, builds, ready objects):
    - `fall`: true gravity. **`on` is the moment it lands.** `onto` is a place on a person (`man.forehead`, `man.crown`, `man.shouldertopL`, `man.handR`), a thing (lands on what is really under its middle, a curved top too), `[x, y, z]`, or left out for the floor. It starts at its `at` (or `from`). `drag` top speed in m/s (penny about 11, leaf 1, steel ball 0), `over` seconds the fall is on screen, `tumble` turns a second, `bounce` 0 to 1. `sink` metres it stabs in after touching (a pen in gel: 0.2; no bounce then). **`slowmo` 0.8** makes the last half metre (`near`) take that long, so the eye sees it arrive: use it for every hit that matters.
    - `break`: flies apart into pieces that stay where they drop. `pieces`, `power` (1 = a melon dropped, 2 = shot), `inside` the colour of what was in it.
    - A hit is three things on one word: `fall` (or `move`) `onto` it, a `hit`, and the answer (`flinch`, `break`, `squash`).
  - props, shapes and builds: `move` (`to` [x, y, z]), `turn` and `tilt` (`to` degrees), `grow` (`to` times), `colour` (`to` a colour, `amount` 0 to 1, `glow`), `fill` (`amount`), `run` (`speed`: its machine parts turn), `flow` (`amount`: current in its wires), `stop`, `spin` (`speed`: the whole thing turns), `shake` (`amount`), show, hide
  - Every `colour`, `face`, `pose`, `look` and `move` says where it goes with `to`. `film.py check` names a field that an action does not know.
- `hit`: "word" or {"on", "play"}: the camera jolts and a heavy sound lands. `play` picks the sound, `amount` the shake, `squash` names a thing that gives and springs back. Too many and none feels heavy.
- A beat may set `"captions": "top"` to move the words away from something low in the picture.
- Night outdoors: `{"is": "place", "color": "#2C466E"}` with no `sky` is a plain dusk sky; keep `light` near 1. Below 0.6 people turn black.
- The `turn` of a whole object or person is one number of degrees. Three numbers are only for the parts of a build.
- Floating and sinking: use the `water` tank, seen from the side, so what goes under stays visible. `water` is a tank; put a floating object's `at` height at the water surface and check `look.jpg`. The ready `ship` sits at its waterline.
- `"chase": true` on a camera: it stays exactly on a fast thing, and the world rushes past. Size about 10 times the thing (a penny: 0.2 to 0.5), seen from the side of the tower (`from` [80, 25]).
- `skyscraper` world: a street with a real tower beside it. Its wall is the plane x = -2.5 with windows and floor ledges; `tall` (200 m) is the roof. A man stands at [0, 0]. Whole tower: `look` [-2, 40, 0], `size` 120, `from` [55, 3]. Over the edge: something at [-2.2, 201, 0] seen `from` [90, 60]. Cars and lamps give the scale.
- Ready things at their real size: `penny` (19 mm), `melon` (30 cm), `dummy-head` (a head cut in half), `gel-block` (testing gel on a bench). Never `grow` a small thing; bring the camera close.
- `arrive` (a thing with `"hidden": true`): flies in from `from` (metres away, `[x, y, z]`) and is seated at its `at` on the word; `over` is the flight time.
- **Air made visible:** `{"is": "airflow", "size": 0.075, "stick": "penny"}` in the cast: thin lines rush up and part round the thing. They follow its real speed: nothing under 1 m/s, so air never hangs on a thing that lies still. Size about 3 to 4 times the thing. Put it in every shot whose line is about air or drag; `show`/`hide` it to make it appear on the word.
- **A falling shot that looks like falling:** `"chase": true` on the camera (or `look` at the falling thing): speed lines and a buffeting camera come by themselves, and the tower's sills, boxes and ledges rush past. A thing that only `move`s a few centimetres hovers, and `look` fails it.
- **A number beside its thing:** `"big": {"text": "25 mph", "on": "twenty", "at": "penny"}` is a small badge with a line to the penny; the captions then leave the number out.
- A head to hit: `dummy-head` is a clean side-view cross-section (skin, skull, brain, spine), crown at 0.46 m, facing right. Film it from the front (`from` [-30 to 30, 5 to 20]); `break` it for the myth.
- What goes in and what bounces off: `gel-block`, top at 1.0 m. `{"who": "pen", "act": "fall", "onto": "gel", "on": "deep", "drag": 90, "sink": 0.2}` with `{"who": "gel", "act": "fill", "amount": 1, "on": "deep", "over": 0.1}` stabs the pen in and draws the track it cut. Look at `gel.block`, size about 0.6.
- **Arrows have names:** every cast `arrow` needs `"label": "GRAVITY"` or `look` fails. With `stick` it stands flat to the lens and its `at` goes along the picture's right and up, so equal forces are drawn equal.
- **The first scene says where we are:** `"is_establishing": true` on scene 1, in a world or with objects a stranger can name; `look` fails without it.
- Camera effects, on a beat: `"slow": "word"` or {"on", "for", "rate"}: things move in slow motion while the voice carries on. `"split": {"with": "thing", "size", "from", "on", "for", "labels": ["MYTH", "REAL"]}`: the camera's picture on top, the second view below; frame both wide, only the middle half of each shows. `"callout": {"at": "thing.part", "text": "VALVE", "on", "for"}`: a ring and a named line.
- In `cam`: `"eye": "man.head"` or "thing.part", with `cut`: the camera sits there and looks at `look`.
- On a scene, `"enter"`: whip, zoomblur (a dive into the next picture), flip, dissolve, smash, or wipe (something dark passes the lens). Most scenes just cut.
- On a world, `"haze": 0.5`: far things fade away. Captions move up by themselves when a head is behind them.
- `big`: `size` is the letter height in pixels (default 250). {"text": "20×", "on", "for", "size"} or {"count": [1, 5], "label": "WEEK", "over"}: large yellow text for the one number worth seeing. {"gauge": 20, "text": "up to", "base": "normal sneeze", "on", "over", "for"}: a column that climbs from 1 to 20 times something people know.
- `music`: {"level": 0.6, "on"} or {"play": "assets/music/x.mp3", "on"}: the score rises, falls or changes with the story.
- `tag`: "BMJ Case Reports, 2023" or {"text", "on", "for"}: a small note at the top.
- `sfx`: [{"play": "pop-small-in", "on": "word"}]. `quiet`: true, or {"on", "for"}: the music drops out before a big moment. `sfx` also takes `gain`, `dur`, `pan` or `from` (a place; the sound comes from there). Layered sounds made by the skill: blast thump rip hiss squash creak crackle riser (a rising swell: end it on the reveal word), and with `dur`: wind (rises then holds: a fall), flutter (a flat thing tumbling), whistle (a dive); short: click (a pin, latch or switch seating), tink, clink, crack (a hit). Which sound for which moment: references/sound.md.

Places on a person: head brain face eyes mouth neck chest heart belly back spine spinelow body, and with L or R: shoulder elbow wrist hand hip thigh knee kneeside calf shin ankle foot heel sole toe1..toe5, cheek neckside. Also nose nosein mouthin throat throatback windpipe windpipelow neckfront lungs.
Poses: drive drive_inhale drive_sneeze shrug hold_up stand sit sit_crossed sit_lean rub_foot hop think point hands_up reach kneel lie walk inhale sneeze brace ache (a hand on a sore belly) hurt (upright, head a little down: use with `reveal` + `press`).
Faces: neutral sleepy alert wired happy crash burn asleep relief strain tickle sneeze shock pain.
Colours: danger blood cold answer nerve air pressure numb dead alive, or "#hex".

A wrong name stops the run with the list of right ones. `film.py list` prints every person, prop, world, object, material and sound. `film.py object <name> <thing>` shows one object by itself.

## Build an object
`{"is": "build", "at": [0, 1, 0], "parts": [...]}`. Parts are placed from the middle of the object, in metres, x right, y up, z towards the camera. About 0.5 to 1 m high is easy to film whatever its real size.

| Part | Its own fields |
|---|---|
| `box` | `size` [wide, high, deep], `round` (corners of the front), `holes` [{"at": [x, y], "size": 0.02 or [w, h], "round"}] go right through from front to back |
| `ball` | `size`, or [x, y, z] for an egg or a disc |
| `cylinder` | `size` [across, high], `top` (across at the top; 0 makes a cone), `sides` (6 = a bolt head), `open` (degrees cut out at the front) |
| `shell` | a housing or pipe: `size` [across, high], `wall`, `open` |
| `coil` `spring` | `size` [across, high], or [wide, high, deep] for a square coil; `turns`, `layers`, `thick` |
| `gear` `fan` | face the camera: `size` across, `teeth`, `hole`; `blades`, `twist`, `hub`, `wide` (slim blades, as on a wind turbine); both `deep` |
| `outline` | any flat shape made thick: `points` [[x, y], ...] drawn facing you, `deep`. A hull, roof, blade, flag |
| `label` | `text`, `size` (height), `wide` (the room it has: long words get smaller), `color`: a letter or word painted on, faces the camera. For what the real thing carries too: N and S on a magnet, a brand-free plate, a gauge scale. Never to explain a bad picture |
| `group` | `parts` that stay together; `spin`, `axis`: they turn when the object is told to `run` |
| `ring` | `size` across, `thick`; it faces the camera, `turn` [90, 0, 0] lays it flat |
| `lathe` | `profile` [[radius, height], ...] from bottom to top: bottle, bulb, bowl, wheel, rocket; `open` |
| `tube` | `path` [[x, y, z], ...], `thick`: pipe, wire, rope, handle; `flow` 1 or -1 lets current run in it |

Every part: `name`, `at`, `turn` [degrees x, y, z], `color`, `mat`, `fog` (glass, 0 to 1), `repeat` {"n": 4, "step": [0, -0.04, 0]} or {"n": 8, "around": "x"} (in a circle), `clear` (0 to 1, gone), `light` (a lamp: 2 lights a table, 8 a room), and `to`: where it goes when the object's `fill` reaches 1: {"at", "turn", "color", "fog", "clear", "light", "scale"}. `to` can be a list; then `fill` 2 is the second state. That is how things open, come apart, light up, mist over, pump or break. The camera can look at a named part: `"look": "window.middle"`.

An airplane window that comes apart into its panes (`fill` 1):
```json
"window": {"is": "build", "at": [0, 1.1, 0], "parts": [
  {"is": "box", "name": "wall", "size": [0.9, 1.1, 0.08], "round": 0.05, "mat": "plastic", "color": "#D8D2C6", "holes": [{"size": [0.36, 0.52], "round": 0.16}]},
  {"is": "box", "name": "outer", "size": [0.4, 0.56, 0.012], "round": 0.18, "mat": "glass", "color": "#BFE6FF", "at": [0, 0, -0.03], "to": {"at": [0, 0, -0.5], "color": "#FF8A7A"}},
  {"is": "box", "name": "middle", "size": [0.4, 0.56, 0.012], "round": 0.18, "mat": "glass", "color": "#BFE6FF", "holes": [{"at": [0, -0.17], "size": 0.02}], "to": {"at": [0, 0, -0.25]}}]}
```
A light bulb that lights (`fill` 1):
```json
"bulb": {"is": "build", "at": [0, 1, 0], "parts": [
  {"is": "lathe", "mat": "glass", "color": "#FFF4D6", "profile": [[0.07, -0.12], [0.09, -0.06], [0.2, 0.12], [0.2, 0.28], [0.12, 0.39], [0, 0.42]]},
  {"is": "cylinder", "size": [0.15, 0.16], "mat": "brushed", "color": "#C9CDD2", "at": [0, -0.2, 0]},
  {"is": "ring", "size": 0.155, "thick": 0.02, "mat": "metal", "color": "#AEB4BA", "at": [0, -0.15, 0], "turn": [90, 0, 0], "repeat": {"n": 4, "step": [0, -0.035, 0]}},
  {"is": "tube", "path": [[-0.05, -0.1, 0], [-0.06, 0.1, 0], [0, 0.2, 0], [0.06, 0.1, 0], [0.05, -0.1, 0]], "thick": 0.008, "mat": "glow", "color": "#3A2A20", "to": {"color": "#FFC24A"}}]}
```
- First show the whole object from the side people know, so they recognise it. Then turn, open or cut it.
- To show the inside, build only the back half, or give the front a `to` that moves it away.
- Air, heat, sound and force are invisible: show them with a spray (`jet`, `puff`, `dust`), an `arrow`, or a part that bends, never with bars.
- Put a person next to it (hand, face, body) at least once: it tells the size and why it matters.
- Put it in its place: `room` or a wall part behind it. An object alone on plain colour is a diagram.

## Part names

`thing.part` (scene `rules`, `glow`, `look`, `callout`, `cut`, `mech`) takes these names:

| thing | parts |
|---|---|
| `lock` | `body` (housing), `barrel` (turns), `key`, `pin1`-`pin5` (lower), `driver1`-`driver5` (upper), `spring1`-`spring5`, `line` (shear line). Numbered left to right as seen from the front |
| `helmet` | `glass`, `mist`, `ring`, `seal` |
| `planet` | `globe`, `clouds` (earth only) |
| `scalpel` | `blade`, `handle` |
| `grasper` | `jaw1`, `jaw2` |
| `build`, `stream`, `ready` | the `name` you give a part or group. `repeat` numbers them: `bolt`, `bolt2`, `bolt3` |
| `prop` | the mesh or node names inside the model; a wrong name in `mech` or `cut` lists them |
| `custom` | the `name` you set on an object in your file |

Unnamed parts cannot be pointed at. A rule or a `"size": "fit"` on a part leaves out the named parts nested in it (`lock.barrel` without `lock.key`); to frame both, name both: `"look": ["lock.barrel", "lock.key"]`. In a `prop`, a node that holds only named meshes counts as all of them.

Hidden until something happens, so a rule or a `callout` on them before that finds nothing: `lock.key` (until `fill` leaves 0), `lock.line` (until the key is 97% in, `fill` 0.97; for a `level` rule all through, put your own thin bar at that height), `helmet.mist` (until `fill` leaves 0), and in any object a `build` part whose first look is see-through.

## Machines that work
`"mech"` on a `build`, `prop`, `custom` or `ready` thing makes its named parts drive each other. It is a list, worked from top to bottom, and it moves when the thing is told to `run` (`speed` in turns a second; `"run": 0.3` in the cast starts it at once) and stops with `stop`. Never key such motion by hand. Place the parts as they stand at the start, in the thing's own metres. In a downloaded `prop` the names are those of its meshes (a wrong name lists them); `"who": "*"` is the whole model, and a part turns about its middle unless `pivot` [x, y, z] is given. `axis` is x, y or z (z, the default, faces the camera).

| To show | Use |
|---|---|
| one wheel, shaft or fan turning | `{"is": "turn", "who": "shaft", "axis": "z", "speed": 1}`, or a `group` with `spin` |
| gears in mesh | `gear`: right ratio, opposite way, teeth in gaps. Two `gear` parts need the same tooth size: `size` = m x (teeth + 2), centres m x (teeth + teeth) / 2 apart; if not, the error says the right number. Downloaded gears: give `teeth` [driver, driven], and `phase` degrees if teeth overlap |
| belt, chain, pulleys | `gear` with `"belt": true` and `teeth` or diameters: same way round |
| turning into sliding: engine, pump, press | `crank`: `radius` of the crank pin, `long` rod between its two pins. Draw it at top dead centre: pin, rod and piston in line `along` the slide ([0, 1, 0]). Stroke = 2 x `radius` |
| turning into swinging: wiper, pump jack, walking leg | `linkage`: `pin` on the driver, `joint` between rod and rocker, both [x, y, z] as drawn; the rocker turns about its own `at`, or `pivot` |
| one thing driving another thing | `"by": "engine"` on a `turn` or `crank`: it takes the run of that thing |
| a follower kept on a surface: valve on a cam, pin on a key's teeth, wheel on a track | `ride`: `who` moves along `along` [x, y, z] (default up) so it stays on `on`, whatever `on` does (turned by an earlier line, slid by `to` and `fill`). The shape is read from `on`'s own mesh: draw a cam or toothed bar as an `outline` part. `at` is the touching point on `who` at the start (default: its lowest end). Over empty space `who` stays where built. One point touches. `{"is": "ride", "who": "valve", "on": "cam"}`, written after the line that turns the cam |
| water, oil, gas, charge going somewhere | a `pathflow` thing: arrows along `path`. Only a wire that glows: a `tube` part with `flow` |
| what is inside, while it works | `cut` with `"part": "block"` (one name or a list): only the housing is sliced, with a painted cut face; the moving parts stay whole. Without `part` everything is cut. Closed meshes only |
| what it is made of | `explode` and the act `fill` (1 apart, 0 together again): `who` a list (all pieces if left out), `gap` metres, `axis` to line them up, no axis = outwards. A part with its own special way out: its `to` |

An engine: the housing cut open, the crank driving the piston.
```json
"engine": {"is": "build", "at": [0, 1, 0], "run": 0.35, "cut": {"axis": "z", "at": 0.02, "color": "#D9574A", "part": "block"}, "parts": [
  {"is": "shell", "name": "block", "size": [0.36, 0.52], "wall": 0.05, "at": [0, 0.42, 0], "mat": "iron"},
  {"is": "group", "name": "crank", "at": [0, -0.12, 0], "parts": [
    {"is": "cylinder", "size": [0.34, 0.05], "turn": [90, 0, 0], "at": [0, 0, -0.05], "mat": "steel"},
    {"is": "cylinder", "size": [0.06, 0.12], "turn": [90, 0, 0], "at": [0, 0.12, 0], "mat": "paint", "color": "#E8443A"}]},
  {"is": "box", "name": "rod", "size": [0.05, 0.42, 0.03], "at": [0, 0.21, 0.03], "mat": "paint", "color": "#F2B632"},
  {"is": "cylinder", "name": "piston", "size": [0.25, 0.16], "at": [0, 0.45, 0], "mat": "brushed"}],
  "mech": [{"is": "crank", "crank": "crank", "rod": "rod", "piston": "piston", "radius": 0.12, "long": 0.42}]}
```
Gears that also come apart (`{"who": "gears", "act": "fill", "amount": 1, "on": "apart"}`), a belt, a wiper linkage, flow in a clear pipe:
```json
"gears": {"is": "build", "at": [0, 1.1, 0], "run": 0.2, "parts": [
  {"is": "gear", "name": "small", "size": 0.28, "teeth": 12, "at": [-0.24, 0, 0], "mat": "brass"}, {"is": "gear", "name": "big", "size": 0.52, "teeth": 24, "at": [0.12, 0, 0], "mat": "steel"}],
  "mech": [{"is": "turn", "who": "small"}, {"is": "gear", "who": "big", "from": "small"}, {"is": "explode", "who": ["small", "big"], "axis": "x", "gap": 0.25}]},
"mech": [{"is": "turn", "who": "motor"}, {"is": "gear", "who": "wheel", "from": "motor", "belt": true, "teeth": [0.1, 0.3]}]
"mech": [{"is": "turn", "who": "disc"}, {"is": "linkage", "from": "disc", "pin": [0.1, 0, 0], "rod": "rod", "joint": [0.5, 0.3, 0], "rocker": "arm", "pivot": [0.5, 0, 0]}]
"water": {"is": "pathflow", "at": [0, 1, 0], "path": [[-0.4, 0.3, 0], [0, 0.3, 0], [0.1, -0.1, 0], [0.45, -0.1, 0]], "pipe": 0.12, "thick": 0.05, "flow": 1}
```
`pathflow` also takes `color`, `count`, `speed` (m/s), `closed` (a loop), `wire` (a solid wire of this width under it), `"shape": "ball"`; the act `flow` with `amount` -1 sends it back, 0 stops it.
- Turn slowly enough to follow: 0.2 to 0.5 turns a second. A round wheel looks still: put a coloured mark or pin off its middle.
- Give driver, rod and piston different colours. Look along the axis (`from` [12, 8]): from the side the motion is lost.
- For checks: the thing's `userData.turns` holds the turns of each driven part; positions are in the parts' world matrices.

## Learned from failed frames
- Show the cause, not just the result. A pinched nerve was missed until a red arrow pressed on it.
- Open one limb, not the whole body, for a close look. Leave the part that pushes solid.
- Keep hands and props out of the way of the thing that matters.
- A colour change must finish while the camera is still on it.
- Cuts are cheap and clear; long flying moves are not. A face in the middle of a fast move is never seen.
- Move a sitting person forward when they stand, or they stand inside the chair.
- End on the first picture, so the short loops.
- Show the whole thing before the close view of a part, or nobody knows what they are looking at.
- A small object in space must stay inside the frame and above the captions for the whole shot. Look at the last picture of the shot, not only the first.
- Breath and smoke need a `size` near 0.01 beside a face. Larger hides the face.
- Verbs on things make a small sound; `"sfx": false` keeps one quiet. Cuts make none. Build the sound of each moment on purpose.
- A tear or crash lands harder after a short `quiet`.
- An organ or tube seen close needs the skin over it open: use `bust`, not `head`, for anything below the chin.
- Another person's hand (a doctor's glove) is a second `person` standing just out of the picture, with `touch`.
- The hand that holds the nose hides the face: film from the other side.
- A swollen neck under a collar needs the finger on bare skin above it.
- Two people from one model look like twins: give one an `outfit`, `cap` and `mask`.
- Air is invisible: `flow` on `air` or `windpipe` draws arrowheads. A negative `speed` turns them around, so "it had nowhere to go, so it went back" needs no words.
- With `"cut": true` the camera jumps exactly on its word. What the new picture needs goes in its `set`.
- The odd effect first, then its cause: "it crackled, because air had leaked under his skin".

## Smooth motion (done for you)
Every move winds up, passes its mark and settles without a sudden change of speed. Hips and chest lead; head, elbows, wrists, hands and fingers follow; eyes arrive before the head. A move that starts before the last one is over carries on from there. The camera follows a calmed path of its subject, so a nod does not swing the background. Blur is added only where things fly past.
What still makes a film stutter: a big move squeezed into very little time. `film.py smooth <name>` names the second and the body part; give that action a longer `over` or an earlier word.
