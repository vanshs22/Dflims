# Build examples: window, bulb

An airplane window that comes apart into its panes (`fill` 1):
```json
"window": {"is": "build", "at": [0, 1.1, 0], "parts": [
  {"is": "box", "name": "wall", "size": [0.9, 1.1, 0.08], "round": 0.05, "mat": "plastic", "color": "#D8D2C6", "holes": [{"size": [0.36, 0.52], "round": 0.16}]},
  {"is": "box", "name": "outer", "size": [0.4, 0.56, 0.012], "round": 0.18, "mat": "glass", "color": "#BFE6FF", "at": [0, 0, -0.03], "to": {"at": [0, 0, -0.5], "color": "#FF8A7A"}},
  {"is": "box", "name": "middle", "size": [0.4, 0.56, 0.012], "round": 0.18, "mat": "glass", "color": "#BFE6FF", "holes": [{"at": [0, -0.17], "size": 0.02}], "to": {"at": [0, 0, -0.25]}}]}
```
A light bulb that lights (`fill` 1):
```json
"bulb": {"is": "build", "at": [0, 1, 0], "parts": [
  {"is": "lathe", "mat": "glass", "color": "#FFF4D6", "profile": [[0.07, -0.12], [0.09, -0.06], [0.2, 0.12], [0.2, 0.28], [0.12, 0.39], [0, 0.42]]},
  {"is": "cylinder", "size": [0.15, 0.16], "mat": "brushed", "color": "#C9CDD2", "at": [0, -0.2, 0]},
  {"is": "ring", "size": 0.155, "thick": 0.02, "mat": "metal", "color": "#AEB4BA", "at": [0, -0.15, 0], "turn": [90, 0, 0], "repeat": {"n": 4, "step": [0, -0.035, 0]}},
  {"is": "tube", "path": [[-0.05, -0.1, 0], [-0.06, 0.1, 0], [0, 0.2, 0], [0.06, 0.1, 0], [0.05, -0.1, 0]], "thick": 0.008, "mat": "glow", "color": "#3A2A20", "to": {"color": "#FFC24A"}}]}
```
