# Viewers

Simulated viewers find weak moments. They cannot tell you how many real people will stay, and two runs on the same script differ by chance. So the scroll test passes or fails nothing; only the mute test below can stop a film. Use the reasons. The method is adapted from Scouty's MIT-licensed `scroll-test` skill (github.com/tryscouty/scouty-skills).

## Reasons people leave (script)
**Before anything is built**, test the words: `film.py scroll <name> --script` (the pictures are what `see` says they should be).
**After it is built**, the readers must get what is on screen, not what was meant: `film.py mute <name>` makes `review/beats.jpg` (a row per spoken line). A fresh helper who knows nothing describes each row into `review/seen-<key>.txt`. Where that differs from `see`, the director changes the shot.

Ask the director too, against references/story.md: does each line cause the next, is there a "but" turn by about 13 s, does it stop on the payoff (no outro, plea or filler reaction)?

1. `film.py scroll <name>` writes `review/scroll.txt`: what is said and seen, second by second.
2. Give that file, and nothing else, to three fresh readers (new subagents or chats). Do not say what you hope for. Each writes `review/scroll-N.json`.
3. `film.py scroll <name>` again lists the reasons, most common first. A reason from two readers about the same moment is worth a fix. One voice is worth a thought.

## Mute test (pictures)
**Two stages, both before the full render.** Stage 1, stills: `mute`, then readers answer from `review/mute.jpg`: what happens, what looks like a toy, which background is blank, what cannot be told? Fix those first; a render is not spent on a picture that fails here. Stage 2, motion and sound: `preview`, then `frames` and `listen`; stills cannot show a hovering fall or a flat voice.

`film.py mute <name>` makes `review/mute.jpg`, without captions. Give a fresh reader that picture only: no script, no sound, no topic. Ask:
1. What is this video about?
2. Where are we in each picture?
3. What happens, step by step?
4. What looks toy-like, cut off or broken?

**A wrong answer to 1, 2 or 3 is a hard fail:** no full render until a new fresh reader gets it right. Change the picture, never explain it to the reader.

| They say | Change |
|---|---|
| slow | cut the line or start the next picture earlier |
| confusing | name the thing again; one thing in the picture |
| unbelievable | add a `tag` with the source, or drop the number |
| preachy | delete advice and morals |
| seen-it | a stranger true detail, earlier |
| ugly | less gore: a clean glass body, not wounds |

## Blind audit (release gate)
`vlm_audit.py prepare <project>` writes `review/vlm/`. No outside service: the readers are two fresh subagents or chats.
1. Reader 1 gets `pass1.txt`, `strip.png` and `triplets.png` only, no script and no topic. It writes `pass1.json`. `triplets.png` has a row per moving beat (start, middle, end), from `film.py contact` or `film.py triplets`; the reader says whether things move or teleport, which stills cannot show.
2. Reader 2, another fresh one, gets `pass2.txt`. It judges reader 1's account against the script and writes `pass2.json`.
3. `vlm_audit.py score <project>` (qa.py runs it). Answers are tied to the video's hash: after a new render, start again.

Never write or edit the answers yourself, and do not tell either reader what you hope for.

## Critic loop (approval for `final`)
`critic_loop.py <project>` makes the contact and triplet sheets, runs the stills and causality checks and `vlm_audit.py prepare`; readers 1 and 2 answer as above. Reader 2 also gives `overall_score`, `defects` and `pass`. `critic_loop.py <project> --judge` logs to `review/critic/log.json`, prints the fix list and writes `QA_APPROVED.json` only at score 8.5 or more, no critical defect and every check passing (`vlm_audit` score included). It patches nothing: you do, then run it again. After 3 iterations without approval, show the user the log.

Probe checks: a `things/<file>.js` group may set `userData.probe = () => ({...})`; shapes and check names are at the top of `scripts/causality_check.py`. Name the ones the film has in `"probe_checks"`.

## What really decides
- Five real people who do not know the topic, on a phone, with sound. Ask what they remember an hour later.
- After posting: YouTube Studio, viewed against swiped away, and the drop-off curve. Put the seconds where people left next to the shot list and trust those over anything above.
