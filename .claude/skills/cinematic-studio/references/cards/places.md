# Night, water, skyscraper, real sizes, arrive

- Night outdoors: `{"is": "place", "color": "#2C466E"}` with no `sky` is a plain dusk sky; keep `light` near 1. Below 0.6 people turn black.
- Floating and sinking: use the `water` tank, seen from the side, so what goes under stays visible. `water` is a tank; put a floating object's `at` height at the water surface and check `look.jpg`. The ready `ship` sits at its waterline.
- `skyscraper` world: a street with a real tower beside it. Its wall is the plane x = -2.5 with windows and floor ledges; `tall` (200 m) is the roof. A man stands at [0, 0]. Whole tower: `look` [-2, 40, 0], `size` 120, `from` [55, 3]. Over the edge: something at [-2.2, 201, 0] seen `from` [90, 60]. Cars and lamps give the scale.
- Ready things at their real size: `penny` (19 mm), `melon` (30 cm), `dummy-head` (a head cut in half), `gel-block` (testing gel on a bench). Never `grow` a small thing; bring the camera close.
- `arrive` (a thing with `"hidden": true`): flies in from `from` (metres away, `[x, y, z]`) and is seated at its `at` on the word; `over` is the flight time.
