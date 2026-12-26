# Machine example: engine

An engine: the housing cut open, the crank driving the piston.
```json
"engine": {"is": "build", "at": [0, 1, 0], "run": 0.35, "cut": {"axis": "z", "at": 0.02, "color": "#D9574A", "part": "block"}, "parts": [
  {"is": "shell", "name": "block", "size": [0.36, 0.52], "wall": 0.05, "at": [0, 0.42, 0], "mat": "iron"},
  {"is": "group", "name": "crank", "at": [0, -0.12, 0], "parts": [
    {"is": "cylinder", "size": [0.34, 0.05], "turn": [90, 0, 0], "at": [0, 0, -0.05], "mat": "steel"},
    {"is": "cylinder", "size": [0.06, 0.12], "turn": [90, 0, 0], "at": [0, 0.12, 0], "mat": "paint", "color": "#E8443A"}]},
  {"is": "box", "name": "rod", "size": [0.05, 0.42, 0.03], "at": [0, 0.21, 0.03], "mat": "paint", "color": "#F2B632"},
  {"is": "cylinder", "name": "piston", "size": [0.25, 0.16], "at": [0, 0.45, 0], "mat": "brushed"}],
  "mech": [{"is": "crank", "crank": "crank", "rod": "rod", "piston": "piston", "radius": 0.12, "long": 0.42}]}
```
