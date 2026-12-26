# Hit, music, tags, sound effects

- `hit`: "word" or {"on", "play"}: the camera jolts and a heavy sound lands. `play` picks the sound, `amount` the shake, `squash` names a thing that gives and springs back. Too many and none feels heavy.
- `music`: {"level": 0.6, "on"} or {"play": "assets/music/x.mp3", "on"}: the score rises, falls or changes with the story.
- `tag`: "BMJ Case Reports, 2023" or {"text", "on", "for"}: a small note at the top.
- `sfx`: [{"play": "pop-small-in", "on": "word"}]. `quiet`: true, or {"on", "for"}: the music drops out before a big moment. `sfx` also takes `gain`, `dur`, `pan` or `from` (a place; the sound comes from there). Layered sounds made by the skill: blast thump rip hiss squash creak crackle riser (a rising swell: end it on the reveal word), and with `dur`: wind (rises then holds: a fall), flutter (a flat thing tumbling), whistle (a dive); short: click (a pin, latch or switch seating), tink, clink, crack (a hit). Which sound for which moment: references/sound.md.
