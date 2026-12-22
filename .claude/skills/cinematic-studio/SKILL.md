---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 30-60 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given.
---

# Cinematic Studio

Direct first, code second. Never go from topic to shots without the storyboard.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`.

## Setup (once)
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

## Ask once, only what is missing
Topic or script, audience, length (default 35 s). Given a bare topic, take the defaults and say so.

## Pipeline: each stage writes a file and passes its gate before the next
| # | Stage | Read | Output | Gate |
|---|---|---|---|---|
| 1 | Research | references/science.md | `research.json` | every claim has 2 sources or is marked uncertain |
| 2 | Story | references/story.md | `script.json` | hook in first line, payoff answers it |
| 3 | Storyboard | references/direction.md | `storyboard.json` | `scripts/storyboard_check.py <project>` passes |
| 4 | Assets | references/engine.md | list of modules/models to reuse or build | each new object previewed alone |
| 5 | Voice | references/engine.md | `data/narration.wav`, `words.json` | 2.2-3.0 words/s |
| 6 | Build shots | references/engine.md | `src/shots.js` | `capture.mjs check` prints CHECK OK |
| 7 | Look | references/quality.md | contact sheet | `scripts/frame_check.py review/s` passes, then **judge every frame** |
| 8 | Render + QA | references/quality.md | MP4, cover, description | `scripts/qa.py` and `scripts/frame_check.py` pass on the MP4, then check a 2 fps strip |

New project: `python SKILL/scripts/new_video.py <name>`.

Fix only the shot that failed. Re-render the sheet after every fix.

## Non-negotiables
- Every narration line changes what the viewer sees. No narrator over a standing character.
- Objects that a character holds are attached to the hand, never floating.
- One idea per shot; meaning shown by colour, motion or scale, not by labels.
- Scientific claims are sourced; simplified visuals are not presented as literal.
- Original script, art and sound. Never a channel's name, logo, scripts or footage.
- Say what was not checked. A render that finished is not a good video.

## Deliver
MP4, `renders/cover.jpg`, title, description with sources and asset credits, "not medical advice" for health topics.
