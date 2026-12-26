# Machines that work: turn, gear, crank, linkage

`"mech"` on a `build`, `prop`, `custom` or `ready` thing makes its named parts drive each other. It is a list, worked from top to bottom, and it moves when the thing is told to `run` (`speed` in turns a second; `"run": 0.3` in the cast starts it at once) and stops with `stop`. Never key such motion by hand. Place the parts as they stand at the start, in the thing's own metres. In a downloaded `prop` the names are those of its meshes (a wrong name lists them); `"who": "*"` is the whole model, and a part turns about its middle unless `pivot` [x, y, z] is given. `axis` is x, y or z (z, the default, faces the camera).

| To show | Use |
|---|---|
| one wheel, shaft or fan turning | `{"is": "turn", "who": "shaft", "axis": "z", "speed": 1}`, or a `group` with `spin` |
| gears in mesh | `gear`: right ratio, opposite way, teeth in gaps. Two `gear` parts need the same tooth size: `size` = m x (teeth + 2), centres m x (teeth + teeth) / 2 apart; if not, the error says the right number. Downloaded gears: give `teeth` [driver, driven], and `phase` degrees if teeth overlap |
| belt, chain, pulleys | `gear` with `"belt": true` and `teeth` or diameters: same way round |
| turning into sliding: engine, pump, press | `crank`: `radius` of the crank pin, `long` rod between its two pins. Draw it at top dead centre: pin, rod and piston in line `along` the slide ([0, 1, 0]). Stroke = 2 x `radius` |
| turning into swinging: wiper, pump jack, walking leg | `linkage`: `pin` on the driver, `joint` between rod and rocker, both [x, y, z] as drawn; the rocker turns about its own `at`, or `pivot` |
| one thing driving another thing | `"by": "engine"` on a `turn` or `crank`: it takes the run of that thing |
