# Cinematic Studio: design

**Intent:** a Claude skill that turns a topic into a high-quality vertical 3D explainer, better than the reference Shorts.

**Goals:** research with sources, script, storyboard, three.js render, automatic checks, finished MP4.
**Non-goals (now):** Blender, landscape, long documentaries, real-time app.
**Anti-goals:** a narrator over a standing character; unsourced claims; copying a channel's scripts, names or art.

## Approaches
1. Upgrade the zackd three.js engine. Anatomy, hand grip, captions, mix and frame checks already work. **Chosen.**
2. New engine (React Three Fiber + Remotion). Cleaner, but everything gets rebuilt before the first video.

## Constraints
- Repo is public and the zackd engine states no licence: commit only our files. `scripts/setup.py` builds the engine from the user's zip.
- No GPU here: software WebGL, about 2.5-3.5 s per frame at 1x.

## Parts
- `SKILL.md`: the pipeline and its gates.
- `references/`: story, direction, science, quality checks, engine notes.
- `overlay/quality.js`: strand hair, skin detail, fabric, eye catchlight; grade with sharpening. `overlay/kit.js`: named camera moves.
- `scripts/`: setup, build (check, sheet, frames, video), qa.
- Scope set by the user: improve the skill itself; no hand-polished sample video.
