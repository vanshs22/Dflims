# Sound

Many people judge a film by its sound before they notice they are doing it. Four things share the space, in this order: **voice, silence, effects, music.** If a word is hard to hear, something else is too loud.

This page is craft opinion. You cannot hear the result; `film.py watch` gives numbers, and the user's ears decide.

## Voice
- The voice is Kokoro, run locally (`scripts/narrate.py`). Scripts never leave this machine: no cloud voice.
- Default `"voice": {"name": "blend"}`: 0.55 am_michael, 0.30 am_fenrir, 0.15 af_heart. One Kokoro name also works.
- Spoken in takes of about 30 words (hook 1.08, setup 1.04, impact 0.96, payoff 0.95, times `speed`; 0.82 gives about 170 words a minute). A line with its own `pace` is its own take.
- 0.2 s pause between takes and before a line starting But/Then/Now/Until/Suddenly/Instead/Except. A line's `gap` sets its own pause; `voice.gap` is not used.
- esophagus, peristalsis, ischemia, necrosis, peritonitis, laparoscopic have fixed pronunciations (`narrate.py --check-words`).
- Short words before the big one, so it lands clean. A `gap` after a line lets a picture speak.
- The first word starts almost at once (`lead` about 0.06), with the hook's sound under or just before it.

## Music follows the story
The bed is plucked, 100 to 110 BPM, about 19 dB under the voice (`fetch_assets.py tracks "" 100-110`). Foley sits on contacts: a hit, grab, step or snap sounds on the frame it touches.

`"music": "mallet"` is a built-in 105 BPM mallet bed, nothing to fetch.

Do not let one tune run through from start to end. Decide where it changes:

| Moment | Music |
|---|---|
| hook | already going, curious, low |
| things get worse | `"music": {"level": 1.3, "on": "word"}`: it grows with the pressure |
| just before the biggest moment | gone (`quiet`) |
| after it | low (`level` 0.5) or another tune (`play`): the world has changed |
| the answer and the ending | back, warmer |

In `assets/music`: `sneaky-adventure` (curious, sly), `onion-capers` (playful), `envision` (wide, hopeful). More: `fetch_assets.py music`.

## Silence is the strongest effect
`"quiet": {"on": "word", "for": 0.6}` takes the music out. Use it once, before the moment the film is about. Twice makes both weaker.

## Build a sound from layers
One file rarely sounds real. A big moment has a body, a detail and a tail, and often a warning before it.

| Moment | Before | On the word | After |
|---|---|---|---|
| something tears or breaks | `creak`, `riser-2s-strong`, then `quiet` | `blast` or `cinematic-slam-big` with `rip` | `hiss` |
| something heavy lands | `faller-1s-soft` | `thump`, `impact-heavy-firm` | `bass-rumble-short` |
| tension, waiting | `heartbeat`, `time-clock` | | cut it dead |
| discovery, "that's why" | `reverse-whoosh-short` | `shimmer-medium-soft` or `sting-airy-short` | leave room |
| something wrong or refused | | `mechanical-latch-heavy`, `notification-error-soft`, low | |
| it fits, it opens | `mechanical-ratchet-light` | `mechanical-lock-heavy` | `sting-warm-short` |
| comedy | a beat of nothing | `pop-small-in`, `squash`, `transform-stretch` | |
| disgust, wet things | | `squash`, `gulp`, `crackle` | `bubbles` |
| calm, healing | | `shimmer-medium-soft` | music up |
| very large, space | `bass-sub-drop-medium` | `cinematic-drum-big` | nothing at all: space is silent |
| a number climbing | | `data-countup-medium`, or the tick of `big` | `data-number-land` |

`ls assets/sfx` in the project lists every file; `film.py check` refuses a name that does not exist. Layered sounds made here: blast thump rip hiss squash creak crackle inhale bubbles gulp sizzle thud rumble heartbeat.

## Procedural foley (`foley_synth.py`)
Cue names, e.g. `"sfx": [{"play": "clack", "on": "snap"}]`: `gulp` (8 kHz dives to 600 Hz), `squelch` (peristalsis), `pulse` (65 BPM vessel), `flatline` (the same, stops), `clack` (magnet snap and wet thump; the music dips 150 ms), `tear` (wet fibres, hiss), `xray` (shutter), `ecg` (72 BPM ping), `tray` (steel tink). `dur` sets the length of the beds.

## Rules of thumb
- Sound comes from things in the picture. A cut makes no sound of its own.
- The noise and the picture hit on the same frame. `on` a word does that for both.
- Give it a place with `"from": "man.neckfront"`.
- Quiet things stay quiet. If all sounds are big, none is.
- Leave a small gap in the effects under important words.
- Two `hit`s in a film are plenty; the second should be smaller or stranger.

## What the mixer does for you
Voice: high-pass 80 Hz, +1.5 dB at 220 Hz, +2.5 dB at 3.2 kHz, de-esser, 3:1 compression. Music: only 300-4000 Hz ducks under the voice. Master: limiter, then two-pass linear loudnorm (-14 LUFS, TP -1.5).
The voice drops 2 dB in a line that ends in a silence and rises 1.5 dB where a heavy sound lands. Music sits about 19 dB under the voice while it plays (the gate takes 18 to 21 LU). Loudness is set to -14 LUFS with true peak at -1.5 dB or lower.
`film.py preview` prints the loudness range. A film with talking from start to end reaches 2 to 4. For more, the story needs more silence: `gap` after a line, `quiet` before the turn, a moment with no words at all. Never turn the voice down for it; clear words win.
