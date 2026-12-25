---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 35-48 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given.
---

# Cinematic Studio

Story first, pictures second, sound third, and nothing is code: one `film.json` holds the whole film. Never go from topic to pictures without the story sheet.

Shapes: `case` something odd happened to one person, `belief` everyone is wrong about it, `what-if` one thing changes, `how-it-works` an everyday thing seen inside, `journey` travel with one small thing, `true-event` a person in danger, `comparison` a number made real.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`.

## Setup (once)
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

## Ask once, only what is missing
Topic or script, audience, length (default 35 to 48 s, 95 to 135 words; 26 to 35 s for one mechanism; about 170 words a minute). Given a bare topic, take the defaults and say so.

## Pipeline
In this order; each step must be done before the next:
1. **Research** with sources (references/science.md).
2. **Script**: the five-beat chain (references/story.md), then `script_lint.py film.json`.
3. **Storyboard**, `film.py check`, and for a medical or mechanism film the `causality_dag` (references/visuals.md).
4. **Voice**: local Kokoro, so the script never leaves this machine.
5. **Look**: `film.py look <name>`, then `causality_check.py <project>` (it needs the voice and what `look` records).
6. **Critic loop**, before the long render: `critic_loop.py <name>` (contact stills, stills check, `causality_check.py`, `vlm_audit.py prepare`), two fresh agents who have seen neither script nor plan, then `critic_loop.py <name> --judge`. Patch what the fix list says and repeat, 3 iterations at most (references/viewers.md).
7. **Final**: `film.py final` (after the `preview` below; refuses without a `review/critic/QA_APPROVED.json` newer than `film.json`), then `qa.py <project> --video x.mp4` (references/quality.md).

Text on screen besides captions (`tag`, `big`, `callout`) needs `"required_label": true` on its beat, two per film at most, or `check` fails.

Only broken things stop the work: a wrong name, a missing file, an empty or covered picture, a picture that flashes, lost words, bad loudness. Everything about story, cuts and pace is a note to think about. **No tool sets the number of shots or how long each lasts; the story does, within the hold limit in references/visuals.md.**
**`film.py crew <name>` says whose turn it is, what is missing and what that job must do.** Run it after every step. The cards are in references/crew.md.
**With subagents, give each job its own fresh helper:** paste it the output of `film.py brief <name> <job>`. `voice`, `look` and `preview` stop while a story part is missing.

| Job | Read | Commands | Hands on when |
|---|---|---|---|
| Producer | references/story.md 1-3, references/science.md | `film.py new <name> --shape <shape>` (`--script file.txt` if the user gave the words), `film.py list` | the topic scores 8 of 10 or you say why not; every claim has a source |
| Hook writer | references/story.md 2, 4 | | five hooks, fresh readers pick one |
| Writer | references/story.md 5 on | `film.py scroll <name> --script`; `script_lint.py film.json` (also runs inside `check`) | every line leaves a question; the viewers do not leave the script |
| Director | references/visuals.md | | every line has something that happens, a place and a camera |
| Builder | references/build-real.md, references/film-file.md | `film.py object <name> <thing>` | you looked at every object from all sides and a stranger could name it |
| Editor | references/film-file.md, references/sound.md | `film.py check <name>` | FILE OK, and each note is answered or ignored for a reason |
| Analyst | references/viewers.md | `film.py look`, `smooth`, `mute`, `scroll` | FRAMING OK, SMOOTH, and you **looked at every picture yourself** at full size |
| Critic (fresh, has not seen the plan) | only `review/mute.jpg`, then `review/scroll.txt` | | the story told back from pictures is the story you meant |
| then | | `film.py preview <name>` | NOTHING BROKEN, you looked at `review/watch.jpg`, and **the user watched it with sound and said yes** |
| last | | `film.py final <name> --blur 4` | `scripts/qa.py <project> --video <mp4>` says QA OK |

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
