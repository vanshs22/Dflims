# tpl_cutaway_solid
Shows how the thing is built inside. Use first, before any attempt.
Beat 1: 3/4 view (`az`, `el`), slow orbit, key slides in. Later beats: slow push on `lock.pin3`. 1 beat or more.

```json
{"template": "tpl_cutaway_solid", "heroes": ["lock"], "params": {"size": 0.05}, "beats": [{"say": "..."}, {"say": "..."}]}
```

Params (all optional): `thing` "lock" (cast name), `size` 0.05, `wrong` false, `world` {"is": "workshop", "bench": true}, `atmosphere` "workshop_lamp", `az` 35, `el` 18, `min_cover` 1.5 (percent of screen each hero must fill).

`heroes`: cast names only, not parts.
Check one scene: `film.py scene <name> <i>` (1 = first) prints `HERO OK` or `HERO FAIL` and writes `review/scenes/scene_<i>.png`.
The filled `see`, `cam`, `do` are written into film.json. They are refilled only when `template` or `params` change. Delete `template` to keep hand edits for good.
