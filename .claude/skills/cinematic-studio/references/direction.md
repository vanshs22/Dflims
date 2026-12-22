# Direction: storyboard, camera, acting, style

## storyboard.json
```json
{ "shots": [ { "id": "S01", "line": 0, "dur": 2.4,
  "see": "he lifts the glass, stops an inch from his lips",
  "action": "arm raises, eyes drop to the glass",
  "camera": "dolly-in", "target": "lips and glass", "size": "close",
  "change": "something new on screen", "sound": "glass_clink", "in": "cut" } ] }
```
`see` is an action, not a topic. Bad: "character explains the stomach". Good: "he swallows; we follow the coin down the throat into a glass body".

## Camera: every move has a job
| Move | Job |
|---|---|
| dolly-in | reveal a detail, raise tension |
| dolly-out | reveal scale or context, time passing |
| track | follow a moving subject |
| orbit | show 3D structure (small arc, sparingly) |
| crane | establish a place |
| push-through | enter skin, a machine, a surface |
| whip | link fast events |
| macro | tiny detail |
| hold | let a payoff land |
- One eased move per shot; no random zooms, no handheld shake.
- Never the same size + angle twice in a row. Alternate outside, inside, macro.
- The next shot keeps screen direction and subject position, or uses a transition that explains the jump.
- New picture every 1-3.5 s in shorts, 3-8 s in documentaries.
- Transitions (`flip`, `zoomblur`, `whip`, `dissolve`) on turn words only; otherwise hard cut or push-through.
- Keep the subject out of the caption band (about 72-84 % of height).

## Acting
- A face never acts alone: each expression also sets head angle and eyes.
- Eyes look at what he handles or what surprises him, not at the lens by default.
- Anticipate, act, settle. Ease over 6-10 frames; nothing pops. Blink every 2-4 s; breathe when still.
- Pick up: eyes, reach, fingers close, object moves with the hand, release. Weight shows in speed.
- Feet planted unless walking. Film a raised arm from the side that keeps the face clear.

## Style by topic (do not force one look)
| Profile | For | World | Light and colour |
|---|---|---|---|
| glossy body | anatomy, health | studio void, glass body | sky blue, wet organs |
| micro | cells, molecules | membrane macro, fog | purple/teal, rim light |
| cosmic | space, physics | black, stars, huge scale | one hard sun, deep shadow |
| mechanism | engines, devices | seamless grey, exploded view | product light, one accent colour |
| history / story | people, places | simple set, few props | warm, motivated sources |
| data | statistics, abstract | objects that are the data (stacks, crowds, flows) | flat bright, one accent |

Colour is consistent inside a video: one colour means one thing (red danger, blue veins, yellow "this is the answer").

## Lessons from review (each one was a real bad frame)
- Characters: limbs as one lathed surface with folds at joints and overlapping joint balls. Separate capsules read as a toy.
- Show a deformation from the front (yaw under 0.3 rad). Edge-on, a stretched body looks like paper.
- Break-up: many thin strands along the flow. Few flat shards look like confetti.
- The picture must show the word being said at that moment (stretch while saying "stretch").
- Darken the caption band behind bright backdrops.
- Clamp colour maths in shaders: an HDR overflow plus bloom gives black blocks, often in only some shots.

