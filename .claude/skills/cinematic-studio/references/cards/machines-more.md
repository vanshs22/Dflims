# Machines that work: ride, flow, cut, explode

| To show | Use |
|---|---|
| a follower kept on a surface: valve on a cam, pin on a key's teeth, wheel on a track | `ride`: `who` moves along `along` [x, y, z] (default up) so it stays on `on`, whatever `on` does (turned by an earlier line, slid by `to` and `fill`). The shape is read from `on`'s own mesh: draw a cam or toothed bar as an `outline` part. `at` is the touching point on `who` at the start (default: its lowest end). Over empty space `who` stays where built. One point touches. `{"is": "ride", "who": "valve", "on": "cam"}`, written after the line that turns the cam |
| water, oil, gas, charge going somewhere | a `pathflow` thing: arrows along `path`. Only a wire that glows: a `tube` part with `flow` |
| what is inside, while it works | `cut` with `"part": "block"` (one name or a list): only the housing is sliced, with a painted cut face; the moving parts stay whole. Without `part` everything is cut. Closed meshes only |
| what it is made of | `explode` and the act `fill` (1 apart, 0 together again): `who` a list (all pieces if left out), `gap` metres, `axis` to line them up, no axis = outwards. A part with its own special way out: its `to` |

- Turn slowly enough to follow: 0.2 to 0.5 turns a second. A round wheel looks still: put a coloured mark or pin off its middle.
- Give driver, rod and piston different colours. Look along the axis (`from` [12, 8]): from the side the motion is lost.
- For checks: the thing's `userData.turns` holds the turns of each driven part; positions are in the parts' world matrices.
