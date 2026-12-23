# Engine, for shots written by hand (built in STUDIO by setup.py)

`film.json` needs none of this. It has planets, a lock, a helmet, a car, a clinic and simple shapes ready: references/film-file.md.

Read `STUDIO/references/making-videos.md` for the full module list. Summary:
- `projects/<name>/script.json`, then `python3 scripts/voice.py projects/<name>` and `python3 scripts/words.py projects/<name>`.
- `src/shots.js`: one draw function per shot; time comes from `L(line)` and `Wd('word', line)`, never hard-coded seconds.
- Start from the closest example in `STUDIO/demo/*/src/shots.js` or `STUDIO/projects/*/src/shots.js`.
- From project dir: `node tools/capture.mjs check | cues | sheet | frames | video`; audio: `node tools/capture.mjs cues && python3 tools/mix.py .`
- Modules in `src/core`: hero (rig, IK, grip), anatomy, anatomy_body, moods (expressions), synapse, cell_door, flows, props, sets, engine (look), captions.
- `src/core/quality.js` (ours) adds strand hair, skin and fabric detail automatically.
- Camera moves: `src/core/kit.js` (ours): `move(cam, kind, k, {from, to, target, ...})`.

## Humans
Built-in: `heroMan`, `scanHead`. For custom or more realistic people read `references/humans.md`.

## Non-body topics
- Space: `src/core/space.js` (ray-traced `blackHole`, jointed `astronaut` with stretch/redshift/fade, `ship`, `arrow`, `debris`).
  Animate with `man.act(t, {...})` and `spring`, `noise1`, `rate`, `shake` from `kit.js`; set `window.__fig` per shot.
  Full worked example: `SKILL/examples/blackhole/` (research, script, storyboard, shots). Copy its `shots.js` as the start point.
- For a machine or object that is missing, add it to `overlay/objects.js` (each one returns a group and an `update(fill)`) and to `MODELS` in `overlay/film.js`; then every film can use it. For a whole new set, build a module like `space.js` from three.js primitives, preview it
  from 3 angles, then use it in shots. Scenes with no body parts render far faster (about 1-2 s per frame).

## Credits to include
Lee Perry-Smith head scan (CC BY 3.0), BodyParts3D (CC BY-SA 2.1 JP), Poly Haven (CC0), MakeHuman/MPFB (CC0), Kokoro (Apache-2.0), three.js (MIT).
