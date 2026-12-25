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
1. **Parts.** List what the subject is made of and keep what this shot needs. Name each as in `film.json`: `"pump"` for a cast thing, `"pump.piston"` for a named part or mesh in it (build part, custom group, downloaded model), `"man.handR"` for a place on a person. `director_check.py` fails a name that is not in the cast of that beat's scene (or, for a `build`, not one of its named parts), as soon as film.json has a cast.
2. **Links.** For each pair that matters, one verb: holds, contains, slides in, drives, feeds, blocks. From a source, never from memory.
   When one part rides, rests, slides, presses, pushes or lifts on another, `director_check.py` wants `clear` for the pair; if they may overlap (soft tissue, a fluid) say so: `"may_cross": [[a, b, "why"]]`.
3. **States.** What each part is before and after. Name the cause; if a part moves and nothing in the list moves it, a part is missing. In a shot where nothing changes, write `"still": true` in the beat: it then needs no `state_changes`, `rules` or `motion_triplet`, and `causality_check.py` measures that its parts do stay (10% of their size is free, for breathing). Not every beat can be still.
   A line or state that says blocked, stuck, jammed, can't move or fails needs the attempt on screen: the thing sets off, hits what stops it, and holds. Pin it with `tries`. If this beat cannot show it (a fluid, or another beat does), write `"no_try": "why"`.
4. **Rules.** Turn each link into one that can be measured (table below). `director_check.py` fails a part or a link that no rule pins.
5. **Then code.** `film.py look` measures the real surfaces 30 times a second, and `causality_check.py` names the rule, the beat and the second at which it breaks. Fix the scene, not the rule, unless the source says the rule was wrong.

| Rule | Holds when |
|---|---|
| `{"inside": [a, b]}` | a is inside b, the small thing first: `{"inside": ["blood", "heart.atrium"]}` is blood in the atrium. b's wall is round a on at least half of all sides, from its middle and its six ends (a cut-open b counts). `"behind": "+z"`: nor does a stick out of the cut face on that side |
| `{"touches": [a, b]}` | their surfaces meet all through the window. `"at": 3.4` or `"at": "the word"`: at that moment only |
| `{"apart": [a, b, 0.05]}` | the gap never gets under that many metres |
| `{"moves_only_with": [a, b]}` | a moves only while b touches it and moves too, and a does move |
| `{"meshes": [a, b]}` | they touch, turn opposite ways, and the speeds fit their radii, or `"teeth": [10, 20]`. `"same_way": true`: a belt, chain or ring gear |
| `{"follows": [a, [b, c, d]]}` | a reaches those things in that order: two or more (for one, use `touches` with `"at"`). With points `[[x, y, z], ...]`, two or more: it runs along them from first to last |
| `{"continuous": [a, ...]}` | no jump inside a shot (a cut may place it anew). `"max_step"`: metres a frame |
| `{"level": [a, b], "face": "+y"}` | that face of a is at the height of b's middle: pins at a shear line, a float at a mark. `"+y"` top, `"-y"` bottom, `"y"` middle; x (right) and z (to the front) the same way, for things on one line. `"to_face": "+y"`: b's top instead of its middle. `"at"`, `"within"` as in `touches` |
| `{"still": [a, ...]}` | none of them moves, turns or changes size by more than 1% of its size, or `"within"` metres. "Blocked" is `still` a and `touches` a, b |
| `{"clear": [a, b]}` | their surfaces do not go into each other by more than 4% of the smaller thing, or `"within"` metres. A thing wholly inside another crosses nothing |
| `{"tries": [a, "turn"], "blocked_by": b}` | in one shot, a (in the frame) turns 3 degrees or more, or with `"move"` moves 3% of its size, then stops or springs back while it touches b, and gets no further for 0.2 s |
| `{"becomes": [a, "darker"]}` | by the end of the window a looks different from its start, by a fifth or more: `darker`, `brighter`, `fainter`, `solider`, `visible`, `hidden`, or nearer a colour `"#5a1020"`. `"at": "the word"`: not before that moment |

A beat's `rules` hold during its spoken words. `"from"` and `"to"` (a second of the film, or words of that line) narrow that. The plan's own top-level `"rules"` hold for the whole film. `becomes` compares the picture with and without a, so shader colour, fades and sprays count; keep the light and the camera alike at both ends, and a in the frame. `continuous`, `still` and `clear` also hold when nothing happens, so they do not prove a `state_changes` entry. Touching means closer than 4% of the smaller thing; `"within"` gives it in metres, needed for a place on a person. For `meshes` name the part that turns, not its housing. Not measured: bending done in a shader (a gut's pinch), and things hidden at that moment: `touches`, `apart`, `inside` and `level` skip those frames, and fail when the two are never seen together.

**Across cuts, always on.** What the viewer has seen keeps its place, turn, size, colour and visibility over every cut, and a thing does not stand in a place that was shown empty without being seen to arrive. So start a shot where the last one left things, or show the move. For a real jump (a second try, time has passed) name it in the beat the cut opens: `"reset": [["lock", "a second try; the line says 'now'"]]`; a thing covers its parts. A new scene may place a thing anew, not the parts in it. Glow is a highlight and does not count; changes inside a shader and people's poses across scenes are not measured.

A rule on a named part measures that part alone, not the named parts nested in it: `still` on `lock.barrel` holds while `lock.key` slides through it. `"at"` is measured at the film frame nearest to the word. Parts that are hidden until something happens are listed in film-file.md, "Part names"; a rule on one needs a `"from"` or `"at"` after that.

**Anatomy: a heart valve.** Parts: `heart.atrium`, `heart.ventricle`, `heart.leaflet`, `blood`. Links: blood lies inside the atrium, then the ventricle; blood pushes the leaflet. States: leaflet shut to open; blood in the atrium to in the ventricle.
```json
"rules": [{"follows": ["blood", ["heart.atrium", "heart.ventricle"]]}, {"moves_only_with": ["heart.leaflet", "blood"]}, {"continuous": ["blood"]}]
```
**Machine: a hand drill.** Parts: `drill.crank`, `drill.pinion`, `drill.chuck`, `drill.bit`. Links: crank wheel meshes with pinion (60 and 15 teeth); pinion turns the chuck; chuck holds the bit. States: crank still to turning; bit still to turning.
```json
"rules": [{"meshes": ["drill.crank", "drill.pinion"], "teeth": [60, 15]}, {"moves_only_with": ["drill.chuck", "drill.pinion"]}, {"touches": ["drill.bit", "drill.chuck"]}]
```

`foley_sync_anchor.t` needs no second before a voice exists: write a word of the line (`"t": "snaps"`) or the name of an event that a probe reports (`"t": "splash"`). After `look`, `causality_check.py` finds the moment and fails when that sound is not there.

## Checked: swallowed magnets
- Magnets swallowed separately can travel apart, then attract across two loops of bowel and compress the walls. Blood flow stops, the tissue dies, and it can perforate within hours.
- The child may feel fine at first. Treat as an emergency: X-ray (front and side), then the surgeons.
- Source: NHS Gloucestershire Hospitals, children's foreign body guideline: https://www.gloshospitals.nhs.uk/media/documents/Foreign_bodies_CHILD_Dec_2021.pdf (supports compression, necrosis or perforation within hours, AP and lateral X-ray, urgent surgical referral; find a second source for "feels fine at first").
- Scale: beads shown at 3 to 5% of the width of the abdomen are 2 to 3 times life size. That is stylised for reading; do not pass it off as true scale.
- The squeezed wall darkens first, then perforates. A surgeon opens the bowel before removing the magnets: they are never just lifted off.
