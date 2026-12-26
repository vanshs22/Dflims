# Handoff: cinematic-studio (stopped 2026-12-26)

Branch: `claude/practical-mendel-muh6n3`. Skill: `.claude/skills/cinematic-studio/`.
Goal: a skill that lets any AI make Zack D. Films quality (or better) explainer videos on any topic, three.js only, no Blender.
The current user plan is in [SPEC.md](SPEC.md) (saved verbatim).

## Set up on a new machine
1. `git fetch origin claude/practical-mendel-muh6n3 && git checkout claude/practical-mendel-muh6n3`
2. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`. Needs Node 22+, ffmpeg, Chromium.
3. **The base engine is not in this repo** (third-party, and the repo is public). Build it from your own `zackd-skill.zip`:
   `python .claude/skills/cinematic-studio/scripts/setup.py <path to zackd-skill.zip>`
4. If `film.py list` shows no people or sounds: `make_character.py --setup`, `make_character.py --cast`, `fetch_assets.py bones`, `fetch_assets.py sfx`.
5. To restore a test film: `film.py new <name>`, then copy the files from `docs/handoff/projects/<name>/` into `projects/<name>/`. Run `film.py voice` and `film.py look` again.

Checks: each script in `scripts/` has `--self-test` (also `lock_test.py`, `cards_check.py`). All passed at the last merge.
Env used here: `JOBS=1`; `EARSHOT=<path to earshot>` for listening checks. Software GL on 4 CPUs.

## Where quality stands (be honest about this)
Blind AI viewer, stills only, fresh agents:

| Film | Score | Craft | Questions right | Note |
|---|---|---|---|---|
| magnets3 (last full render) | 4.5/10 | 4/10 | recall 69% | full film |
| pinlock1 (lock test) | 4/10 | 3/10 | 4/10 | before the lock rebuild |
| magnets4 (anatomy test) | 3/10 | 3/10 | 5/10 | unfinished, fails checks |

The new lock model and the templates have **not** been scored. No video was rendered this round.

## Done
- Six-role pipeline: `research.json`, `script.json`, `director_plan.json` with `director_check.py`.
- Scene rules for any topic: inside, touches, apart, moves only with, meshes, follows, continuous, level, still, becomes, clear, tries, and continuity across cuts (`references/science.md`).
- Machine motions: turn, gears, crank and piston, linkage, follower (`ride`), pipe flow, cut-away, pull-apart (`overlay/mech.js`).
- `fetch_assets.py model`: any open-licensed OBJ/STL/GLB/glTF as a prop, licence checked.
- Real-bone X-ray, see-through body window on a person, grasper extraction, sunlit room, surface relief, haze.
- Docs cut to small cards: `SKILL.md` 3 KB, `film-file.md` is an index over `references/cards/`.
- Lock rebuilt as a solid cutaway: brass and steel pins, jam with red highlight, green shear line, bolt (`images/01_lock_new_model.jpg`).
- Shot templates `tpl_cutaway_solid`, `tpl_blocked_attempt`, `tpl_align_and_release` (`scripts/shot_templates.py`) and `film.py scene <name> <i>` (hero-visibility check and 3-frame strip).

## Remaining

### A. Finish Proof 1 (lock, three shots)
1. **Workbench and studio light.** `lighting.js` and `postfx.js` of [wip-look-bench.patch](wip-look-bench.patch) are already in. Still missing are the bench (`lands.js`) and the softbox hookup (`atmosphere.js`). The whole patch no longer applies; use `git apply --include='*/overlay/atmosphere.js' --include='*/overlay/lands.js' docs/handoff/wip-look-bench.patch`. Nobody has viewed a render. Needed: `{"is": "workshop", "bench": true}`, bench top at y = 0.90 m, back wall with window, median luma 0.44 to 0.52, near-black 4 to 12%.
2. Run the three templates on the lock. Only `tpl_cutaway_solid` has been rendered (with the old lock). `tpl_blocked_attempt` and `tpl_align_and_release` have never been rendered.
3. Template camera fixes: wide shots make the lock small. At fill 0 use `"look": ["lock.body","lock.key","lock.bolt"], "size": "fit", "from": [40, 14]`.
4. A beat added after expansion gets no camera until `_tpl` is deleted from the scene.
5. Remove the old hand-placed `edge` box from pinlock1 `film.json`; fix its 3 failing rules (pins are not `inside` the cut-open barrel; use `touches`). Its plan also needs the newer `clear`, `tries` and `reset` fields.
6. `film.py scene` for each shot, contact + triplets into `review/lock_proof_contact.png`, then `vlm_audit.py prepare/score` with fresh viewers. Target in SPEC: craft >= 8.5, comprehension 100%. Show stills before Proof 2.

### B. Other five templates
`tpl_translucent_entry`, `tpl_lumen_travel`, `tpl_pinch_starve_rupture` (3 different camera angles, repeat fails), `tpl_clinical_xray` (no stray tools in frame), `tpl_surgical_extract_payoff` (grasper, tray, clinic; no sticker on a T-shirt).

### C. Swallow replacement
Remove the 2D sliced head in `overlay/swallow.js` (about lines 125 to 181). Use the GLB person with a glass-skin dissolve and smooth mouth, trachea and esophagus tubes. A real child model is still missing (`make_character.py --age` minimum is 12).

### D. Proof 2
Rebuild magnets4 with the templates, both magnets visible whenever named, then preview, critic loop, final, `work/watch/magnets4.mp4`, metrics (luma, near-black, -14 LUFS, about 168 WPM, blind score >= 8.5).

### E. Smaller items
- `scene_sheet` is not needed: add `shot_template` and `heroes` to `director_plan.json` beats (docs say so; `director_check.py` does not enforce it yet).
- The hero check works on whole cast things, not parts.
- Coverage ignores shader bending (gut pinch and tear).
- `film.py check` rewrites `script.json` (claims are kept while a line is unchanged).

## Decisions taken against SPEC (and why)
- No stencil caps for the lock: it never used `cutaway.js`, so it was rebuilt as real solid geometry. Stencil caps would also need a fix in `telemetry.js`, or the visibility check would pass falsely.
- No `materials_pbr.js`: new presets in `LOOKS` (`overlay/objects.js`) use the existing shader relief.
- `PCFSoftShadowMap` ignores `shadow.radius`; the patch switches to `PCFShadowMap`.
- Hero threshold is per template (`params.min_cover`, default 1.5%): tiny true-scale objects cannot reach 1.5%.

## Lessons for the next agent
- Full-film builds do not fit in one AI context. Build one scene at a time.
- Passing checks did not mean a viewer understood. Always run the blind viewer and look at the stills.
- Run the two blind-viewer passes one after the other, never in parallel.
- Parallel builders each need their own copy of `work/studio`, or they overwrite each other's overlay.
- Check exit codes; do not pipe a test into `tail` before `&& git push`.
