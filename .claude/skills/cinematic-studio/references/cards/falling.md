# Falling, breaking, object verbs

  - **Falling and breaking** (props, shapes, builds, ready objects):
    - `fall`: true gravity. **`on` is the moment it lands.** `onto` is a place on a person (`man.forehead`, `man.crown`, `man.shouldertopL`, `man.handR`), a thing (lands on what is really under its middle, a curved top too), `[x, y, z]`, or left out for the floor. It starts at its `at` (or `from`). `drag` top speed in m/s (penny about 11, leaf 1, steel ball 0), `over` seconds the fall is on screen, `tumble` turns a second, `bounce` 0 to 1. `sink` metres it stabs in after touching (a pen in gel: 0.2; no bounce then). **`slowmo` 0.8** makes the last half metre (`near`) take that long, so the eye sees it arrive: use it for every hit that matters.
    - `break`: flies apart into pieces that stay where they drop. `pieces`, `power` (1 = a melon dropped, 2 = shot), `inside` the colour of what was in it.
    - A hit is three things on one word: `fall` (or `move`) `onto` it, a `hit`, and the answer (`flinch`, `break`, `squash`).
  - props, shapes and builds: `move` (`to` [x, y, z]), `turn` and `tilt` (`to` degrees), `grow` (`to` times), `colour` (`to` a colour, `amount` 0 to 1, `glow`), `fill` (`amount`), `run` (`speed`: its machine parts turn), `flow` (`amount`: current in its wires), `stop`, `spin` (`speed`: the whole thing turns), `shake` (`amount`), show, hide
