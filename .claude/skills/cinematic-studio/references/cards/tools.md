# What to use when

| Need | Tool | Documented in |
|---|---|---|
| start a film | `film.py new <name> --shape <shape>` | references/story.md, step 3 |
| whose turn, what is missing | `film.py crew <name>` | references/crew.md |
| break any topic into parts, links, states, rules | `director_plan.json`, `director_check.py <name>` | references/science.md "Any topic"; fields: references/visuals.md |
| what `film.json` can say | `film.py check`, `film.py list` | references/film-file.md |
| parts that drive each other | `"mech"`, then the `run` verb | cards/machines.md |
| what is wrong inside a person | the `reveal` verb | cards/reveal.md |
| a thing the ready parts lack | `build`, `custom`, then `film.py object <name> <thing>` | references/build-real.md |
| any open-licensed mesh as a prop | `fetch_assets.py model` | references/visuals.md "Assets" |
| mood and light (`workshop_lamp` for a bench) | `"atmosphere"` | references/visuals.md "Atmosphere" |
| see beats; see what moves | `film.py contact <name>`, `film.py triplets <name>` | references/viewers.md |
| approval before final | `critic_loop.py <name>` | references/viewers.md "Critic loop" |
