# Quality checks

## Look at the frames (only eyes can do this)
`node tools/capture.mjs sheet review/sheet.jpg 0.5 10` then open it. Reject a shot if:
- it only shows a person standing or talking, or does not show what the line says
- a prop floats, clips or intersects a hand; a limb passes through a body
- the subject is cut off, hidden behind captions or too small to read on a phone
- same framing as the previous shot
- flat or blown-out lighting, empty background with no depth, glow turned white
- the character changes look, or the face is black/broken
- the science picture contradicts the research
Then full frames of the doubtful times: `node tools/capture.mjs frames review/f "2.1,7.8"`.
Score each shot 1-5 on clarity, beauty, motion. Fix every score under 4. Two fix rounds, then report what is still weak.

## Measure the render
`python SKILL/scripts/qa.py renders/x.mp4` checks size, fps, length, loudness, peak, black and frozen stretches.
It cannot judge beauty or truth; the frame review does.

## Render time
Software WebGL: 3-5 s per frame, so 35 s is 50-90 min. Run the final render in the background with a 2 h limit, or split it by time range. Iterate with sheets. Final only when the sheet passes.
`QS='&res=1.5'` supersamples (sharper, about 2x time). Set `SOFTWARE_GL=1` without a GPU and `CHROME=<binary>` if not found.
