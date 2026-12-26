# Head hit, gel block, arrows, first scene

- A head to hit: `dummy-head` is a clean side-view cross-section (skin, skull, brain, spine), crown at 0.46 m, facing right. Film it from the front (`from` [-30 to 30, 5 to 20]); `break` it for the myth.
- What goes in and what bounces off: `gel-block`, top at 1.0 m. `{"who": "pen", "act": "fall", "onto": "gel", "on": "deep", "drag": 90, "sink": 0.2}` with `{"who": "gel", "act": "fill", "amount": 1, "on": "deep", "over": 0.1}` stabs the pen in and draws the track it cut. Look at `gel.block`, size about 0.6.
- **Arrows have names:** every cast `arrow` needs `"label": "GRAVITY"` or `look` fails. With `stick` it stands flat to the lens and its `at` goes along the picture's right and up, so equal forces are drawn equal.
- **The first scene says where we are:** `"is_establishing": true` on scene 1, in a world or with objects a stranger can name; `look` fails without it.
