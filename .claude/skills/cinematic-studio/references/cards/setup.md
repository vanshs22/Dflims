# Setup, questions, assets

**Setup (once)**
1. `pip install kokoro-onnx faster-whisper soundfile scipy numpy pillow scikit-image`; needs Node 22+, ffmpeg, Chromium.
2. `python SKILL/scripts/setup.py <path to zackd-skill.zip>` (ask the user for the zip if missing).

If `film.py list` shows no people or no sounds: `make_character.py --setup`, `make_character.py --cast`, `fetch_assets.py bones`, `fetch_assets.py sfx`. Otherwise everything is ready.

**Ask once, only what is missing:** topic or script, audience, length (default 35 to 48 s, 95 to 115 words; 26 to 35 s for one mechanism; about 170 words a minute). Given a bare topic, take the defaults and say so.

**Shapes:** `case` something odd happened to one person, `belief` everyone is wrong about it, `what-if` one thing changes, `how-it-works` an everyday thing seen inside, `journey` travel with one small thing, `true-event` a person in danger, `comparison` a number made real.

The starter `film.json` that `film.py new` writes is a finished example of another film: read it for the form, then replace its lines, `sources` (each "who, what: https://...") and pictures.

**No topic is out of reach**: machine, body, history, nature, money, space, an idea. What the ready parts cannot make, write as one three.js file (`custom`, references/build-real.md).

Scripts are in `SKILL/scripts/`. Voice is local Kokoro, so the script never leaves this machine. A paid GPU is only for the last step, after a price and a yes.
