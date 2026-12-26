# Part names

`thing.part` (scene `rules`, `glow`, `look`, `callout`, `cut`, `mech`) takes these names:

| thing | parts |
|---|---|
| `lock` | `body` (housing), `barrel` (turns), `key` (waits outside at fill 0), `bolt` (draws back as the barrel turns), `pin1`-`pin5` (lower), `driver1`-`driver5` (upper), `spring1`-`spring5`, `line` (shear line). Numbered left to right as seen from the front |
| `helmet` | `glass`, `mist`, `ring`, `seal` |
| `planet` | `globe`, `clouds` (earth only) |
| `scalpel` | `blade`, `handle` |
| `grasper` | `jaw1`, `jaw2` |
| `build`, `stream`, `ready` | the `name` you give a part or group. `repeat` numbers them: `bolt`, `bolt2`, `bolt3` |
| `prop` | the mesh or node names inside the model; a wrong name in `mech` or `cut` lists them |
| `custom` | the `name` you set on an object in your file |

Unnamed parts cannot be pointed at. A rule or a `"size": "fit"` on a part leaves out the named parts nested in it (`lock.barrel` without `lock.key`); to frame both, name both: `"look": ["lock.barrel", "lock.key"]`. In a `prop`, a node that holds only named meshes counts as all of them.

Hidden until something happens, so a rule or a `callout` on them before that finds nothing: `lock.key` (until `fill` leaves 0), `lock.line` (until the key is 97% in, `fill` 0.97; for a `level` rule all through, put your own thin bar at that height), `helmet.mist` (until `fill` leaves 0), and in any object a `build` part whose first look is see-through.
