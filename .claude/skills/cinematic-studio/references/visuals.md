# Pictures

With the sound off, the film should still tell its story. For each line ask: **what can I see happen?** Not "what is this line about?".

## From a line to a picture
| The line is about | Do not show | Show |
|---|---|---|
| a hidden cause | the person and an arrow | go inside: open the part, see the cause touch the thing it harms |
| an amount | a number alone | a gauge climbing past the everyday value; a pile next to a pile |
| a size | a label | the thing beside something from a kitchen: rice, a coin, a pencil tip |
| time passing | "later" on screen | the same picture with one thing changed; a counter while a wound closes |
| danger | a worried face | the gap getting smaller, the glass cracking, the light turning red |
| before and after | two halves of a split screen | the same camera twice, one thing different |
| something failing | an X | it tries, almost, and slips back |
| something that did not happen | a "no" sign | the tool lifted, then put down |
| relief | a smile | the breath goes out, shoulders drop, colour comes back |
| an idea with no body (money, trust, risk) | text | an object that stands for it, and use the same object all film long |
| a comparison | a chart | both things in one picture, at true scale, then the camera pulls back |

A narrator talking over someone who stands still is the most common way these films die. If the line has no picture, the line is the problem.

## One picture, one idea
- The eye goes first to what moves, then to faces, then to the brightest or most different colour. Put the idea there and keep everything else still and dull.
- Say it when it is seen. The word and its picture belong to the same moment.
- Keep the subject clear of the captions, which sit at about 72 to 84 % of the height, and of the top tag.
- Colour means one thing for the whole film. Red is danger, or red is his shirt, never both.
- If you need an arrow to explain it, try a closer camera first, then `glow` on the part (references/film-file.md). Prefer glow to arrows.
- At most 2 floating labels on screen at once.

## One world, action then consequence
- Every cut shows what the last picture did: the hand lets go, the penny passes the windows, it lands. Same place, same direction, or show the way there.
- Prefer hands, over-the-shoulder, silhouettes from the middle distance and cutaways. Face close-ups and walking are where a made person looks false: use them only when the story needs that face or that walk.
- One labelled diagram beats decoration: two named arrows that become equal, nothing else moving. Lines, glows and shapes that mean nothing go out.

## Size and angle say something
| Camera | It says |
|---|---|
| very close (`detail`, or metres such as 0.05) | this small thing matters; discomfort, wonder |
| face and hands (`close`) | what does this do to someone? |
| the whole figure (`medium`, `wide`) | where are we, what are they doing? |
| very far (`huge`) | how small we are |
| from below | it is powerful or about to fall on us |
| from above | they are small, trapped, or it is a map |
| `push` in slowly while it holds | something is about to happen |

Change the size or the angle clearly at a cut, or it looks like a mistake. Go between outside and inside: the person, then what happens in them, then the person again. That way the viewer always knows where they are and why it matters.

## Hold or cut?
There is no right number of cuts and no right length, with one limit: show a new view (another angle or scale) about every 3 s and hold no composition past 4 s. A 40 s film comes to about 13 beats. Within that, ask:
- What does this picture show that the last did not? Nothing: join them.
- Has the viewer finished with it? Cut, or let something new happen in it.
- Must it sink in, be read or be compared? Hold.
- Cut on an action, or just before the word that names the new thing.
- Short pictures belong where things happen fast. A longer one, up to the 4 s, is a way of saying "look at this".

## Inside the body
- Open on the real outside action (a mouth, a hand, a person doing it), then go inside.
- Travel the anatomy in its real order, inside the lumen. A thing is never pasted over an organ.
- Separate structures (two bowel loops) read as separate before they meet.
- Use the built-in `gut` thing and `cut` for internals (references/film-file.md), never hand-built smooth gutters.
- A story of harm ends on the human and clinical stakes (references/story.md 6).

## The logic lock: `director_plan.json`
Written before any 3D code, one entry per beat of `film.json`, in order, with the same `say`. `director_check.py <name>` fails on a missing or empty field. The file is `{"beats": [...], "rules": [...]}`; the top-level `rules` (optional) hold for the whole film. Fill-in skeleton: template/director_plan.json.

| Field | Says | Fails when |
|---|---|---|
| `physical_logic_check` | `starts_at`, `moved_by`, `contained_by` (or what hides it), `ends_at` | |
| `motion_triplet` | `t_start`, `t_mid`, `t_end`: states a viewer can see | two in a row are identical |
| `three_layer_depth` | `foreground`, `midground`, `background`, `camera_azimuth_deg` | an `organic` or `world` shot is under 20 degrees off straight on |
| `cutaway_containment_rule` | how far behind the cut rim the thing sits (radial or Z offset), or "n/a" | |
| `asset_sourcing` | a downloaded mesh, or sculpted geometry of many parts. Never sausage fingers, picket-fence teeth, a torus for a pelvis or a flat intestine | |
| `atmosphere_and_lighting` | `look`, `target_luma` | luma outside 0.45 to 0.52 |
| `foley_sync_anchor` | `event` (gulp, splash, clack, click, thump, tear, grip, tray, xray or null) and `t`: a word of the line, a probe event name or the second it is seen | |
| `shot_kind` | organic, world, external_human, xray, object | |
| `parts` | what matters in the shot, named as in `film.json`: `"pump"`, `"pump.piston"`, `"man.handR"` | no rule names a part |
| `links` | `[part, part, "how one holds, drives or feeds the other"]` | two or more parts and no link, a link no rule pins |
| `state_changes` | `[part, "state before", "state after"]` | none, or a part ends as it began |
| `rules` | what must stay true in this beat: `inside`, `touches`, `apart`, `moves_only_with`, `meshes`, `follows`, `continuous`, `clear`, `tries` (references/science.md, "Any topic"); `[]` if the film's rules pin it all | a rule is badly written or names something not in `parts` |

## Film-wide fields in `film.json`
- `"hook_type"`: what the first line is: `premise` (If or When), `effect` (odd result, no cause yet) or `clock` (time running out).
- `"medical": true`: a body or health film. `script_lint.py` then wants "you" in at least 1 sentence in 4; deliver with "not medical advice".
- `"causality_dag"`: the causal chain as ordered stages, `{"id", "zone", "things": [cast names], "mode", "say": "words from the script"}`. `mode` is `inside_lumen` (the things are inside a `gut` or own the lumen), `external` or `clinical`. `scripts/causality_check.py <name>` checks that each stage's words are said in this order and its things are on screen while they are (run `film.py look` first). A `"medical": true` or `"mechanism": true` film must have one.

## Light and style by subject
| Subject | World in `film.json` | Look |
|---|---|---|
| body, health | `studio`, `clinic`, then `body` with open skin | bright outside, deep warm red inside |
| space, physics | `space` | black, one hard light, enormous difference in size |
| machines, everyday things | `studio` with one strong colour, or `room` | clean, large, cut open so the inside shows; one accent colour for the part that matters |
| history, people | `room`, `place` | few props, warm light, one odd true object |
| numbers, ideas | `studio` | objects are the numbers: stacks, crowds, distances |

## Atmosphere
A beat or a scene may name an `"atmosphere"`. It sets lights, backdrop, haze, lens blur and tone, and eases into the next one over 0.8 s:
| Name | Use it for |
|---|---|
| `internal_medical_clean` | healthy tissue, before anything goes wrong |
| `internal_medical_trauma` | inside the body once harm has begun |
| `clinical_xray_or` | X-ray, scan and operating room |
| `workshop_lamp` | a workbench or repair under one warm lamp, dust in the beam |
| `exterior_daylight_haze` | the everyday outside action |
| `night_mystery_noir` | an unexplained event, a clue, after dark |
| `mechanical_blueprint_grid` | how a machine or mechanism is put together |

One name per turn of the story, not one per line. An operating-room, daylight or workshop-lamp atmosphere adds a beam of light by itself.

## People
**A child, or size by age.** No ready child exists. `make_character.py kid --age 12` makes one (12 comes out 1.31 m), then cast it: `{"is": "person", "model": "kid"}`. The documented range is 12 to 85: younger children and babies are not supported, so show hands, a toy or a high chair, or build the body (references/build-real.md), and say so.

- A person in the picture does something because of what they see: look, reach, recoil, check themselves.
- Eyes go to the thing first. The head follows, then the hand.
- A real, named person is shown with respect: no gore, no invented expression of guilt or stupidity.
- Pain is a glow and danger is a colour. Blood and wounds make people leave.

## Assets: a real model for any subject
When the thing matters and `film.py list` has none, fetch one. Then cast it like any prop: `{"is": "prop", "model": "engine", "height": 0.6}` (the command prints its proportions).

```
fetch_assets.py model engine <url or file> --licence cc0 --credit "Who" --source <its page>
```
OBJ, STL, GLB, glTF, also inside a zip (`--member`). It is stood on the floor, y up (`--up z` if it lies on its back), its largest side 1 m, at most 80000 triangles (`--max-tris`). `--color "#C9A27E"` paints an untextured one; `--only body` keeps one OBJ group. Models go to the studio's shared assets, never into git. Credit and licence are logged in `assets/CREDITS.json`: put every CC BY line in the video's description.

Licence: CC0 or CC BY. Non-commercial, no-derivatives and unknown are refused; share-alike needs `--allow-sa`. Read the licence on the model's own page. Never guess it.

Sources that need no account (checked 2026-12-25):
| Source | For | Licence | Where |
|---|---|---|---|
| Poly Haven | furniture, everyday things | CC0 | polyhaven.com (`fetch_assets.py prop`) |
| ambientCG | scanned food, wood, small things (zip with OBJ) | CC0 | ambientcg.com, "3D models"; `https://ambientcg.com/get?file=3DApple001_LQ-1K-JPG.zip` |
| MakeHuman base mesh | a human body | CC0 (LICENSE.md) | github.com/makehumancommunity/makehuman, `makehuman/data/3dobjs/base.obj`, `--only body` |
| BodyParts3D | human anatomy (OBJ, z up: `--up z`) | CC BY 4.0. Credit: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International" | dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ |
| Wikimedia Commons | STL of many subjects | differs file by file | read each file page |

## Things that went wrong in our own films
| What we made | What people saw | What fixed it |
|---|---|---|
| a windpipe with even white rings | a vacuum hose | uneven rings, wet pink wall, muscle beside it |
| air under the skin as a separate block of cake | "is this a dessert?" | bubbles inside his own neck, face still in the picture |
| a big yellow "20×" | twenty what? | a gauge climbing from "normal sneeze" |
| three pictures of a tube in a row | the same picture | his straining face between them |
| a hand near his nose | "why is he waving?" | fingers that touch and squash it |
| a hidden prop shown at the cut | a flash of the old picture | put it in the cut's `set` |

## Check yourself
Cover the captions on `review/look.jpg`. For each picture say aloud what happens in it. If you say what it *is* ("a lock") rather than what *happens* ("the pin jams"), change it.

## When something happens
- **The word and the deed land together.** Start the fall in the shot before if it must travel; `on` names the landing.
- **Three pictures of a hit:** the thing coming (chase or from below), the moment it arrives (very close, `slowmo`), what it did (the flinch, the pieces, the bounce).
- **Scale is shown, not said.** A tall thing: from its foot, with cars and a person. A small thing: close, at its real size, next to a finger or a head.
- **Speed is shown by what rushes past:** `chase` beside a wall with windows.
- **Myth and truth** get the same staging twice; only the result differs. Tag the first "MYTH".
