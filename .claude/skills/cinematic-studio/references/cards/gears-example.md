# Machine examples: gears, belt, linkage, pathflow

Gears that also come apart (`{"who": "gears", "act": "fill", "amount": 1, "on": "apart"}`), a belt, a wiper linkage, flow in a clear pipe:
```json
"gears": {"is": "build", "at": [0, 1.1, 0], "run": 0.2, "parts": [
  {"is": "gear", "name": "small", "size": 0.28, "teeth": 12, "at": [-0.24, 0, 0], "mat": "brass"}, {"is": "gear", "name": "big", "size": 0.52, "teeth": 24, "at": [0.12, 0, 0], "mat": "steel"}],
  "mech": [{"is": "turn", "who": "small"}, {"is": "gear", "who": "big", "from": "small"}, {"is": "explode", "who": ["small", "big"], "axis": "x", "gap": 0.25}]},
"mech": [{"is": "turn", "who": "motor"}, {"is": "gear", "who": "wheel", "from": "motor", "belt": true, "teeth": [0.1, 0.3]}]
"mech": [{"is": "turn", "who": "disc"}, {"is": "linkage", "from": "disc", "pin": [0.1, 0, 0], "rod": "rod", "joint": [0.5, 0.3, 0], "rocker": "arm", "pivot": [0.5, 0, 0]}]
"water": {"is": "pathflow", "at": [0, 1, 0], "path": [[-0.4, 0.3, 0], [0, 0.3, 0], [0.1, -0.1, 0], [0.45, -0.1, 0]], "pipe": 0.12, "thick": 0.05, "flow": 1}
```
`pathflow` also takes `color`, `count`, `speed` (m/s), `closed` (a loop), `wire` (a solid wire of this width under it), `"shape": "ball"`; the act `flow` with `amount` -1 sends it back, 0 stops it.
