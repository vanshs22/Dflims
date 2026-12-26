# Person verbs

- `do`: who, act, on.
  - person: pose, face, move, turn, look, colour, clear, open, close, pins, calm, touch, letgo, swell, sneeze, flinch (struck: head ducks, face tightens; `amount`), react (`to` lookup: head and eyes go up to `at`; hit: recoils and a hand goes to the temple; relief: breathes out and looks at `at`). `reveal` (or `"reveal": true` on the cast entry to start with it) is for a calm standing person who feels nothing yet: the skin and clothes over the belly fade smoothly to a see-through window with the lower ribs and loops of gut beneath, two pinched together and softly glowing; `close` shuts it, `amount` 0 to 1 is its size. Use it, never a glow sprite stuck on the shirt. Frame it from the front, `"look": "man.belly"` or `man` in `fit`. `open` with legR, legs, armL, torso, head or bust (head and chest) turns only that part to glass; body turns all of it. `"bones": false` hides the skeleton, brain and head vessels, so one organ is easy to see.
    - `touch`: `to` any place on anyone, `hand` R or L. `"how": "press"` points one finger; without it, finger and thumb pinch. The hand stays there while both move. On the neck, cheek, chest or face without a `how`, the whole hand rests flat. `letgo` ends it.
    - `swell`: `part` any place, `amount` and `size` in metres; amount 0 takes it back. Up to six places at once.
    - `crackle`: air popping under the skin at `part` for as long as `over`.
    - `sneeze`: the whole thing in one line. `on` is the burst, `lead` how long it builds, `then` the face afterwards (`relief`).
    - `open` with `"bones": false` stays without bones when it opens again.
    - To dress someone in a suit: `colour` with `part` armL, armR, legL, legR.
