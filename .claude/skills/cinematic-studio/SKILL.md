---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 35-48 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given. Upgraded 2026-12-26: solid-looking cutaways, better lighting/workbench, scene-by-scene templates priority.
---

# Cinematic Studio (upgraded)

Story first, pictures second, sound third, and nothing is code: one `film.json` holds the whole film. Never go from topic to pictures without the story sheet.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`: `film.py` means `python SKILL/scripts/film.py`, `<name>` is a project's bare name, `<project>` its folder `projects/<name>`.

**Read only what the step in front of you needs.** Do not load all references: it fills your context before the work is done.

**Upgrade status (2026-12-26):** shadows are now `PCFShadowMap` with a tighter frustum; cutaway caps are lit (not yet viewed in a render). Still missing: the workshop bench (`lands.js`), wiring the `softbox` light to `workshop_lamp` (`atmosphere.js`), stencil caps, clean swallow. Those first two hunks are in `docs/handoff/wip-look-bench.patch`.

| When | Read |
|---|---|
| first | references/cards/setup.md, references/cards/rules.md, rules-truth.md |
| every step | references/crew.md (who does what, the scene loop); `film.py crew <name>` |
| planning | references/story.md, science.md; `director_plan.json` fields: visuals.md |
| building one scene | references/film-file.md (index), then only its cards you need |
| a shot template | references/cards/tpl_cutaway_solid.md, tpl_blocked_attempt.md, tpl_align_and_release.md |
| other tools | references/cards/tools.md |

## Commands in gate order
1. `film.py new <name> --shape <shape>`
2. Plan (Planner): `research.json`, `script.json`, `director_plan.json` with `shot_template` and `heroes` on each beat; `script_lint.py projects/<name>/film.json`, `director_check.py <name>`. A body or machine film also needs `causality_dag` in `film.json`. `voice`, `look`, `preview` and `final` refuse until this passes.
3. Scene loop, one scene of 2 to 3 beats at a time: build it, `film.py scene <name> <i>` (hero check and 3-frame strip, e.g. `review/scenes/scene_01.png`), ask "can a 7-year-old tell what happens with sound off?", fix it now. Next scene only after it passes.
4. Stitch, only after every scene passes: `film.py check <name>`, `look`, `smooth`, `mute`, `causality_check.py <name>`, `film.py preview <name>`: the user watches it with sound and says yes.
5. After `preview` (a later preview makes the answers stale): `critic_loop.py <name>`, one fresh Critic per prompt that has seen neither script nor plan (`film.py brief <name> critic` prints what to paste), `critic_loop.py <name> --judge`. Patch the fix list, run `look`, `preview` and the critic again (3 iterations at most, references/viewers.md).
6. `film.py final <name>` (needs a `review/critic/QA_APPROVED.json` newer than `film.json`; long render), `vlm_audit.py prepare <project>`, two fresh agents, `qa.py <project>` (references/quality.md).

A failed gate sends you back, not forward. Say what was not checked.

**Next gates:** Finish Proof 1 lock templates with blind score ≥8.5, then remaining templates and magnets4 rebuild.
