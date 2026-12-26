# Non-negotiables: truth, checks, delivery

- Before the full render, someone who sees only the muted keyframes says what it is about, where, and what happens step by step. A wrong summary is a hard fail (references/viewers.md).
- Scientific claims are sourced; simplified visuals are not presented as literal.
- Original script, art and sound. Never a channel's name, logo, scripts or footage.
- Say what was not checked. A render that finished is not a good video.
- Text on screen besides captions (`tag`, `big`, `callout`) needs `"required_label": true` on its beat, two per film at most, or `check` fails.
- Only broken things stop the work: a wrong name, a missing file, an empty or covered picture, a picture that flashes, lost words, bad loudness. Everything about story, cuts and pace is a note to think about. **No tool sets the number of shots or how long each lasts; the story does, within the hold limit in references/visuals.md.**
- If the mute test fails, change the picture, not the reader. Fix only the beat that failed, then look again.
- `scripts/flash_check.py <mp4> --cuts 1.6,2.9` finds a shot that opens on the old picture; `preview` runs it for you.

**Deliver:** MP4, `renders/cover.jpg`, title, description with sources and asset credits, "not medical advice" for health topics.
