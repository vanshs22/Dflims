# Build an object: parts

`{"is": "build", "at": [0, 1, 0], "parts": [...]}`. Parts are placed from the middle of the object, in metres, x right, y up, z towards the camera. About 0.5 to 1 m high is easy to film whatever its real size.

| Part | Its own fields |
|---|---|
| `box` | `size` [wide, high, deep], `round` (corners of the front), `holes` [{"at": [x, y], "size": 0.02 or [w, h], "round"}] go right through from front to back |
| `ball` | `size`, or [x, y, z] for an egg or a disc |
| `cylinder` | `size` [across, high], `top` (across at the top; 0 makes a cone), `sides` (6 = a bolt head), `open` (degrees cut out at the front) |
| `shell` | a housing or pipe: `size` [across, high], `wall`, `open` |
| `coil` `spring` | `size` [across, high], or [wide, high, deep] for a square coil; `turns`, `layers`, `thick` |
| `gear` `fan` | face the camera: `size` across, `teeth`, `hole`; `blades`, `twist`, `hub`, `wide` (slim blades, as on a wind turbine); both `deep` |
| `outline` | any flat shape made thick: `points` [[x, y], ...] drawn facing you, `deep`. A hull, roof, blade, flag |
| `label` | `text`, `size` (height), `wide` (the room it has: long words get smaller), `color`: a letter or word painted on, faces the camera. For what the real thing carries too: N and S on a magnet, a brand-free plate, a gauge scale. Never to explain a bad picture |
| `group` | `parts` that stay together; `spin`, `axis`: they turn when the object is told to `run` |
| `ring` | `size` across, `thick`; it faces the camera, `turn` [90, 0, 0] lays it flat |
| `lathe` | `profile` [[radius, height], ...] from bottom to top: bottle, bulb, bowl, wheel, rocket; `open` |
| `tube` | `path` [[x, y, z], ...], `thick`: pipe, wire, rope, handle; `flow` 1 or -1 lets current run in it |
