# Story

People decide in one second and leave at the first dull moment. Write for a stranger with their thumb on the screen.

## Choose the topic angle
Take the version that happened to a person, or happens to the viewer. "This man held in a sneeze" beats "why sneezing matters". Before writing, answer: what does the viewer wrongly believe, what is the strangest true detail, what is the one picture nobody has seen? No strange true detail: change the angle.

## The hook (0-3 s)
Write five hooks of at least three shapes. Spoken line 16 words at most, and a picture that is already moving.
| Shape | Pattern |
|---|---|
| Effect without cause | something odd happens to someone; the reason is the film |
| You, right now | "If you cross your legs for too long..." |
| Wrong belief | the thing everyone does, going wrong |
| Impossible size | one number the picture can show |
| Danger in the ordinary | a daily habit with a real consequence |

- **Show the effect, hide the cause.** "He held in a sneeze, and it blew a hole in his windpipe" answers itself. "...and then his neck began to swell" makes people wait for why.
- Second 0: a body, a face or an object in action, with a sound. Never a standing person, a title or a greeting.
- The first line must be true and sourced. No invented motive, time or number.

## The body: a new reason to stay every 3-5 s
| When | Job |
|---|---|
| 0-4 s | the odd effect |
| 4-9 s | go inside: the cause starts, one thing to follow |
| 9-15 s | it gets worse, with one number at most |
| about half-way | the break: silence, then the biggest picture and the biggest sound |
| after it | the detail people repeat to friends (it *crackled*) |
| then | how small, how big or how long, next to a thing they know |
| end | back to the first situation, changed; the last picture leads into the first |

- One sentence, one picture, one verb you can film: rips, slams, swells, leaks.
- Say the plain noun again ("the hole"), not "it" or "the tube", after every change of picture.
- Join lines with "so", "but", "until". If "and then" fits, a line is missing or useless.
- A number needs something to compare it with on screen.
- Name the source on screen once (`tag`), when the claim is hardest to believe.
- No advice, no moral, no "remember to". End on the picture.
- 65-90 words. `film.py voice` slows the voice by itself when it passes 3 words a second.

## Test it before drawing it
`film.py scroll <name>`: references/viewers.md. Rewrite the line a viewer left on, then test again with a fresh reader.

# The older hand-written route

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

