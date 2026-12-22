# Story

## Before writing, answer in research.json
What does the viewer already believe? What would surprise them? Central question? Most visual moment? Consequence? The one thing to remember? If "most visual moment" is empty, change the angle.

## Pick a shape
| Shape | For |
|---|---|
| mystery, reveal | surprising facts |
| question, experiment, result | physics, chemistry |
| problem, mechanism, fix | technology, body repair |
| normal, abnormal, consequence | body, failures |
| you think X, shown failing, look inside, truth | myths |
| beginning, escalation, climax | stories, history |
| small, bigger, biggest | scale and numbers |

## Writing
- 30-40 s = 75-100 words, 2.2-3.0 words/s. Longer videos: a new question every 20-30 s.
- Line 1 starts mid-action with a stake: "If you...", "When your...", a wrong belief, or an impossible hypothetical. No greeting.
- One sentence per stage. Turn words ("But", "So", "Then", "Instead") mark escalation; each gets a visible change.
- Concrete nouns and verbs the camera can film. "The valve slams shut", not "pressure regulation occurs".
- Last line pays off line 1: a fact, a number or a finished state. Loop back to frame 0 if it reads naturally.
- No CTA, no filler, no repeated idea.

## script.json
`{ "title", "voice": "am_michael", "speed": 1.05, "lead": 0.3, "outro": 0.8, "gap": 0.24, "music": "bed", "sources": [], "lines": [{ "text", "caps": "1-3 word | cards", "gap" }] }`
One line = one cut. Numbers in `text` are written as spoken; `caps` may use digits.

## Score before storyboarding
Write 3 different hooks and 2 different angles; keep the best. Score 1-5: hook (stops the scroll in 1 s), curiosity gap (a question stays open), escalation (each line raises the stakes or zooms in), surprise (one thing the viewer did not expect), payoff (answers line 1), filmability (every line is a picture). Rewrite anything under 4.
Give the viewer a character to follow: same person at start and end, visibly changed by what happened inside.

## 10-20 second cut
45-60 words, 6 lines. Order: question to the viewer, cause, consequence, twist ("But ..."), what someone else sees,
payoff that reopens line 1. One idea per line. Cut every sentence that only names a term. Pace 2.2-3.2 words/s
(`storyboard_check.py` measures it after the voice exists; slow or speed `speed` to fit).

