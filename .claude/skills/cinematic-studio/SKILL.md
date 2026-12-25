---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 35-48 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given.
---

# Cinematic Studio

Story first, pictures second, sound third, and nothing is code: one `film.json` holds the whole film. Never go from topic to pictures without the story sheet.

The starter `film.json` that `film.py new` writes is a finished example of another film: read it for the form, then replace its lines, `sources` (each "who, what: https://...") and pictures.

Shapes: `case` something odd happened to one person, `belief` everyone is wrong about it, `what-if` one thing changes, `how-it-works` an everyday thing seen inside, `journey` travel with one small thing, `true-event` a person in danger, `comparison` a number made real.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`: `film.py` means `python SKILL/scripts/film.py`, `<name>` is a project's bare name, `<project>` its folder `projects/<name>`.

## What to use when
| Need | Tool | Documented in |
|---|---|---|
| start a film | `film.py new <name> --shape <shape>` | references/story.md, step 3 |
| whose turn, what is missing | `film.py crew <name>` | references/crew.md |
| break any topic into parts, links, states, rules | `director_plan.json`, `director_check.py <name>` | references/science.md "Any topic"; fields: references/visuals.md |
| what `film.json` can say | `film.py check`, `film.py list` | references/film-file.md |
| parts that drive each other | `"mech"`, then the `run` verb | references/film-file.md "Machines that work" |
| what is wrong inside a person | the `reveal` verb | references/film-file.md "Beat" |
| a thing the ready parts lack | `build`, `custom`, then `film.py object <name> <thing>` | references/build-real.md |
| any open-licensed mesh as a prop | `fetch_assets.py model` | references/visuals.md "Assets" |
| mood and light (`workshop_lamp` for a bench) | `"atmosphere"` | references/visuals.md "Atmosphere" |
| see beats; see what moves | `film.py contact <name>`, `film.py triplets <name>` | references/viewers.md |
| approval before final | `critic_loop.py <name>` | references/viewers.md "Critic loop" |

## Setup (once)
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

## Ask once, only what is missing
Topic or script, audience, length (default 35 to 48 s, 95 to 115 words; 26 to 35 s for one mechanism; about 170 words a minute). Given a bare topic, take the defaults and say so.

## Pipeline
`film.py new` first. Six roles in order; each must hand on its artifact before the next starts (cards: references/crew.md). **One agent plays roles 1 to 5. Only the Critic is a fresh agent.**
1. **Research and Fact Verifier**: `story.md` parts 1 to 3, two or more `sources` in `film.json`, `research.json`, every factual line sourced, the mechanism as `step_1..step_N` with exact spatial states (references/science.md).
2. **Scriptwriter**: `story.md` parts 4 to 6, `script.json`, the same lines as `say` in `film.json` (delete the starter's `scenes`: one scene, beats with only `say`), 95 to 115 words (references/story.md), then `script_lint.py projects/<name>/film.json`.
3. **Director**: `story.md` part 7 and `director_plan.json` (fill the skeleton in template/; its `parts` names become the cast names) before any 3D code, then `director_check.py <name>` (references/visuals.md). `film.py check` runs it too. On any topic, first break the subject into parts, links and states and choose the rules that pin them (`inside`, `touches`, `apart`, `moves_only_with`, `meshes`, `follows`, `continuous`; references/science.md, "Any topic"), then code. A medical or mechanism film also needs a `causality_dag` in `film.json`.
4. **Asset and Look-Dev**: `fetch_assets.py` and the overlay; in `film.json` one scene per place with `world`, `cast` and a first `cam`.
5. **Animator and Cinematographer**: `film.json` and sound. Voice is local Kokoro, so the script never leaves this machine. `film.py check <name>`, `film.py look <name>` (it speaks the voice if needed), `causality_check.py <name>` (it reads what `look` records), then `film.py preview <name>`: the user watches it with sound and says yes.
6. **Action-triplet QA critic**, after `preview` (a preview made after the critic's answers makes them stale) and before the long render: `critic_loop.py <name>` (contact stills, stills check, `causality_check.py`, `vlm_audit.py prepare`), the fresh Critic (one per prompt, neither has seen script or plan), then `critic_loop.py <name> --judge`. Patch what the fix list says, run `look`, `preview` and the critic again, 3 iterations at most (references/viewers.md).

Then **final**: `film.py final <name>` (refuses without a `review/critic/QA_APPROVED.json` newer than `film.json`), then `vlm_audit.py prepare <project>`, two fresh agents, and `qa.py <project>` (references/quality.md).

Text on screen besides captions (`tag`, `big`, `callout`) needs `"required_label": true` on its beat, two per film at most, or `check` fails.

Only broken things stop the work: a wrong name, a missing file, an empty or covered picture, a picture that flashes, lost words, bad loudness. Everything about story, cuts and pace is a note to think about. **No tool sets the number of shots or how long each lasts; the story does, within the hold limit in references/visuals.md.**
**`film.py crew <name>` says whose turn it is, what is missing and what that job must do.** Run it after every step. The cards are in references/crew.md.
`voice`, `look`, `preview` and `final` stop while roles 1 to 3 have not handed on (every file named in steps 1 to 3; `director_check` passing). `film.py brief <name> critic` prints what to paste to the fresh Critic.

Scripts are in `SKILL/scripts/`. A paid GPU is only for the last step, after a price and a yes.
If `film.py list` shows no people or no sounds: `make_character.py --setup`, `make_character.py --cast`, `fetch_assets.py bones`, `fetch_assets.py sfx`. Otherwise everything is ready.
**No topic is out of reach**: machine, body, history, nature, money, space, an idea. What the ready parts cannot make, write as one three.js file (`custom`, references/build-real.md).

If the mute test fails, change the picture, not the reader. Fix only the beat that failed, then look again.
`scripts/flash_check.py <mp4> --cuts 1.6,2.9` finds a shot that opens on the old picture; `preview` runs it for you.

## Non-negotiables
- The first shot shows who, where and how high in one wide or first-person view. Every cut after it is action, then consequence, in one world.
- Hands, over-the-shoulder, silhouettes and cutaways before face close-ups and walking. One labelled diagram, no decoration.
- Before the full render, someone who sees only the muted keyframes says what it is about, where, and what happens step by step. A wrong summary is a hard fail (references/viewers.md).
- Every narration line changes what the viewer sees. No narrator over a standing character.
- A force nobody can see is drawn (`airflow`, `arrow`), and a fall rushes past: `film.py look` fails a hovering fall and an unshown force.
- What the words say happens, happens: a fall falls (`fall`), a smash breaks (`break`), a hit touches and is felt (`flinch`). Things keep their real size.
- Objects look like the real thing and work like it: true parts, true order, cause and effect moving together.
- Objects that a character holds are attached to the hand, never floating.
- Cut when the story has something new to show, hold when something must sink in, but no composition past 4 s. Never cut to a timer.
- One idea per shot; meaning shown by colour, motion or scale; only forces and gauges get a label.
- Scientific claims are sourced; simplified visuals are not presented as literal.
- Original script, art and sound. Never a channel's name, logo, scripts or footage.
- Say what was not checked. A render that finished is not a good video.

## Deliver
MP4, `renders/cover.jpg`, title, description with sources and asset credits, "not medical advice" for health topics.
