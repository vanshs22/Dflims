# Story

You are writing for a stranger with a thumb on the screen. They stay while they want to know something. That is the whole craft: make them want to know, make them want it more, then give it to them in a way they did not expect.

Cuts and order follow the story, never a timer. Length and the causal chain (below) are targets. Lines marked **[study]** rest on published research (list at the end). Everything else is craft opinion: break it when the story is better for it.

Work through the steps in order and write the answers in the project's `story.md` before you touch `film.json` (`sources` excepted).

## 1. Topic: is it worth a film?
Give 0, 1 or 2 for each. Under 8 of 10, find a better angle first; the same topic often has one.

| Question | 2 points when |
|---|---|
| Strange in one sentence? | a friend would say "wait, what?" |
| True, with a primary source? | a paper, a report, the people who were there |
| Something hidden to show? | nobody can see it with their own eyes |
| A first picture that works without words? | the picture alone stops the thumb |
| Does it touch the viewer? | they have done it, owned it or feared it |

Turn a topic into an angle by asking what is odd about it. "How locks work" is a topic. "Your key does nothing but lift five pins to exactly the right height" is an angle.

The feeling matters. In a study of New York Times articles, stories that stirred people up (awe, anger, worry) were shared more, and sad ones less **[study 1]**. Decide which feeling this film leaves behind.

## 2. One question
Write three lines before any script.
- **Question** the first picture opens: "Why does his neck crackle?"
- **Answer** in one sentence.
- **Landing**: the moment the answer arrives. As late as it can be without feeling like a trick.

A line that neither opens the question, makes it bigger, nor answers it goes out, however interesting it is. Interesting extras make people understand less, not more **[study 2]**.

**Stakes.** A fact is not yet a story. Say who could get hurt or what could be lost, the worst that could happen, and what people argue about. Use what is true. Where the frightening version is a myth, show it as the myth, clearly, and then break it: the viewer stays to see which is right. Never invent a danger, an injury or a person.

## 3. Shape: pick the one that fits, not the one you used last
A channel where every film has the same skeleton looks machine-made. The examples show the shape; check every fact again before you use one.

**Strange case.** Something odd happened to one real person. *Odd effect, back to the ordinary moment before, the mistake, the hidden damage, the first picture again and now it makes sense.*
> When doctors touched this man's neck, it crackled. / He'd been driving when he felt a sneeze coming. / So he pinched his nose and clamped his mouth shut. / But the sneeze still fired...

**Wrong belief.** Everyone "knows" it and it is false. *Show the belief working, break it with one picture, show what really happens, show why we were fooled.*
> This feather is falling slower than this hammer. / Everyone says that's because it's lighter. / So take away the air. / They land together. / The hammer was never faster. The air was just holding the feather up.

**What if.** One thing changes, then follow the consequences. *The change itself first, then nothing happens (tension), then each consequence bigger than the last, then the one nobody thought of.*
> The Sun just vanished. And you have no idea. / For eight minutes, it's still a normal day... / Then the sky switches off.

**How it works.** An everyday thing does something clever. *The thing doing its trick, the problem it has to solve, the wrong key or the failure, the one part that makes it work, the trick again and now you can see inside it.*
> This key doesn't push anything. / Inside the lock, five little pins are blocking the way. / The wrong key lifts them too far... or not far enough.

**Journey.** The camera travels with one small thing. *Start, a door it must pass, a danger, a choice, arrival. Each place looks different from the last.*
> This drop is about to be swallowed. / It has a second to pass the wrong door. / A lid slams over the windpipe...

**True event.** A person, a moment, a decision. *The worst second first, how they got there, what they tried, what saved or ruined them, what it left behind.*
> His spacesuit just lost its air. / He has about fifteen seconds. / Nobody can get to him in time...

**Comparison.** A number too large or small to feel. *Something you know, one step up, one step up, then a step that breaks the pattern.*
> A million seconds ago was last week. / So when was a billion? / Not last year. Not ten years ago. / Almost thirty-two years.

## The chain: five beats, each causing the next
Every shape runs on this. It is what goes in the script.

| Beat | Does | Example |
|---|---|---|
| 1 premise | an "If" or "When" line that names the subject | When you hold in a sneeze, the air has to go somewhere. |
| 2 first step | the first thing that follows | So the pressure jumps inside your throat. |
| 3 "but" turn, at 25 to 35% of the film | breaks what the viewer now expects | But your windpipe has a weak wall. |
| 4 escalation, two or three | each one physical, seen, and worse or bigger than the last | It tears. Air leaks into your neck. |
| 5 payoff | the answer, abruptly, then the film ends | And your skin crackles like bubble wrap. |

No outro, no call to action, no filler reaction ("the neighbour laughed", "crazy, right?"). A line that causes nothing and follows from nothing goes.

**Length.** 35 to 48 s, 95 to 115 words (guidance), at about 170 words a minute. A film about one mechanism: 26 to 35 s (75 to 95 words). `script_lint.py` notes anything outside.

**Beats and views.** A 40 s film has about 13 beats and a new view (another angle or scale) about every 3 s. No composition is held past 4 s (references/visuals.md).

**Pacing by genre**
| Genre | Premise | Where the time goes | Voice |
|---|---|---|---|
| body mechanism | "When you..." on the action | one path through the body, one cutaway per step | quick, small gap before the harm |
| hidden function | the thing doing its trick | the problem, the failure, the one part that solves it | even, slows at the reveal |
| what-if | "If X vanished..." | a beat of nothing, then consequences that grow | calm, slower for awe |
| true event | the worst second | what led there in one line, what they tried | short sentences, tight gaps |
| invention | the problem nobody could solve | fail, fail, the one change, the result | brisk, "so" and "but" |

## 4. Hook: the first two seconds
The odd thing is already happening on frame 1. Open with "If" or "When" on something the viewer can feel in their own body. Three layers, each doing its own job:
- **Picture**: the effect, large, moving. Never someone standing, a title or a greeting.
- **Words**: the odd fact, without its cause. As short as it can be.
- **Sound**: the noise that thing makes, before or with the first word.

Say enough to make the gap clear and too little to close it. Across thousands of tested headlines, making a vague one more specific got more clicks, and making an already specific one still more specific got fewer **[study 3]**.

| Weak | Strong | Why |
|---|---|---|
| Did you know holding a sneeze is dangerous? | When doctors touched this man's neck, it crackled. | The weak one gives the answer and asks for nothing. The strong one is an effect with no cause |
| Today we'll learn how a lock works. | This key doesn't push anything. | A promise of a lesson, against something that sounds wrong |
| Something incredible happened to this astronaut. | His spacesuit just lost its air. | Vague praise, against a thing you can film |
| What would happen if the Sun disappeared? | The Sun just vanished. And you have no idea. | A question about a thing, against being inside it |
| Space is dangerous. In 1966 a NASA test went wrong. | He has about fifteen seconds. | Background first, against the clock already running |

Write five hooks of different kinds: an effect without its cause, something that sounds wrong, a clock or a danger, an argument people have, a number that seems impossible. Then read all five as a stranger with the sound off would, and pick; ask the user if they are there (no helper agent: only the Critic is one). Keep the losers to test after posting.

**Who, where, how high, in one look.** The first shot is one wide or first-person view a stranger can name with the sound off: a hand over a roof railing with the street far below. Close-ups come after it.

Where the story goes inside something, open on the real outside action first: a mouth, a hand, a person doing it.

The first picture is an event, not a portrait: the thing is already falling, breaking or about to hit, and the camera is where that looks biggest.

**Say what is at stake, not a riddle.** "Something is holding this penny back" gives a stranger no reason to care. "People say this penny would punch through your skull" does. Where the story allows, the first picture shows the thing leaving a hand or a roof, so the drop or the danger is seen from its start.

## 5. Sequence: what do they wonder now?
After every line, write what the viewer now wonders. The next line should answer it a little and open something bigger. Where the honest answer is "nothing", the film is over or the line is dead.

| Line | Now they wonder |
|---|---|
| This key doesn't push anything. | Then what does it do? |
| Inside the lock, five little pins are blocking the way. | How does it get past them? |
| The wrong key lifts some too high, and some not enough. | What does the right one do? |
| The right key lifts all five to exactly the same line. | And then? |
| And for one moment, nothing is in the way. | (it turns: the payoff) |

- Join lines with "so", "but" or "until". Where only "and then" fits, something is missing.
- Each step costs more than the last: closer, bigger, worse or stranger.
- Put the turn where the viewer thinks they have understood. "But the sneeze still fired."
- Before the largest moment, take things away: music out, one still picture, a held breath. Then the largest picture and sound together.
- Make the payoff the detail people repeat to a friend, with something to measure it by: a grain of rice.
- Answer the question once, clearly. Then stop.
- **Show the claim.** A line that says "it would punch through your skull" shows a punch (on a melon or a test dummy, tagged as the myth). The truth then repeats the same picture with the real result. The difference is the payoff.
- **A second object is for proving the point, not a detour.** Compare by showing both side by side or one after the other in the same staging, so the viewer sees why they differ. A new object that turns up late, does its own thing and vanishes loses the story.
- **See the invisible.** A line about air, drag, gravity, pressure, heat or current has something on screen that shows it (`airflow`, `arrow`, a spray, glowing wires).
- The last line answers the first picture. A new topic in the last line ("the real danger is something else") feels like a second video unless the first picture comes back with it. A story of harm answers in words and ends in the clinic (6).

One spoken clause, one thing that visibly changes: cut, fill, grow, break, move. A clause that only explains gets a cutaway or a `big` number, never a still picture. Before the reveal word, leave a small silence (`gap` 0.25 to 0.4) and a `riser`.

**What the references do** (four finished shorts, read frame by frame):
- A chain of problem, "so", fix. Each fix shows its result, and the result opens the next problem.
- The picture reaches its action on the word, or up to 0.3 s before it. Something new is to be seen about every second; nothing is ever fully still.
- One thing is built or changed step by step in one world: a new part flies in (`arrive`) and joins the old ones, instead of a new scene for each idea.
- The world is full (streets, fences, people, clutter), so size and motion can be read. State is shown by colour or shape changing on the same object.
- The voice is clear, about 170 words a minute, with a pause of about 0.2 s at each new idea so the picture can be taken in. (This is the owner's choice.)

## 6. Ending
Stop on the payoff: no outro. Pick one.
- **The first picture again**, now that it means something else. The cheapest strong ending there is.
- **The one detail that stays**: the strange, small, true thing.

With either of these, the last picture should run into the first, so the replay feels meant.

**Harm is the exception.** Where someone is hurt, end on the human and clinical stakes (emergency X-ray, surgery), never by returning to the opening picture, and do not loop. This also overrides "the first picture again" in the strange case shape.

**The loop** (the strongest join, when the story allows it): the last line is an open sentence that the first line completes. It must read well both times.
- Last: "So when you flip a switch tonight, ... a spinning magnet is probably why"
- First, heard again: "this lamp is on, and nothing touches its wire."
An open line that a stranger hears as cut off loses more than the loop wins (viewers named it as the reason to leave); if in doubt, finish the sentence. Put `"loop": true` in `film.json`. Give the last scene the same cast as the first. The camera then glides back to the first frame, spinning parts meet their starting angle, and there is no silent tail. `film.py look` writes `review/loop.jpg` (last frame beside first) and warns if they differ. A story that must end on a resting fact should not loop.

## 7. Words
| Weak | Better | Why |
|---|---|---|
| The trachea subsequently sustained a perforation. | And his windpipe ripped open. | One verb you can film |
| The hole was only two millimeters wide, which is smaller than a grain of rice. | The hole was smaller than a grain of rice. | One picture; the number can sit on screen |
| This causes the pressure to increase significantly. | With no way out, the pressure climbs. | Cause and effect without the report voice |
| He was terrified. | (his eyes go to the gauge) | No invented feelings for a real person. Show, or leave it out |
| It is important to note that gravity is also affected. | And gravity goes too. | Cut the throat-clearing |

- One sentence, one picture, one verb: rips, slams, swells, leaks, snaps.
- Mix lengths. A long line, then a short one. Hits harder.
- Say the plain noun again after a new picture ("the hole", not "it").
- Read it aloud. Where you run out of breath, split. About 170 words a minute (just under 3 a second) is lively and clear; slower for awe or fear.
- Say "can climb to" when the source says can. Never invent a time, a motive, a number or a feeling for a real person.
- Say it the way a person talks: "Some of them hit 200 miles an hour", not "One might well hit". A number is said once and shown once: a `big` badge replaces the number in the captions.
- Let the voice act. A rushing line has `"pace": 1.1`, the danger or the relief `"pace": 0.95` with a short `"gap"` (0.2) before it; elsewhere keep pauses tight. Equal pauses all through sound read.

## 8. Read it as someone else
Read only the lines, aloud, as a tired person who does not care. Mark where you would leave. Then `film.py check` (notes) and `film.py scroll` (reasons from fresh readers, references/viewers.md). Fix the line people left on.

## Studies
1. Berger and Milkman, 2012, *What Makes Online Content Viral?*, Journal of Marketing Research. Three months of New York Times articles. Sharing, not watching.
2. Mayer, *Multimedia Learning*, coherence principle: leaving out extra material helped in 23 of 23 tests (2014 handbook). The same work supports saying a thing at the moment it is shown. Learning, not entertainment.
3. Aubin Le Quéré and Matias, *When curiosity gaps backfire*, Scientific Reports. 8,977 headline experiments. Headlines, not videos.
4. Cutting, 2016, Cognitive Research, doi 10.1186/s41235-016-0029-0: in 180 films, the pace of cutting follows the structure of the story.

None of these studied shorts. YouTube reports how many people viewed a short against how many swiped it away, and publishes no target for it. Your own numbers after posting beat everything on this page.
