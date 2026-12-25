# Research and accuracy

research.json: `{ "claims": [{ "claim", "value", "unit", "sources": [url, url], "status": "established|likely|disputed" }], "mechanism": [{ "step": "step_1", "state": "what is where, inside what, touching what" }], "cut": [] }`

- Search first; primary or institutional sources over blogs. Fetch the page, do not trust a search snippet.
- A claim with one weak source is cut or worded "scientists think".
- "can" for effects not everyone gets. No dose or treatment advice beyond the source.
- Visuals: correct relative positions (anatomy), correct direction of every flow, scale changes shown by a zoom the viewer can follow, stylised things not passed off as footage.
- A diagram names its forces and draws them to scale: equal forces are equal arrows, and air shows only round something that moves.
- Before render, check every script line against a claim id. No claim, no line.
- No gore: pain is a glow, danger is a colour.

## Any topic: parts, links, states, rules
The same five steps for a heart, a gearbox, a volcano or a lock. Write them into `director_plan.json` before any 3D code.
1. **Parts.** List what the subject is made of and keep what this shot needs. Name each as in `film.json`: `"pump"` for a cast thing, `"pump.piston"` for a named part or mesh in it (build part, custom group, downloaded model), `"man.handR"` for a place on a person.
2. **Links.** For each pair that matters, one verb: holds, contains, slides in, drives, feeds, blocks. From a source, never from memory.
3. **States.** What each part is before and after. Name the cause; if a part moves and nothing in the list moves it, a part is missing.
4. **Rules.** Turn each link into one that can be measured (table below). `director_check.py` fails a part or a link that no rule pins.
5. **Then code.** `film.py look` measures the real surfaces 30 times a second, and `causality_check.py` names the rule, the beat and the second at which it breaks. Fix the scene, not the rule, unless the source says the rule was wrong.

| Rule | Holds when |
|---|---|
| `{"inside": [a, b]}` | b's wall is round a on at least half of all sides, from its middle and its six ends (a cut-open b counts). `"behind": "+z"`: nor does a stick out of the cut face on that side |
| `{"touches": [a, b]}` | their surfaces meet all through the window. `"at": 3.4` or `"at": "the word"`: at that moment only |
| `{"apart": [a, b, 0.05]}` | the gap never gets under that many metres |
| `{"moves_only_with": [a, b]}` | a moves only while b touches it and moves too, and a does move |
| `{"meshes": [a, b]}` | they touch, turn opposite ways, and the speeds fit their radii, or `"teeth": [10, 20]`. `"same_way": true`: a belt, chain or ring gear |
| `{"follows": [a, [b, c, d]]}` | a reaches those things in that order. With points `[[x, y, z], ...]`: it runs along them from first to last |
| `{"continuous": [a, ...]}` | no jump inside a shot (a cut may place it anew). `"max_step"`: metres a frame |

A beat's `rules` hold during its spoken words. `"from"` and `"to"` (a second of the film, or words of that line) narrow that. The plan's own top-level `"rules"` hold for the whole film. Touching means closer than 4% of the smaller thing; `"within"` gives it in metres, needed for a place on a person. For `meshes` name the part that turns, not its housing. Not measured: bending done in a shader (a gut's pinch), and things hidden at that moment.

**Anatomy: a heart valve.** Parts: `heart.atrium`, `heart.ventricle`, `heart.leaflet`, `blood`. Links: blood lies inside the atrium, then the ventricle; blood pushes the leaflet. States: leaflet shut to open; blood in the atrium to in the ventricle.
```json
"rules": [{"follows": ["blood", ["heart.atrium", "heart.ventricle"]]}, {"moves_only_with": ["heart.leaflet", "blood"]}, {"continuous": ["blood"]}]
```
**Machine: a hand drill.** Parts: `drill.crank`, `drill.pinion`, `drill.chuck`, `drill.bit`. Links: crank wheel meshes with pinion (60 and 15 teeth); pinion turns the chuck; chuck holds the bit. States: crank still to turning; bit still to turning.
```json
"rules": [{"meshes": ["drill.crank", "drill.pinion"], "teeth": [60, 15]}, {"moves_only_with": ["drill.chuck", "drill.pinion"]}, {"touches": ["drill.bit", "drill.chuck"]}]
```

## Checked: swallowed magnets
- Magnets swallowed separately can travel apart, then attract across two loops of bowel and compress the walls. Blood flow stops, the tissue dies, and it can perforate within hours.
- The child may feel fine at first. Treat as an emergency: X-ray (front and side), then the surgeons.
- Source: NHS Gloucestershire Hospitals, children's foreign body guideline: https://www.gloshospitals.nhs.uk/media/documents/Foreign_bodies_CHILD_Dec_2021.pdf (supports compression, necrosis or perforation within hours, AP and lateral X-ray, urgent surgical referral; find a second source for "feels fine at first").
- Scale: beads shown at 3 to 5% of the width of the abdomen are 2 to 3 times life size. That is stylised for reading; do not pass it off as true scale.
- The squeezed wall darkens first, then perforates. A surgeon opens the bowel before removing the magnets: they are never just lifted off.
