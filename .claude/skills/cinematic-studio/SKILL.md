---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 30-60 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given.
---

# Cinematic Studio

Direct first, code second. Never go from topic to shots without the storyboard.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`.

## Setup (once)
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

## Ask once, only what is missing
Topic or script, audience, length (default 35 s). Given a bare topic, take the defaults and say so.

## Pipeline: do not move on until the gate passes
| # | Stage | Read | Command | Gate |
|---|---|---|---|---|
| 1 | Facts | references/science.md | | every claim has 2 sources, or is left out |
| 2 | Story | references/story.md, references/film-file.md | `film.py new <name>`, then edit `film.json` | `film.py check <name>` prints STORY OK |
| 2b | Scroll test | references/viewers.md | `film.py scroll <name>`, twice | SCROLL TEST OK from three fresh readers |
| 3 | Cast and things | | `make_character.py`, `fetch_assets.py` | each person seen close up: eyes, nose, hair |
| 4 | Pictures | references/film-file.md | `film.py look <name>` | FRAMING OK, then **judge every picture yourself** |
| 5 | Mute test | | `film.py mute <name>` | a fresh reader who sees only `review/mute.jpg` tells the story back correctly; clarity 7/10 or more |
| 6 | Preview | | `film.py preview <name>` | WATCH OK (pace, frozen or rushed moments, covered subjects, sound), you look at `review/watch.jpg`, then **the user watches it and says yes** |
| 7 | Final | references/quality.md | `film.py final <name> --blur 4` | `scripts/qa.py` and `scripts/frame_check.py` pass on the MP4 |

Scripts are in `SKILL/scripts/`. A paid GPU is only for stage 7, after a price and a yes.
Before the first person: `make_character.py --setup`, then `fetch_assets.py bones` and `fetch_assets.py sfx`.
For a shot the film file cannot do, use the older hand-written route: references/direction.md, references/engine.md, `storyboard_check.py`.

If the mute test fails, change the picture, not the reader. Fix only the beat that failed, then look again.

## Non-negotiables
- Every narration line changes what the viewer sees. No narrator over a standing character.
- Objects that a character holds are attached to the hand, never floating.
- One idea per shot; meaning shown by colour, motion or scale, not by labels.
- Scientific claims are sourced; simplified visuals are not presented as literal.
- Original script, art and sound. Never a channel's name, logo, scripts or footage.
- Say what was not checked. A render that finished is not a good video.

## Deliver
MP4, `renders/cover.jpg`, title, description with sources and asset credits, "not medical advice" for health topics.
