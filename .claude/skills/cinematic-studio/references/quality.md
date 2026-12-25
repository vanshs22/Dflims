# Quality gates for the hand-written route

Films made from `film.json` use the table in SKILL.md instead. Here all must pass, in order. A failed gate sends you back, not forward.

| Gate | Command | Must say |
|---|---|---|
| 1 story | `scripts/storyboard_check.py <project>` | STORYBOARD OK (run again after the voice exists, for pace) |
| 2 frames | `scripts/frame_check.py <project>/review/s` (one frame per shot) | FRAMES OK |
| 2b motion | `scripts/motion_check.py <project>` (fast, no rendering) | MOTION OK |
| 3 eyes | open the contact sheet, score it (below) | every shot 4 or 5 |
| 4 file | `scripts/qa.py renders/x.mp4` | QA OK |
| 5 motion | `scripts/frame_check.py renders/x.mp4`, then a 2 fps strip | FRAMES OK, and the strip shows no jump or pop |

Strip: `ffmpeg -i x.mp4 -vf "fps=2,scale=180:320,tile=10x4" -frames:v 1 strip.jpg`

## Release gates (both routes)
`scripts/qa.py <project> --video x.mp4` must say QA OK on the final MP4. It checks:

| Measure | Pass |
|---|---|
| mean luma (median frame) | 0.42 to 0.54 |
| near black (luma < 0.08) | 4% to 15% of the picture |
| tonal range p95-p05 | at least 0.48 |
| renderer | not SwiftShader (`ALLOW_SWIFTSHADER=1` accepts it) |
| novelty (`novelty_check.py`) | no static hold over 4 s, no composition over 4.5 s, median shift 3.6 s or less |
| blind audit (`vlm_audit.py`) | recall 85% or more, craft 8 or more, no hole, floating or washed-out flag, no 3 frames from one camera |
| causality (`causality_check.py`, if present) | exit 0 |
| still hold | none over 0.5 s |
| loudness | -14 ±1 LUFS |
| true peak | -1.5 dBTP or lower |
| voice over music | 18 to 21 LU |

Too dark or too bright: change the light preset (`light`), not the colours one by one. Something invisible inside: a `cut` cutaway or the `glow` verb (references/film-file.md).

Run before qa.py, on the final MP4: `vlm_audit.py prepare <project>`, two fresh agents (references/viewers.md), then qa.py.

The novelty gate needs a venv; without it qa.py falls back to SSIM with a warning, which cannot tell a cut from motion:

```
python3 -m venv /home/user/qa-venv
/home/user/qa-venv/bin/pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
/home/user/qa-venv/bin/pip install transformers lpips opencv-python-headless numpy pillow
```

## Gate 3: score every shot 1-5, write the lowest and why
- **Says the line:** would a muted viewer get the point?
- **Object quality:** reads as a real thing, with joints joined, materials distinct, no primitive-shape look.
- **Depth:** foreground, subject, background; a key and a rim light.
- **Composition:** subject clear of captions and edges; different size or angle from the neighbour shots.
- **Change:** something new happens inside the shot, not only the camera.

## Gate 3b: story, asked before rendering
Does line 1 make a stranger stay? Is there a question still open at the halfway point? Is the biggest surprise in the
second half? Does the last line pay off line 1? Can the last frame cut back to the first?

## Report
State what failed, what was fixed, what is still weak. Passing the scripts does not mean the video is beautiful or true.
Never claim it beats another channel: only viewers' retention can show that.

## Render time
Software WebGL: 1-2 s per frame for object scenes, 3-5 s for full human and anatomy scenes. Iterate with sheets.
`QS='&res=1.5'` supersamples. Set `SOFTWARE_GL=1` without a GPU and `CHROME=<binary>` if not found.
