# The film file

One `film.json` describes the whole short. `scripts/film.py` checks it, speaks it and renders it. Nobody writes three.js. Start from `template/film.json` (a finished example) and change it.

## Top level
`title`, `remember` (the one sentence a viewer repeats), `object` (the one thing on screen that explains it), `before`, `after` (how that same picture changes), `sources` (2+), `voice` {name, speed, outro}, `music` (a file in `assets/music/`), `scenes`.

## Scene
- `world`: `{"is": "studio", "color": "#62C6F2"}` (default, plain and bright), `room` (floor, wall), `place` (sky), `micro` (color, fog), `space`.
- `cast`: name -> thing.
  - `person`: model, pose, face, at [x, z], turn. Models come from `make_character.py`.
  - `prop`: model (`fetch_assets.py prop`), at, turn, height.
  - `organ`: of (a person), part (heart lungs liver stomach gut kidneys esophagus pancreas spleen bladder brain). Seen through open skin.
  - `windpipe`: a ringed tube that can bulge and tear. `air`: a stream of air inside the body. Same fields as a nerve, plus `side` [x, y, z], the way a tear faces.
  - `puff` `droplets` `bubbles` `sparks` `dust` `blood`: at (a place), dir or to, size, speed, spread, color.
  - `nerve` `artery` `vein` `airway`: of (a person), path (places on the body), branches, squeezeAt. Seen only through open skin.
  - `ball` `box` `cylinder` `ring` `cone` `arrow` `pencil` (for showing how small something is): color, size, at, hidden. `stick: "man.kneeR"` makes it ride on a place; `at` is then the distance from it.
- `beats`: one line of speech and one picture each.

## Beat
`say` the line. `see` what a person with the sound off understands. `cam`, `do`, `sfx`, `hit`, `quiet`, `tag`.

`on` = a word from the line, or seconds from its start. `over` = how long it takes.

- `cam`: look ("man.footR"), size (detail, close, medium, wide, huge, or metres of height), from (front, front-left, left, back, above..., or [degrees round, degrees up]), cut.
- `do`: who, act, on.
  - person: pose, face, move, turn, look, colour, clear, open, close, pins, calm, touch, letgo, swell. `open` with legR, legs, armL, torso, head or bust (head and chest) turns only that part to glass; body turns all of it. `"bones": false` hides the skeleton, brain and head vessels, so one organ is easy to see.
    - `touch`: `to` any place on anyone, `hand` R or L. `"how": "press"` points one finger; without it, finger and thumb pinch. The hand stays there while both move. `letgo` ends it.
    - `swell`: `part` any place, `amount` and `size` in metres; amount 0 takes it back.
  - nerve, vessels, air, windpipe: flow, stop, squeeze, release, storm, calm, show, hide, grow, colour, bulge, tear, heal
  - sprays: burst, stream, stop, colour. Organs: show, hide, grow, colour, clear, pulse, calm
  - props and shapes: move, turn, tilt, show, hide, grow, colour, spin, shake
- `hit`: "word" or {"on", "play"}: the camera jolts and a heavy sound lands. One or two in a film.
- `tag`: "BMJ Case Reports, 2023" or {"text", "on", "for"}: a small note at the top.
- `sfx`: [{"play": "pop-small-in", "on": "word"}]. `quiet`: true, or {"on", "for"}: the music drops out before a big moment.

Places on a person: head brain face eyes mouth neck chest heart belly back spine spinelow body, and with L or R: shoulder elbow wrist hand hip thigh knee kneeside calf shin ankle foot heel sole toe1..toe5, cheek neckside. Also nose nosein mouthin throat throatback windpipe windpipelow neckfront lungs.
Poses: stand sit sit_crossed sit_lean rub_foot hop think point hands_up reach kneel lie walk inhale sneeze brace.
Faces: neutral sleepy alert wired happy crash burn asleep relief strain tickle sneeze shock pain.
Colours: danger blood cold answer nerve air pressure numb dead alive, or "#hex".

A wrong name stops the run with the list of right ones.

## Rules learned from failed frames
- Show the cause, not just the result. A pinched nerve was missed until a red arrow pressed on it.
- Open one limb, not the whole body, for a close look. Leave the part that pushes solid.
- Keep hands and props out of the way of the thing that matters.
- A colour change must finish while the camera is still on it.
- Give the camera at least 1 s to arrive before the next move. A face in the middle of a fast move is never seen.
- Move a sitting person forward when they stand, or they stand inside the chair.
- End on the first picture, so the short loops.
- Long camera jumps pull back by themselves, and holds push in slowly. Do not add small moves to "keep it alive".
- Most verbs already make a sound. Add `sfx` only for what they miss.
- Before a tear, crash or burst: `quiet` for half a second, then `hit`.
- An organ or tube seen close needs the skin over it open: use `bust`, not `head`, for anything below the chin.
- Another person's hand (a doctor's glove) is a second `person` standing just out of the picture, with `touch`.
- The hand that holds the nose hides the face: film from the other side.
- Air is invisible: `flow` on `air` or `windpipe` draws arrowheads. A negative `speed` turns them around, so "it had nowhere to go, so it went back" needs no words.
- With `"cut": true` the camera jumps exactly on its word. Put the `open` or `close` it needs on the same word with `"over": 0.02`.
- The odd effect first, then its cause: "it crackled, because air had leaked under his skin".
