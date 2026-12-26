# Camera effects and on-screen text

- A beat may set `"captions": "top"` to move the words away from something low in the picture.
- The `turn` of a whole object or person is one number of degrees. Three numbers are only for the parts of a build.
- Camera effects, on a beat: `"slow": "word"` or {"on", "for", "rate"}: things move in slow motion while the voice carries on. `"split": {"with": "thing", "size", "from", "on", "for", "labels": ["MYTH", "REAL"]}`: the camera's picture on top, the second view below; frame both wide, only the middle half of each shows. `"callout": {"at": "thing.part", "text": "VALVE", "on", "for"}`: a ring and a named line.
- On a scene, `"enter"`: whip, zoomblur (a dive into the next picture), flip, dissolve, smash, or wipe (something dark passes the lens). Most scenes just cut.
- `big`: `size` is the letter height in pixels (default 250). {"text": "20×", "on", "for", "size"} or {"count": [1, 5], "label": "WEEK", "over"}: large yellow text for the one number worth seeing. {"gauge": 20, "text": "up to", "base": "normal sneeze", "on", "over", "for"}: a column that climbs from 1 to 20 times something people know.
