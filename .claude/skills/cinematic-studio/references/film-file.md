# The film file

One `film.json` describes the whole short. `scripts/film.py` checks it, speaks it and renders it. Nobody writes three.js. `film.py new <name> --shape <shape>` gives you a finished starter in that shape: keep its form, replace every line and picture.

## Top level
`title`, `remember` (the one sentence a viewer repeats), `question` (what the first picture makes people ask), `sources` (2+), `voice` {name, speed, outro}, `music` (a file in `assets/music/`), `scenes`.

## Scene
- `world`: `{"is": "studio", "color": "#62C6F2"}` (default, plain and bright), `room` (floor, wall), `place` (sky), `micro` (color, fog), `space` (black, stars), `car` (a moving road; pose `drive`), `clinic`, `body` (inside someone; color, edge). `"light": 0.3` on a world makes it darker (1 is normal). `"sharp": true` on a scene keeps the whole depth in focus.
- `cast`: name -> thing.
  - `person`: model, pose, face, at [x, z], turn. Models come from `make_character.py`. Also `look`, `open`, `touch`, `swell` {place: [amount, size]} for how they start, `gloves`, `outfit`, `cap`, `mask` (colours: one model can be a patient and a surgeon).
  - `prop`: model (`fetch_assets.py prop`), at, turn, height.
  - `organ`: of (a person), part (heart lungs liver stomach gut kidneys esophagus pancreas spleen bladder brain). Seen through open skin.
  - `windpipe`: a ringed tube that can bulge and tear (`torn`: starts with a hole; path from `lungs` adds the two branches). `air`: a stream of air inside the body. Same fields as a nerve, plus `side` [x, y, z], the way a tear faces.
  - `puff` `droplets` `bubbles` `sparks` `dust` `blood`: at (a place), dir or to, size, speed, spread, color.
  - `pollen` `jet` are sprays too. `skinblock`: a cut block of skin, fat and muscle that `fill` puffs up with air. `rice` `scalpel` `scan` (a ring) `fog` (on a window).
  - `nerve` `artery` `vein` `airway`: of (a person), path (places on the body), branches, squeezeAt. Seen only through open skin.
  - `ball` `box` `cylinder` `ring` `cone` `arrow` `pencil` (for showing how small something is): color, size, at, hidden. `stick: "man.kneeR"` makes it ride on a place; `at` is then the distance from it.
  - `planet`: kind (earth moon mars jupiter sun), size (1 = 1 m across), at. `fill` 1 puts its light out; the Earth then shows its city lights. `orbit` {r, speed (rounds a second), start and lean in degrees} makes it circle `at`; the act `fly` lets it go in a straight line.
  - `lock`: a cut-open pin lock. `fill` 0 no key, 1 key in, 2 turned. `"wrong": true` cuts the key wrong: the pins miss the line and it glows red.
  - `helmet`: a glass bubble helmet, `stick: "man.head"`; `fill` mists it.
  - Anything else: build it from the simple shapes, or a `prop`. A plain shape that reads at once beats a detailed one nobody recognises.
- `beats`: one line of speech and one picture each.

## Beat
`say` the line. `see` what a person with the sound off understands. `cam`, `do`, `sfx`, `hit`, `quiet`, `music`, `big`, `tag`, `key` (the one yellow word in the captions), `gap` (silence after the line).

`on` = a word from the line, or seconds from its start. `over` = how long it takes.

- `cam`: look ("man.footR"), size (detail, close, medium, wide, huge, or metres of height), from (front, front-left, left, back, above..., or [degrees round, degrees up]), cut, `push` (slow move in while it holds), `shift` [x, y].
  - `set`: [actions] that are already true when the shot opens. Anything that changes between two pictures (a hidden prop, a turned head, another colour) goes here, or the shot opens on the old picture for a moment.
- `do`: who, act, on.
  - person: pose, face, move, turn, look, colour, clear, open, close, pins, calm, touch, letgo, swell, sneeze. `open` with legR, legs, armL, torso, head or bust (head and chest) turns only that part to glass; body turns all of it. `"bones": false` hides the skeleton, brain and head vessels, so one organ is easy to see.
    - `touch`: `to` any place on anyone, `hand` R or L. `"how": "press"` points one finger; without it, finger and thumb pinch. The hand stays there while both move. On the neck, cheek, chest or face without a `how`, the whole hand rests flat. `letgo` ends it.
    - `swell`: `part` any place, `amount` and `size` in metres; amount 0 takes it back. Up to six places at once.
    - `crackle`: air popping under the skin at `part` for as long as `over`.
    - `sneeze`: the whole thing in one line. `on` is the burst, `lead` how long it builds, `then` the face afterwards (`relief`).
    - `open` with `"bones": false` stays without bones when it opens again.
    - To dress someone in a suit: `colour` with `part` armL, armR, legL, legR.
  - nerve, vessels, air, windpipe: flow, stop, squeeze, release, storm, calm, show, hide, grow, colour, bulge, tear, heal
  - sprays: burst, stream, stop, colour. Organs: show, hide, grow, colour, clear, pulse, calm
  - props and shapes: move, turn, tilt, show, hide, grow, colour, spin, shake
- `hit`: "word" or {"on", "play"}: the camera jolts and a heavy sound lands. `play` picks the sound, `amount` the shake. Too many and none feels heavy.
- `big`: {"text": "20×", "on", "for", "size"} or {"count": [1, 5], "label": "WEEK", "over"}: large yellow text for the one number worth seeing. {"gauge": 20, "text": "up to", "base": "normal sneeze", "on", "over", "for"}: a column that climbs from 1 to 20 times something people know.
- `music`: {"level": 0.6, "on"} or {"play": "assets/music/x.mp3", "on"}: the score rises, falls or changes with the story.
- `tag`: "BMJ Case Reports, 2023" or {"text", "on", "for"}: a small note at the top.
- `sfx`: [{"play": "pop-small-in", "on": "word"}]. `quiet`: true, or {"on", "for"}: the music drops out before a big moment. `sfx` also takes `gain`, `dur`, `pan` or `from` (a place; the sound comes from there). Layered sounds made by the skill: blast thump rip hiss squash creak crackle. Which sound for which moment: references/sound.md.

Places on a person: head brain face eyes mouth neck chest heart belly back spine spinelow body, and with L or R: shoulder elbow wrist hand hip thigh knee kneeside calf shin ankle foot heel sole toe1..toe5, cheek neckside. Also nose nosein mouthin throat throatback windpipe windpipelow neckfront lungs.
Poses: drive drive_inhale drive_sneeze shrug hold_up stand sit sit_crossed sit_lean rub_foot hop think point hands_up reach kneel lie walk inhale sneeze brace.
Faces: neutral sleepy alert wired happy crash burn asleep relief strain tickle sneeze shock pain.
Colours: danger blood cold answer nerve air pressure numb dead alive, or "#hex".

A wrong name stops the run with the list of right ones.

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
