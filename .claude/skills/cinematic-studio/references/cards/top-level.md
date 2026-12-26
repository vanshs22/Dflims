# Top level of film.json

One `film.json` describes the whole short. `scripts/film.py` checks it, speaks it and renders it. Nobody writes three.js. `film.py new <name> --shape <shape>` gives you a finished starter in that shape: keep its form, replace every line and picture.

## Top level
`loop` (true: the end runs into the start, see story.md), `title`, `remember` (the one sentence a viewer repeats), `question` (what the first picture makes people ask), `sources` (2+), `watermark` (small text in the top left corner, off by default), `voice` {name, speed, outro}, `music` (a file in `assets/music/`), `scenes`.
