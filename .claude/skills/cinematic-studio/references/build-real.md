# Build a thing that looks real

A stranger must name the object from one picture, without a label. Build every object the story is about; borrow the rest (`fetch_assets.py props <word>` for free furniture, tools, plants, rocks).

Three ways, easiest first:
1. **`build` in `film.json`**: parts with sizes and materials. Right for machines, tools, buildings, packages, food, instruments.
2. **A free model**: `fetch_assets.py prop <name>`, then `{"is": "prop", "model": "<name>", "height": 0.9}`.
3. **Your own three.js**: `things/<name>.js` in the project folder, then `{"is": "custom", "file": "<name>"}`. For anything the parts cannot make: a cut-open mountain, a cell, a creature, a chart made of objects. If three.js can draw it, the film can use it, with the same `move`, `turn`, `fill`, `run`, `colour` and camera.

## Steps
1. **Look at the real thing.** Find two photos and one cut-away drawing or a manual. Write down in `story.md`: its true parts, their order, their size against each other, colours, and what moves. Never invent an inside. Do not copy one maker's exact model or logo.
2. **Large to small.** Main body first, then the parts everybody knows it by, then what holds it (feet, base, bracket, wall), then bolts, seams, cables, edges.
3. **Look**: `film.py object <name> <thing>` shows it from all sides, open and running, in a few seconds. Compare it with the photo. Repeat until a stranger would name it.
4. **Then the inside.** The part the story is about gets the only strong colour. Everything round it stays grey, dark or quiet.
5. **Then motion.** What turns, slides, flows? Cause and effect must move together: the wheel turns, so the current runs, so the lamp lights.

## What makes it look real
| Toy | Real |
|---|---|
| one block per part | a body, a lip, a base, bolts in a circle (`repeat` with `around`) |
| everything the same plastic | three to five materials: cast `iron`, turned `steel`, `copper`, `rubber`, `paint` |
| bright colours everywhere | dull colours, one accent |
| hangs in the air | feet on the floor, cables that go somewhere |
| metal on a plain background | `workshop`: metal shows what is around it, so give it lamps and windows |
| no idea of size | a hand, a person or a known object beside it |
| perfect and empty | ribs, a plate, a cable box, a seam, a second small part nobody asks about |

## Show the inside
| Way | How |
|---|---|
| cut open | `"open": 130` on `shell`, `cylinder` or `lathe` leaves out that many degrees |
| lid off | the missing piece is a second `shell` with `"open": 230` and a `to` that lifts it and fades it: `{"at": [0, 0.35, 0.75], "clear": 1}`; `fill` 1 takes it off |
| comes apart | every part has a `to` further along one line; `fill` 1 spreads them, `fill` 0 puts them back |
| see-through | `mat` `glass`, or `to: {"clear": 0.8}` |
| go inside | a camera key on a named part with a small `size`, `cut`, then `push` |

A shell is made standing up. `"turn": [-20, 0, 90]` lays it along x, with the opening towards the camera and a little up.

## Make it work
- `{"is": "group", "spin": 1, "axis": "x", "parts": [...]}`: those parts turn together when told to `run` (`speed` in turns a second). `"spin": -2` turns twice as fast the other way, so two gears with 20 and 10 teeth fit together.
- `"flow": 1` on a `tube` or `coil`: beads of light run along it when told to `flow`. `-1` runs the other way.
- `fill` moves every part to its `to`. Use it for pumps, valves, doors, levels, cracks.
- `water` {size}: a tank of water; `fill` is the level. `crowd` {count}: `fill` 0.3 colours 30 % of the people.

## Rope, tight, slack and cut
Three tubes, one shown at a time: tight `[[0, 2, 0], [0, 1, 0]]`; slack, the same ends nearer to each other with a curve `[[0, 2, 0], [0.06, 1.7, 0.02], [-0.05, 1.5, 0], [0, 1.3, 0]]`; cut, two tubes with loose, curling ends. Change with `show` and `hide` at a cut, with a snap sound.

## Your own file
```js
// things/volcano.js   c = its entry in the cast; kit = { THREE, look, build }
export default (c, { THREE, look }) => {
  const group = new THREE.Group(), lava = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 32).translate(0, 0.5, 0), look('glow', '#FF6A1A'));
  lava.name = 'pipe'; group.add(lava);   // the camera can look at "volcano.pipe"
  return { group, update(fill, t, turned, flow, phase) { lava.scale.y = 0.1 + fill; } };
};
```
Everything must follow from the numbers given to `update`: no clocks, no random numbers that change, nothing remembered from the last picture. Any picture can be drawn alone.

## A whole machine to learn from
`examples/generator.json` holds a generator with housing, ribs, bolts, bearings, iron core, copper coils, magnets on a shaft, a turbine wheel, cables and a lamp. Read its parts, then look at it: copy it into a project as `film.json` and run `film.py object <name> gen`.
