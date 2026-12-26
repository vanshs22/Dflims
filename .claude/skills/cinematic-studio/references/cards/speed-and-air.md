# Chase camera, airflow, numbers

- `"chase": true` on a camera: it stays exactly on a fast thing, and the world rushes past. Size about 10 times the thing (a penny: 0.2 to 0.5), seen from the side of the tower (`from` [80, 25]).
- **Air made visible:** `{"is": "airflow", "size": 0.075, "stick": "penny"}` in the cast: thin lines rush up and part round the thing. They follow its real speed: nothing under 1 m/s, so air never hangs on a thing that lies still. Size about 3 to 4 times the thing. Put it in every shot whose line is about air or drag; `show`/`hide` it to make it appear on the word.
- **A falling shot that looks like falling:** `"chase": true` on the camera (or `look` at the falling thing): speed lines and a buffeting camera come by themselves, and the tower's sills, boxes and ledges rush past. A thing that only `move`s a few centimetres hovers, and `look` fails it.
- **A number beside its thing:** `"big": {"text": "25 mph", "on": "twenty", "at": "penny"}` is a small badge with a line to the penny; the captions then leave the number out.
