# Build an object: fields every part takes

Every part: `name`, `at`, `turn` [degrees x, y, z], `color`, `mat`, `fog` (glass, 0 to 1), `repeat` {"n": 4, "step": [0, -0.04, 0]} or {"n": 8, "around": "x"} (in a circle), `clear` (0 to 1, gone), `light` (a lamp: 2 lights a table, 8 a room), and `to`: where it goes when the object's `fill` reaches 1: {"at", "turn", "color", "fog", "clear", "light", "scale"}. `to` can be a list; then `fill` 2 is the second state. That is how things open, come apart, light up, mist over, pump or break. The camera can look at a named part: `"look": "window.middle"`.

- First show the whole object from the side people know, so they recognise it. Then turn, open or cut it.
- To show the inside, build only the back half, or give the front a `to` that moves it away.
- Air, heat, sound and force are invisible: show them with a spray (`jet`, `puff`, `dust`), an `arrow`, or a part that bends, never with bars.
- Put a person next to it (hand, face, body) at least once: it tells the size and why it matters.
- Put it in its place: `room` or a wall part behind it. An object alone on plain colour is a diagram.
