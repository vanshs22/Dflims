# Upgrade Status (2026-12-26)

Applied on branch `claude/practical-mendel-muh6n3` from handoff plan.

## Done this pass
- Applied only part of `wip-look-bench.patch` (`lighting.js`, `postfx.js`): PCFShadowMap and a tighter shadow frustum. **Not applied:** the workshop bench (`lands.js`) and the softbox hookup (`atmosphere.js`), so `softbox` is built but never used. No render has been viewed.
- Upgraded `overlay/cutaway.js`: MeshStandardMaterial caps (roughness/metalness) so cut faces read as solid 3D instead of flat paper. Full stencil two-pass still pending engine support.
- Updated `SKILL.md` with upgrade notes and enforced scene-by-scene + template priority.
- Marked `overlay/swallow.js` as temporary; clean GLB + glass-skin Fresnel path is the next anatomy upgrade.
- LOOKS already includes brushed_brass, machined_steel, satin_neodymium, cut_hatch — good base for high-tech materials.

## Still required (from original plan)
1. Render and blind-score the three lock templates (`tpl_cutaway_solid`, `tpl_blocked_attempt`, `tpl_align_and_release`) after lighting changes. Target ≥8.5 craft / 100% comprehension.
2. Finish remaining 5 templates with hero-visibility gates and 3 distinct cameras on damage sequences.
3. Replace swallow with GLB person + translucent entry.
4. Rebuild magnets4 from approved templates; produce full metrics and `work/watch/magnets4.mp4`.
5. True stencil-buffered solid cutaways once EffectComposer has stencilBuffer.
6. Optional procedural PBR canvas maps for even richer metals/wood/mucosa.

## How to continue
1. `git fetch && git checkout claude/practical-mendel-muh6n3`
2. Build engine from private `zackd-skill.zip` via `python .claude/skills/cinematic-studio/scripts/setup.py <zip>`
3. Run `film.py scene` on lock proof shots, generate contact sheets, run fresh VLM audit.
4. Iterate until Proof 1 passes, then proceed to Proof 2.

Self-tests on changed files should still pass; full visual scoring requires the private engine + Chromium render.
