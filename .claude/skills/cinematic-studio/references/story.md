# Story

People decide in one second and leave at the first dull moment. Write for a stranger with their thumb on the screen. Everything here is craft advice. Numbers are starting points: break one when the story is better for it, and say why.

## 1. Is the topic worth a film?
Give 0, 1 or 2 for each. Under 8 of 10, look for a better topic or a better angle.
| Question | 2 points when |
|---|---|
| Strange in one sentence? | a friend would say "wait, what?" |
| True, with a primary source? | a paper, a report, the people who were there |
| A hidden mechanism? | something nobody can see with their own eyes |
| Shocking first frame without words? | the picture alone stops the thumb |
| Could it happen to the viewer? | they have done the same thing this week |

Vary the shape between films (a case, a wrong belief, a "what if", a journey through something). A channel where every film has the same skeleton looks machine-made to people and to YouTube.

## 2. One question
Write three lines before any script:
- the question the first picture opens ("why does his neck crackle?")
- the answer, in one sentence
- the moment the answer lands, as late as it can be without feeling like a trick

Open that question in the first two seconds, let every line move towards the answer, answer it once, and stop soon after. A line that neither opens, raises nor answers it goes.

## 3. The strangest fact first
Order by surprise, not by time. Start with the oddest moment of the real story, then "he'd been driving when..." to go back.
A hook has three layers that work together, not three copies of the same thing:
- **picture**: the odd thing already happening on frame 1, never someone standing, a title or a greeting
- **words**: the odd fact, 16 words at most, without its cause
- **sound or text**: the noise that thing makes, or two or three words on screen

Write three hooks and read them aloud: effect without cause ("his neck crackled"), the whole claim ("one sneeze ripped a hole in his throat"), a warning ("never pinch your nose when you sneeze. This man did."). Keep the other two: they are the A/B test after posting.

## 4. The turn
- Join lines with "so", "but", "until". Where only "and then" fits, a line is missing or useless.
- Before the biggest moment, take things away: music out, a held breath of silence. Then the biggest picture and the biggest sound together.
- After it, give people the detail they will repeat to a friend, and something to measure it by (a grain of rice).
- Bring the first picture back once its meaning has changed. It is the cheapest strong payoff there is.
- End on a picture that runs into the first one. No advice, no moral.

## 5. Words
- One sentence, one picture, one verb you can film: rips, slams, swells, leaks.
- Say the plain noun again ("the hole") after a change of picture.
- Short sentences next to longer ones. Read it aloud: where you run out of breath, split.
- Around 3 to 3.7 words a second feels lively and stays clear. Slower for awe or sadness.
- True and sourced. No invented motive, time, number or feeling for a real person. Say "can climb to", not "climbed to", when that is what the source says.

## 6. Pace follows the story
A study of 180 films found that editing pace follows the story's structure (Cutting, 2016, Cognitive Research, doi 10.1186/s41235-016-0029-0). So there is no right number of cuts here. Ask of each shot:
- What does this one show that the last did not? Nothing: join them.
- Is the viewer done with it before it ends? Cut, or let something new happen in it.
- Does something need to sink in, be read or be compared? Hold.
- Same place, new cut: change the angle or the size clearly, or it looks like a mistake.
- Cut on the action or just before the word that names the thing.

`film.py watch` prints the length of every shot as information. Read it beside the script. Short runs should sit where things happen and long ones where they weigh.

## 7. Test it before drawing it
`film.py scroll <name>` (references/viewers.md) gives reasons, not a score. Fix the line people left on, then ask someone fresh.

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

