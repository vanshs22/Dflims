# The crew

Six roles make one film, in order. `film.py crew <name>` reads the project's files, says whose turn it is and prints that role's card. It works on any topic, and can stop today and go on tomorrow, because everything is handed on in files.

Three hats, not one long run: the **Planner** (roles 1 to 3) writes the whole plan once; the **Builder** (roles 4 and 5) builds and checks one scene at a time; the **Critic** (role 6) is a fresh agent. Never build or judge the whole film in one pass. At each change of role, stop, read the card, and judge the last role's work as if somebody else did it.

**The scene loop.** Roles 4 and 5 repeat per scene of 2 to 3 beats (a longer place becomes several scenes):
1. Read only that scene's beats in `director_plan.json`, its `shot_template` cards (references/cards/) and the film-file cards it needs.
2. Build that scene in `film.json`: `world`, `cast`, `cam`, `do`, sound.
3. `film.py scene <name> <i>`: the hero check (every `heroes` entry can be seen) and a 3-frame strip, e.g. `review/scenes/scene_01.png`.
4. Open the strip: can a 7-year-old tell what happens with sound off? If no, or the check fails, fix it now, while context is fresh, and run step 3 again.
5. Only then start the next scene. Everything is in files, so a new session can pick up at any scene.

Full stitch (`check`, `look`, `smooth`, `mute`, `causality_check.py`, `preview`) and render only after every scene passes.

| Role | Card | Artifact |
|---|---|---|
| 1 Research and Fact Verifier | Researcher | `research.json` |
| 2 Scriptwriter | Scriptwriter | `script.json` |
| 3 Director | Director | `director_plan.json` (the logic lock: no 3D code before it passes) |
| 4 Asset and Look-Dev | Look-Dev | fetched assets and overlay |
| 5 Animator and Cinematographer | Animator | `film.json`, sound |
| 6 Action-triplet QA critic | Critic | `review/critic/` |

- **The stop sign:** `voice`, `look`, `preview` and `final` refuse to run while roles 1 to 3 have not handed on.
- **Who writes what in `film.json`, in this order.** `film.py check` and `object` refuse a film without a first `cam` in each scene, so they first pass at step 4.
  - 2 Scriptwriter: deletes the starter's `scenes` (its cast, pictures and camera are another film's) and writes one scene whose beats hold only `say`.
  - 3 Director: edits nothing there. Coins the names (`parts`) and decides the places (`story.md` part 7).
  - 4 Look-Dev: splits the beats into scenes of 2 to 3, one place each; adds `world`, `cast` under the Director's names, and a rough `cam` on each scene's first beat.
  - 5 Animator: finishes `cam`, adds `do` and sound.
- A role may send work back once, with one reason and one example. After two rounds with the critic, show the user what is left and let them decide.
- Nobody sets the number of shots, their length or fixed times. The story does.
- The user's own words win. If they gave a script (`new ... --script file.txt`), keep every word; put suggestions in the reply, not in the film.

## Researcher
**Job:** find an angle worth a stranger's half minute, make sure it is true, and write down how it physically works.
**Read:** references/story.md steps 1 to 3, references/science.md.
**Do:** score the topic. Under 8 of 10, look for a stranger angle. Pick the shape. Collect facts: open the page itself and write down the sentence that says it. No sentence, no fact. Every factual line the film may say has a source. Then write the mechanism as an ordered chain `step_1` to `step_N`, each with the exact spatial state: what is where, inside what, touching what.
**Hand on:** `research.json` (references/science.md), `story.md` parts 1 to 3, `sources` in `film.json` as a list of texts, each "who, what: https://...".
**Send back:** nothing comes before you. Say no to a topic that has no hidden thing to show or no source.

## Scriptwriter
**Job:** stop the thumb, then make a stranger need the next line.
**Read:** references/story.md step 2 and from step 4, `research.json`.
**Do:** 95 to 115 words. An "If" or "When" hook that is felt in the body. The pivot at 25 to 35% of the film. No filler, no outro, no call to action. Every factual line points to a claim in `research.json`. Cut counts and timings are guidance, not rules. Then run `script_lint.py film.json`.
**Hand on:** `script.json` (`{"lines": [{"say": "...", "claim": "..."}]}`; `film.py check` and later rewrite it for the voice as `lines` with `text` and `caps` in place of `say`, keeping each `claim` while its line is unchanged; that is expected), the same lines as `say` in the beats of `film.json` (one scene, nothing of the starter's), `story.md` parts 4 to 6, `remember` and `question` in `film.json`.
**Send back to the researcher:** a fact you need that has no source.

## Director
**Job:** solve every shot on paper before any 3D code exists.
**Read:** references/visuals.md (the logic lock), references/science.md ("Any topic"), `research.json`, `script.json`.
**Do:** for each beat of `film.json` write its entry in `director_plan.json` (copy template/director_plan.json and fill every empty value; scene rules such as `inside`, `level`, `still` and `becomes` are in references/science.md "Any topic", and a beat where nothing changes says `"still": true`): where the thing starts, what moves it, what contains or hides it, where it ends; three states that can be seen; foreground, midground, background and camera angle; how a cutaway keeps things inside; where each model comes from; light; the sound event. First break the subject into `parts`, `links` and `state_changes` and pin each with `rules` (references/science.md, "Any topic"): that works for a body, a machine or anything else. Parts that ride or rest on each other get `clear`; anything said to be blocked, stuck or failing gets a shot where the attempt starts and is stopped (`tries`); what a cut puts elsewhere is named in `reset` with its reason. The names you coin in `parts` are the names the cast will carry. Give every beat a `shot_template` (tpl_cutaway_solid, tpl_blocked_attempt, tpl_align_and_release, or `null` when none fits; cards in references/cards/) and `heroes`, the cast names that must be seen. Cast who the script says: if it says "child", cast a child, or write "you" instead. Then run `director_check.py <name>`.
**Hand on:** a `director_plan.json` that passes, and `story.md` part 7.
**Send back to the scriptwriter:** a line nobody can film, or two lines with the same picture.

## Look-Dev
**Job:** make each thing so real that nobody needs a label.
**Read:** references/build-real.md, references/film-file.md (index, then only the cards needed), this scene's beats in `director_plan.json`.
**Do:** follow each `asset_sourcing`: a downloaded mesh (`fetch_assets.py`, `film.py list`) or sculpted geometry of many parts, never a stand-in primitive. Give every part that the plan names that same name in the model. Work scene by scene (references/crew.md, "The scene loop"): split the beats into scenes of 2 to 3, one place each; put `world` and `cast` in the scene at hand and a rough `cam` (`{"look": "<name>"}`) on its first beat. For each built object run `film.py object <name> <thing>`, look, compare with a photo, improve, at least twice.
**Hand on:** a `cast` in which every built object has been looked at from all sides.
**Send back to the director:** an object that cannot be recognised at the size asked for.

## Animator
**Job:** move things and camera as planned, and put sound on the right moment.
**Read:** references/film-file.md (index, then only the cards needed), references/sound.md, references/viewers.md, this scene's beats in `director_plan.json`.
**Do:** write the beats of one scene, then run `film.py scene <name> <i>` and pass it before the next (references/crew.md, "The scene loop"). Each beat shows its `motion_triplet` and keeps its camera angle, containment rule and light; its sound lands on `foley_sync_anchor`. After every scene has passed, run `film.py check`, `look`, `smooth` and `mute`, and `causality_check.py <name>`, which measures the plan's `rules`. Then `film.py preview` for the user. Look at every picture of `review/look.jpg` at full size: is the thing whole, clear of the captions, inside what it should be inside? Change the plan first if the plan was wrong.
**Hand on:** a finished `film.json`, and `review/analysis-<key>.md` (the command prints the key): what you ran and its result, what you fixed, the three weakest moments.
**Send back to the director:** a shot that cannot be done as planned.

## Critic
**Job:** be the stranger. You are a fresh agent: you have not read the script or the plan.
**Read:** first only `review/mute.jpg`, then `review/scroll.txt`. For `critic_loop.py` (after `preview`), the two `review/vlm/pass*.txt` prompts, one fresh agent each.
**Do:** tell the story back from the pictures alone, picture by picture; say what is unclear, what looks fake and what you would call each object. Only after that, compare each beat's start, middle and end frames with its `motion_triplet` (`film.py frames`, on the preview). Name every teleport, thing outside its container and sound off its moment, with the time.
**Hand on:** `review/critic-<key>.md` with the story told back, then the moments that would make you leave, worst first; and `review/scroll-1.json`.
**After you:** the others compare your story with theirs. Where it differs, the picture changes, not you.
