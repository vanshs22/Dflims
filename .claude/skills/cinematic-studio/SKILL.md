---
name: cinematic-studio
description: Make a high-quality 3D explainer video (vertical 1080x1920, 30-60 s) from a topic, script or brief, rendered with three.js. Covers research with sources, hook and script, storyboard, camera and character direction, voice, captions, render and quality checks. Use for "make an explainer / science short / Zack D style video", "what happens if...", "how does X work", or any request to turn a topic into an animated video, even if only a topic is given.
---

# Cinematic Studio

Story first, pictures second, sound third, and nothing is code: one `film.json` holds the whole film. Never go from topic to pictures without the story sheet.

Shapes: `case` something odd happened to one person, `belief` everyone is wrong about it, `what-if` one thing changes, `how-it-works` an everyday thing seen inside, `journey` travel with one small thing, `true-event` a person in danger, `comparison` a number made real.

`SKILL` = this folder. `STUDIO` = `work/studio/zackd` (the built engine). Run engine commands from `STUDIO`.

## Setup (once)
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

## Ask once, only what is missing
Topic or script, audience, length (default 35 s). Given a bare topic, take the defaults and say so.

## Pipeline
Only broken things stop the work: a wrong name, a missing file, an empty or covered picture, a picture that flashes, lost words, bad loudness. Everything about story, cuts and pace is a note to think about. **No tool sets the number of shots or their length; the story does.**
| # | Stage | Read | Command | Move on when |
|---|---|---|---|---|
| 1 | Topic, facts, story | references/story.md, references/science.md | `film.py new <name> --shape <shape>`, then fill in the project's `story.md` | the topic scores 8 of 10 or you say why not; every claim has a source; three hooks written, one chosen |
| 2 | Film file | references/visuals.md, references/sound.md, references/film-file.md | replace every line and picture of the starter `film.json`, `film.py check <name>` | FILE OK, and you have answered each note or have a reason to ignore it |
| 3 | Reasons people leave | references/viewers.md | `film.py scroll <name>` | you know the weakest moment and have fixed it or defended it |
| 4 | Pictures | references/film-file.md | `film.py look <name>` | FRAMING OK, and you **looked at every picture yourself** at full size |
| 5 | Mute test | references/viewers.md | `film.py mute <name>` | a fresh reader who sees only `review/mute.jpg` tells the story back |
| 5b | Smooth? | | `film.py smooth <name>`, then `film.py clip <name> <from> <to>` for the fastest moments | SMOOTH, or you looked at each named moment in the clip and it is meant to hit |
| 6 | Preview | | `film.py preview <name>` | NOTHING BROKEN, you looked at `review/watch.jpg`, then **the user watched it with sound and said yes** |
| 7 | Final | | `film.py final <name> --blur 4` | `scripts/qa.py` and `scripts/frame_check.py` pass on the MP4 |

Scripts are in `SKILL/scripts/`. A paid GPU is only for stage 7, after a price and a yes.
Before the first person: `make_character.py --setup`, then `fetch_assets.py bones` and `fetch_assets.py sfx`.
For a shot the film file cannot do, use the older hand-written route: references/by-hand.md, references/engine.md, `storyboard_check.py`.

If the mute test fails, change the picture, not the reader. Fix only the beat that failed, then look again.
`scripts/flash_check.py <mp4> --cuts 1.6,2.9` finds a shot that opens on the old picture; `preview` runs it for you.

## Non-negotiables
- Every narration line changes what the viewer sees. No narrator over a standing character.
- Objects that a character holds are attached to the hand, never floating.
- Cut when the story has something new to show, hold when something must sink in. Never cut to a timer.
- One idea per shot; meaning shown by colour, motion or scale, not by labels.
- Scientific claims are sourced; simplified visuals are not presented as literal.
- Original script, art and sound. Never a channel's name, logo, scripts or footage.
- Say what was not checked. A render that finished is not a good video.

## Deliver
MP4, `renders/cover.jpg`, title, description with sources and asset credits, "not medical advice" for health topics.
