# The film file

One `film.json` describes the whole short. `scripts/film.py` checks it, speaks it and renders it. Nobody writes three.js. Start from `template/film.json` (a finished example) and change it.

## Top level
`title`, `remember` (the one sentence a viewer repeats), `object` (the one thing on screen that explains it), `before`, `after` (how that same picture changes), `sources` (2+), `voice` {name, speed, outro}, `music` (a file in `assets/music/`), `scenes`.

## Scene
- `world`: `{"is": "studio", "color": "#62C6F2"}` (default, plain and bright), `room` (floor, wall), `place` (sky), `micro` (color, fog), `space`.
- `cast`: name -> thing.
  - `person`: model, pose, face, at [x, z], turn. Models come from `make_character.py`.
  - `prop`: model (`fetch_assets.py prop`), at, turn, height.
  - `nerve` `artery` `vein` `airway`: of (a person), path (places on the body), branches, squeezeAt. Seen only through open skin.
  - `ball` `box` `cylinder` `ring` `cone` `arrow`: color, size, at, hidden. `stick: "man.kneeR"` makes it ride on a place; `at` is then the distance from it.
- `beats`: one line of speech and one picture each.

## Beat
`say` the line. `see` what a person with the sound off understands. `cam`, `do`, `sfx`, `quiet`.

`on` = a word from the line, or seconds from its start. `over` = how long it takes.

- `cam`: look ("man.footR"), size (detail, close, medium, wide, huge, or metres of height), from (front, front-left, left, back, above..., or [degrees round, degrees up]), cut.
- `do`: who, act, on.
  - person: pose, face, move, turn, look, colour, clear, open, close, pins, calm. `open` with legR, legs, armL, torso or head turns only that part to glass; body turns all of it.
  - nerve and vessels: flow, stop, squeeze, release, storm, calm, show, hide, grow
  - props and shapes: move, turn, tilt, show, hide, grow, colour, spin, shake
- `sfx`: [{"play": "pop-small-in", "on": "word"}]. `quiet`: true, or {"on", "for"}: the music drops out before a big moment.

Places on a person: head brain face eyes mouth neck chest heart belly back spine spinelow body, and with L or R: shoulder elbow wrist hand hip thigh knee kneeside calf shin ankle foot heel sole toe1..toe5.
Poses: stand sit sit_crossed sit_lean rub_foot hop think point hands_up reach kneel lie walk.
Faces: neutral sleepy alert wired happy crash burn asleep relief.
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
