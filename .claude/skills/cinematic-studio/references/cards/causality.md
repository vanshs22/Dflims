# Causality DAG

`causality_dag`: the causal chain the pictures must show, as ordered stages. Set `"medical": true` (or `"mechanism": true`) on a film that explains a body or a machine: it then must have one.
```json
"medical": true,
"causality_dag": [
  {"id": "swallow", "zone": "throat", "things": ["magnet"], "mode": "external", "say": "you swallow"},
  {"id": "travel", "zone": "bowel", "things": ["magnet", "loop"], "mode": "inside_lumen", "say": "into your bowel"}]
```
`things` are cast names. `say` is a run of words from the script; the stage's window goes from the first of them to the end of that line. `mode`: `inside_lumen` (each thing, other than the gut itself, stays within 1.05 x the radius of a `gut` centre line), `external`, `clinical`. `scripts/causality_check.py <project>` fails when stages are out of order, a thing is never on screen in its window, or it floats outside the lumen. It reads what `film.py look` measured; `film.py final` runs it and stops on a fail (`NOGATE=1` overrides). `film.py contact <name>` renders the beat stills to `review/qa_contact_clean.png` and `qa_contact_labeled.png`.

Which parts touch, hold or drive each other is not written here but as `rules` in `director_plan.json` (references/science.md, "Any topic"). They reach a thing by its cast name and a part of it as `thing.part`: a build part's `name`, or an object's `name` in a custom file or downloaded model.
