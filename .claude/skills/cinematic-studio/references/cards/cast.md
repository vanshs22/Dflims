# Cast: people, props, organs, sprays

- `cast`: name -> thing.
  - `person`: model, pose, face, at [x, z], turn. Ready models: `man_casual` `woman_casual` `man_suit` `woman_suit` `worker` `old_man` (dressed, with shoes; the suits also fit the last 150 years), `h1` to `h4` (T-shirt and shorts, for body topics). Anyone else: `make_character.py <name> --sex --age --skin --hair --clothes --shoes` (`--list` shows the choices). Also `look`, `open`, `touch`, `swell` {place: [amount, size]} for how they start, `hairColor`, `gloves`, `outfit`, `cap`, `mask` (colours: one model can be a patient and a surgeon).
  - `prop`: model (`fetch_assets.py prop`), at, turn, height.
  - `organ`: of (a person), part (heart lungs liver stomach gut kidneys esophagus pancreas spleen bladder brain). Seen through open skin.
  - `windpipe`: a ringed tube that can bulge and tear (`torn`: starts with a hole; path from `lungs` adds the two branches). `air`: a stream of air inside the body. Same fields as a nerve, plus `side` [x, y, z], the way a tear faces.
  - `puff` `droplets` `bubbles` `sparks` `dust` `blood`: at (a place), dir or to, size, speed, spread, color.
  - `fire` (lights what is near) `smoke` `steam` `splash` `rain` `snow` `pollen` `jet` are sprays too. `"on": true` runs from the start; `area` [wide, deep] spreads the source, as for rain. `water` {size}: a tank, `fill` is the level. `crowd` {count}: people in rows, `fill` colours that share of them. `custom` {file}: your own three.js file. `skinblock`: a cut block of skin, fat and muscle that `fill` puffs up with air. `rice` `scalpel` `scan` (a ring) `fog` (on a window).
