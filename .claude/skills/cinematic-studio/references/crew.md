# The crew

Eight jobs make one film. `film.py crew <name>` reads the project's files, says whose turn it is and prints that person's card. It works on any topic, and can stop today and go on tomorrow, because everything is handed on in files.

- **With helpers, one fresh helper per job** is best: `film.py brief <name> <job>` prints exactly what to paste to it. A job done in a small, clean chat is done properly; one long chat that does everything skips the story and runs out of room.
- **The stop sign:** `voice`, `look` and `preview` refuse to run while a part of the story sheet is missing.
- **One AI alone** plays the jobs in turn. At each change, stop, read the card, and judge the last job's work as if somebody else did it.
- **With helpers** (subagents or fresh chats), give each only its card and the files it names. A split that works: one helper is producer, writer and director and hands on `story.md`; a second builds, edits and analyses from that file alone; a third, the critic, sees only the pictures. The critic is always somebody who has seen neither the plan nor these notes.
- Each job may send work back once, with one reason and one example. After two rounds with the critic, show the user what is left and let them decide.
- Nobody sets the number of shots, their length or fixed times. The story does.
- The user's own words win. If they gave a script (`new ... --script file.txt`), keep every word; put suggestions in the reply, not in the film.

## Producer
**Job:** find an angle worth a stranger's half minute, and make sure it is true.
**Read:** references/story.md steps 1 to 3, references/science.md.
**Do:** score the topic. Under 8 of 10, look for a stranger angle in the same topic. Pick the shape. Collect facts, each with the source that saw it first; a video or a blog that repeats it is not a source. Write what the film must not claim. List what must be shown and whether it exists (`film.py list`).
**Hand on:** `story.md` parts 1 to 3, `sources` in `film.json` as a list of texts, each "who, what: https://...". Search the web for the number or event, open the page itself, and write down the sentence that says it. No sentence, no fact.
**Send back:** nothing comes before you. Say no to a topic that has no hidden thing to show or no source.

## Hook writer
**Job:** the first two seconds. A thumb is already moving; make it stop.
**Read:** references/story.md steps 2 and 4, and parts 1 to 3 of `story.md`.
**Do:** write five hooks that differ in kind: an effect without its cause, something that sounds wrong, a clock or a danger to the viewer, an argument people have, a number that seems impossible. For each: the first picture (what is already moving or about to hit), the words, the sound. Then have three fresh readers each pick one and say why, giving them only the five, or, alone, reread them an hour of work later as a stranger. Choose.
**The bar:** the picture alone, sound off, must raise a question. A person standing still, a title, or a calm object is not a hook.
**Hand on:** `story.md` part 4: five hooks, what each reader picked, the one chosen and why.
**Send back to the producer:** a topic in which nothing can move, hit, break or surprise in the first second.

## Writer
**Job:** make a stranger need the next line.
**Read:** references/story.md from step 5, part 4 of `story.md`, and only its facts.
**Do:** start with the chosen hook. Write the lines. After each, write what the viewer now wonders; if that is nothing, the line goes. Say it aloud: short words, one idea, a verb you can film. End on the answer, then lead back to the first picture.
**Where viewers leave:** a row of examples (name only one or two, and show them happening to this same thing); words the picture must hit one by one ("red, blue, red, blue"); a line about something standing still.
**The join:** see story.md section 6. If the film loops, write the last and first line together and say them aloud one after the other.
**Hand on:** `story.md` parts 5 and 6, `remember` and `question` in `film.json`.
**Send back to the producer:** a fact you need that has no source.

## Director
**Job:** make the film work with the sound off.
**Read:** references/visuals.md, `story.md`.
**Do:** for each line decide what happens (somebody or something does something), where, how near the camera is and from which side, what the light and colour say, and what the viewer should feel. Go between the outside people know and the inside they do not. Change place, size or angle at every new idea. Pick one colour for the thing that matters and keep it all film long. List every object, person and place needed.
**Show the claim.** When a line says something happens, it happens on screen: a thing that would smash is shown smashing (tagged as the myth if it is one), then the truth is shown with the same staging. Write for each line the verb the builder must use: `fall`, `break`, `flinch`, `move`, `fill`, `run`.
**Show the force and the answer.** A line about air or drag has `airflow` or an `arrow`. A hit on a person gets a whole reaction (`react`: hit, then relief), with the camera near enough to see the thing that hit. A split screen is for a real comparison (myth against truth, one object against another); an action is one full picture, often seen from below looking up, or from above looking down.
**Real sizes.** A small thing stays small: the camera comes close. A tall thing is shown tall: from its foot looking up, or from its top looking down.
**The first picture** shows the whole thing the first line talks about, with its effect already happening. The close-up comes second. A close view must still show what the thing is.
**Hand on:** `story.md` part 7.
**Send back to the writer:** a line nobody can film, or two lines with the same picture.

## Builder
**Job:** make each thing so real that nobody needs a label.
**Read:** references/build-real.md, references/film-file.md, `story.md` part 7.
**Do:** put the places, people and objects into the `cast` of `film.json`. First `film.py list`: is it, or something close to it, there already? For every other object: find photos, build it, run `film.py object <name> <thing>`, look, improve, repeat. A person fits the story: age, clothes, time. A person never seen before: `make_character.py`.
**Hand on:** a `cast` in which every built object has been looked at from all sides.
**Not good enough yet?** The first try never is. Compare, change the largest wrong thing, look again, at least twice. Then go on: a film with one plain object is better than no film. Say in the analysis which one it is.
**Send back to the director:** an object that cannot be recognised at the size asked for.

## Editor
**Job:** put picture, voice, music, effects and silence on the right word.
**Read:** references/film-file.md, references/sound.md, `story.md`.
**Do:** write the beats. The thing happens on the word that names it. Cut for a reason: something new to see, or a blow that must land. Hold when it must sink in. Build up before the biggest moment, then go quiet. Everything the new picture needs at a cut goes in its `set`. Run `film.py check` until it says FILE OK and answer its notes.
**Sound of each moment:** `wind` under a fall, `flutter` when the air catches it, `whistle` on a dive, `crack` or `blast` on the myth's smash, `tink` on a small real hit and `clink` where it comes to rest. One music bed for the film; drop it (`quiet`) before the turn; do not end a warning on a cheerful tune.
**No picture twice:** `film.py look` names shots that show the same view; keep one only when the story means it. Change side, height or distance.
**The effect follows the cause:** light, needle or flow runs only while the thing making it is moving. Watch the frames between two lines.
**Hand on:** a finished `film.json`.
**Send back to the director:** a cut you can give no reason for.

## Analyst
**Job:** find what is broken before anybody watches.
**Read:** references/viewers.md.
**Do:** run `film.py look`, `film.py smooth` and `film.py mute`. Look at every picture of `review/look.jpg` at full size: is the thing whole, clear of the captions, touching what it should, the same as in the last picture? Fix what is broken yourself if it is one field; send the rest to the job that made it.
**Read every `look at:` line** of `look`: floating things and cut words are usually mistakes. **Every frame and the sound:** after a preview, `film.py frames <name>` (one-frame pops, long stills, numbered sheets to read, all of them) and `film.py listen <name>` (loudness, loop join, cues, and what Earshot hears if installed). Numbers cannot say it sounds good: a person listens.
**Hand on:** `review/analysis-<key>.md` (the command prints the key): what you ran and its result, what you fixed, and the three weakest moments with the reason.

## Critic
**Job:** be the stranger. You have not read the plan.
**Read:** only `review/mute.jpg` and, after that, `review/scroll.txt`. Nothing else.
**Do:** first tell the story back from the pictures alone, picture by picture; say what is unclear, what looks fake and what you would call each object. Then read the sheet and do what it asks. Give reasons and the exact moment, never only a mark.
**Hand on:** `review/critic-<key>.md` with the story told back, then the moments that would make you leave, worst first; and `review/scroll-1.json`.
**After you:** the others compare your story with theirs. Where it differs, the picture changes, not you.
