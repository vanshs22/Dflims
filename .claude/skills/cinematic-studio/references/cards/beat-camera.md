# Beat and camera

`say` the line. `see` what a person with the sound off understands. `cam`, `do`, `sfx`, `hit`, `quiet`, `music`, `big`, `tag`, `key` (the one yellow word in the captions), `pace` (this line read faster or slower, 0.85 to 1.2), `gap` (silence after the line).

`on` = a word from the line, or seconds from its start. `over` = how long it takes.

- `cam`: **name what must be seen and let the camera measure**: `{"look": ["press", "bread"], "size": "fit", "from": [30, 10], "cut": true}` keeps all of them in the picture from the start to the end of the shot, above the captions. Never guess a point in space for a thing that has a name. The picture is tall: two things side by side come out small, so put one behind the other (0.6 m further back) and look from 30 to 50 degrees round, or show them one after the other. All fields: look ("man.footR", or a list of names), size (detail, close, medium, wide, huge, metres of height, or `fit`: just far enough to see the whole thing or part), from (front, front-left, left, back, above..., or [degrees round, degrees up]), cut, `push` (slow move in while it holds), `shift` [x, y]. `push` is how much the camera creeps in during the shot, a small number (default 0.02; 0 holds still).
    - `"move"`: `dolly_in_slow`, `orbit_45`, `macro_dive`, `pull_back_reveal` or `follow` (stays on the subject), run over the whole shot. Every shot also drifts like a hand-held lens. Without `"cut": true` the camera flies from the shot before, also into a new scene with the very same `world` (unless that scene has `enter`, or it is too far away).
  - `set`: [actions] that are already true when the shot opens. Anything that changes between two pictures (a hidden prop, a turned head, another colour) goes here, or the shot opens on the old picture for a moment.
- In `cam`: `"eye": "man.head"` or "thing.part", with `cut`: the camera sits there and looks at `look`.
