# Nerves, shapes, planet, lock, helmet, cut

- A thing with `"cut": {"axis": "z", "at": 0, "color": "#C9545E"}` is sliced, the cut face painted that colour; it needs closed meshes. `{"who": "x" or "x.part", "act": "glow", "to": "cold", "amount": 1}` lights the working part from inside (`amount` 0 puts it out): use it before reaching for an arrow or a label.
  - `nerve` `artery` `vein` `airway`: of (a person), path (places on the body), branches, squeezeAt. Seen only through open skin.
  - `ball` `box` `cylinder` `ring` `cone` `arrow` `pencil` (for showing how small something is): color, size, at, hidden. `stick: "man.kneeR"` makes it, or any `ready` or `build` object, ride on a place (`man.handR`: in the hand); `at` is then the distance from it.
  - `planet`: kind (earth moon mars jupiter sun), size (1 = 1 m across), at. `fill` 1 puts its light out; the Earth then shows its city lights. `orbit` {r, speed (rounds a second), start and lean in degrees} makes it circle `at`; the act `fly` lets it go in a straight line.
  - `lock`: a cut-open pin lock. `fill` 0 no key, 1 key in, 2 turned. `"wrong": true` cuts the key wrong: the pins miss the line and it glows red. Its parts are listed in cards/part-names.md.
  - `helmet`: a glass bubble helmet, `stick: "man.head"`; `fill` mists it.
