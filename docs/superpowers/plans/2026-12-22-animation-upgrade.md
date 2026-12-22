# Animation upgrade plan

Source: review of the 17 s black hole render (director, animator, editor and story passes).

## Faults found
Rigid figure on slow sines; one smoothstep everywhere, so motion stops at every cut; holds of 1-2.5 s; stretch symmetric
although the line says feet first; "rip" was a crossfade into sticks; limbs spun backwards on "slow down"; cube flip with
black borders; transparent materials sorted wrongly; motion gate fooled by the moving background.

## Done in this pass
1. `spring`, `noise1`, `rate`, `shake`, camera `curve` (kit.js).
2. `astronaut().act()`: head aim, hands, overlap, fear, breathing, break-up (space.js).
3. Feet-weighted stretch around the body axis; tear line with glowing edge; strands spawn at the tear.
4. `smash` cut; outgoing shot keeps moving in transitions (setup.py `motion_patch`).
5. Black hole shots re-staged: an action per line, keyed to words.
6. `motion_check.py` gate.

## Next, in order of value
1. Sound: impacts, breathing, radio voice for the friend, music that drops out before "rip". Not reviewed by ear yet.
2. Faces and hands: visor reflection that reacts, jointed fingers.
3. Motion blur (average 3 sub-frames; 3x render time).
4. Better models: textured suit, or an imported rigged GLB.
5. Same acting system for the human hero and for objects in other topics.
6. A/B two hooks with real viewers; retention is the only proof of "better".
