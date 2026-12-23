# Scroll test: ten strangers

A rehearsal, not a forecast. Simulated viewers find weak moments; they do not predict views. Say so when you report it. The method is adapted from Scouty's MIT-licensed `scroll-test` skill (github.com/tryscouty/scouty-skills).

1. `film.py scroll <name>` writes `review/scroll.txt`: what is said and seen, second by second.
2. Give that file, and nothing else, to three fresh readers (new subagents or chats), numbered 1, 2 and 3. Do not say what you hope for. Each writes `review/scroll-N.json`. One reader alone swings by 2 or 3 viewers on nearly the same script.
3. Run `film.py scroll <name>` again. It adds the three together, and passes when:
   - at most 1 of 10 left by second 3 and at most 3 by second 10;
   - no single reason was given by 3 or more in 10;
   - at least 8 in 10 watched it longer than a dull control short (people who finish both are left out), and at least 2 in 10 more stayed to the end.

The sheet also holds a dull control short in random order. Without it the numbers mean nothing: one reader gave three very different scripts the same "2 of 10 stayed".

| They say | Change |
|---|---|
| slow | cut the line or start the next picture earlier |
| confusing | name the thing again; one thing in the picture |
| unbelievable | add a `tag` with the source, or drop the number |
| preachy | delete advice and morals |
| seen-it | a stranger true detail, earlier |
| ugly | less gore: a clean glass body, not wounds |

After it is posted, put the real drop-off points next to these and trust the real ones.
