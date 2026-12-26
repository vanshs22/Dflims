document:
Yes — build the Visually Approved Shot-Template Library and switch to scene-by-scene assembly, starting with the pin tumbler lock's three worst shots as Proof 1, followed by fixing and rebuilding the swallowed-magnets film as Proof 2.

Before writing code, address the **exact root causes** found by auditing the latest 16-frame magnets contact sheet and the actual `cinematic-studio-skill.zip` (`768e790`) codebase:

## Root-Cause Audit (Must Fix Permanently in the Skill)
1. **Context Bloat Exhausts Single-Agent Builders (~50K Tokens of Docs):** `references/` + `template/` total ~200 KB (`references/film-file.md` alone is 42.4 KB), yet `SKILL.md` and `references/crew.md` force one agent to play Roles 1–5 across the entire film. Agents run out of room before fixing visual bugs.
2. **Flat Hollow Cutaways (`overlay/cutaway.js`):** Currently uses a `BackSide` solid-color shortcut instead of a real stencil-buffered solid cross-section with beveled/textured cut faces—causing flat paper-thin cuts on locks and organs.
3. **Broken Swallow Anatomy (`overlay/swallow.js`):** Hand-coded 2D centimeter polygons (`plate()`, `dome()` brain, `box()` vertebrae) stitched to `man_casual.glb` created a grotesque sliced-meat Frame 1 with no visible face, child, hand, or magnets.
4. **Word-to-Frame Hero Dropouts & Locked Cameras:** In the magnets contact sheet, Frames 1, 4, and 5 had ZERO magnets visible while narration explicitly talked about magnets; Frames 6–12 locked onto virtually the same frontal angle for ~14 seconds; Frame 14 had no surgical extraction (just a stray white crescent clipping into the X-ray); Frame 16 slapped a cheap circular sticker onto a stiff adult man standing in a bare gray void (`sunlit_room` lacks real 3D room depth).
5. **Toy/Plastic Look-Dev:** Raw mirror-chrome magnets looked like pinballs; empty voids lacked depth, shadows, and textures; mechanisms lacked child-clear visual storytelling (color-coded parts, visible force/blocking motion, clear blood-flow stoppage).

---

### PHASE 1 — ENGINE LOOK-DEV & GRAPHICS UPGRADE (High-Tech 3D by Default)
Upgrade the core renderer so every shot template automatically inherits cinematic 3D depth, lighting, textures, and shadows without extra per-film effort:

1. **Real Solid Cross-Sections (`overlay/cutaway.js` + `overlay/postfx.js`):**
   - Enable stencil support on the `EffectComposer` render target (`stencilBuffer: true`) and implement true **two-pass stencil-capped cutaways** with textured cross-section cap materials (machined brushed-metal hatching for mechanical topics; 3-layer mucosa/muscle/serosa material for biological topics) + subtle darkened edge bevel shading so cut faces look genuinely solid and 3D—never flat painted backfaces.
2. **Procedural PBR Material Library (`overlay/materials_pbr.js`):**
   - Build fast deterministic offscreen-canvas PBR texture generators (`map`, `normalMap`, `roughnessMap`, `bumpMap` — strictly `THREE.NoColorSpace` on all data maps!) for:
     - `brushed_brass`, `machined_steel`, `knurled_aluminum`, `satin_neodymium` (micro-brushed metallic sheen, replacing harsh pinball mirror chrome), `dark_workbench_wood`, `clinical_tile`, `wet_mucosa_detailed`, `capillary_serosa`.
   - Ensure every mechanical and organic hero prop uses real roughness variation and micro-normal relief so rim lights and speculars read as high-tech 3D.
3. **Cinematic Lighting, Depth & Grounded Environments (`overlay/lighting.js`, `overlay/postfx.js`, `overlay/worlds.js`, `overlay/atmosphere.js`):**
   - Replace `THREE.PCFSoftShadowMap` with `THREE.PCFShadowMap` (`2048x2048`, `shadow.radius = 3`, tight hero-tracking frustum) + calibrated 5:1 Key-to-Rim lighting + custom studio softbox `PMREMGenerator` environment map (soft studio reflection strips on metal/wet surfaces).
   - Keep `N8AOPostPass` (half-res, story-tinted), `DepthOfFieldEffect` (smoothly tracking the hero focal point), `ToneMappingMode.AGX`, subtle volumetric rim haze / light cones (`workshop_lamp`, `clinical_xray_or`, `internal_medical_clean`, `internal_medical_trauma`).
   - **Ban Bare Gray/Beige Voids:** Upgrade `sunlit_room` and `workshop_bench` in `overlay/worlds.js` into real layered 3D environments (softly blurred background room wall, window frame with sunlit volumetric haze, table/floor depth props, realistic contact shadow catcher) so human and tabletop shots look grounded and expensive.
4. **Replace `overlay/swallow.js` With Clean Translucent Body Cutaway:**
   - Retire the grotesque procedural 2D polygon sliced brain/vertebrae head slab.
   - Build a clean, Zack-D-style **3/4 external human silhouette/upper-body → smooth translucent blue/amber glass-skin Fresnel dissolve** (matching the high-craft aesthetic of our Frame 13 X-ray!) showing clean smooth 3D anatomical contours of the mouth, trachea/epiglottis, and esophagus as the glowing highlighted swallowed object visibly enters from the fingers, passes down the throat, and drops into the stomach. Also support age-appropriate character scale/proportions when a script says *"child"* vs. *"adult"*.

---

### PHASE 2 — VISUALLY APPROVED SHOT-TEMPLATE LIBRARY (`overlay/shot_templates/`)
Create a modular library of **8 reusable, pre-framed, pre-lit, high-craft shot templates** (each exposing a clean minimal JSON schema in `film.json`, automatic 3/4 oblique camera motion, DoF focus lock, color-coded visual clarity, and built-in self-proof render script):

1. **`tpl_cutaway_solid` (Real Solid Cutaway with Real Holes/Channels):**
   - For locks, engines, pumps, tubes. Stencil-capped solid housing, real bored cylindrical chambers/holes, color-coded interior parts (e.g., warm brushed brass key pins vs. cool steel driver pins + subtle glowing cyan shear line), 3/4 oblique perspective with gentle camera push/orbit.
2. **`tpl_blocked_attempt` (Visually Unmistakable Jam / Failure):**
   - Shows *why* something fails with sound muted: actor/key applies torque or push → mechanism moves slightly until colliding with the misaligned blocker → visible physical shudder + micro-recoil + subtle pulsing amber/red contact highlight at the exact jam point → springs back.
3. **`tpl_align_and_release` (Child-Clear "Aha!" Mechanism Unlock/Success):**
   - Smoothly lifts/aligns each element onto a clean glowing alignment plane (e.g., key teeth lifting pins sequentially until every pin gap snaps onto the cyan shear line) → glowing line flashes clean green/white → plug rotates smoothly and bolt retracts with crisp mechanical follow-through.
4. **`tpl_translucent_entry` (Clean Outside-to-Inside Ingestion/Entry):**
   - Opens on real external 3/4 action (fingers bringing clearly visible tiny objects to mouth) → smooth translucent Fresnel skin dissolve into clean 3D throat/esophagus path → continuous glide down into the target organ (zero grotesque slabs, zero teleporting).
5. **`tpl_lumen_travel` (Inside-the-Body / Inside-Pipe Journey):**
   - True 3D curved translucent/windowed conduit surrounded by soft out-of-focus background coils/depth haze, peristaltic/flow animation, and **guaranteed visible hero objects** (with subtle contrasting metallic/emissive rim so a 7-year-old spots the object in 0.2 seconds).
6. **`tpl_pinch_starve_rupture` (3-Angle Progressive Internal Damage — Zero Locked Cameras):**
   - Enforces **3 distinct camera setups** across the sequence (never 7 locked frontal shots!):
     - *Angle A (3/4 Oblique):* Two clearly separate curved loops with satin-metallic magnets seated *inside* their lumens; delicate translucent force wisps pull opposing walls inward until they snap together.
     - *Angle B (Tight Macro Along Vessels):* Vivid red pulsing blood vessels visibly **drain pale, stop pulsing, and darken to purple** right at the clamped tissue seam (a child sees "blood stopped" immediately).
     - *Angle C (Pulled-Back 3/4 Cavity Reveal):* Dark necrotic tear opens through the wall and translucent amber-green fluid + fine soft droplets **visibly stream OUT of the bowel into the dark outer abdominal cavity**.
7. **`tpl_clinical_xray` (Proven Real-Bone Radiograph Reveal):**
   - Locks in our high-craft real-bone skeleton X-ray (Frame 13 quality), strictly clean margins (zero stray clipping tools!), subtle scan-line sweep, and crisp tiny white metallic foreign bodies at true anatomical scale.
8. **`tpl_surgical_extract_payoff` (Clear Resolution & Scale Payoff):**
   - Dedicated lit OR scene (volumetric overhead lamp cone): realistic metallic laparoscopic forceps enter at a clear 3/4 angle, open jaws, clamp directly onto the trapped objects inside the adhered site, smoothly pull them free as tissues separate, and drop them onto a brushed steel surgical tray. (Never paste a circular decal onto a standing person's T-shirt!)

---

### PHASE 3 — SLASH CONTEXT BLOAT & SWITCH TO SCENE-BY-SCENE ASSEMBLY
Fix the exact reason fresh AIs ran out of room:
1. **Context Diet (`SKILL.md` + `references/`):**
   - Trim `SKILL.md` to `<4 KB` as a crisp router.
   - Split the 42.4 KB `references/film-file.md` into tiny, on-demand cards (`references/cards/<template_name>.md`, each `<2 KB`) so an agent building Scene 2 only reads the 1.5 KB card for the template it uses—cutting prompt context tax by >75%.
2. **Scene-by-Scene Builder Workflow (`references/crew.md` + `scripts/film.py`):**
   - Replace "one agent builds and fixes the whole 16-beat film at once" with a **modular Scene Loop**:
     - *Planner Agent (compact):* Writes `research.json`, `script.json` (strictly matching character identity—e.g., if script says *"child"*, cast a child or write *"you"* consistently!), and a concise `scene_sheet.json` assigning one approved `shot_template` + `required_visible_heroes[]` to every beat.
     - *Scene-by-Scene Build & Visual Check:* Build and render **1 scene (2–3 beats) at a time** into a mini 3-frame strip (`review/scenes/scene_01.png`), immediately run the **Word-to-Frame Hero Visibility Check** (hard-fail if any `required_visible_hero` has `< 1.5%` projected screen area or is occluded!) + quick blind clarity check ("Can a 7-year-old tell what is happening with sound muted?"), and fix that single scene while context is fresh.
     - *Final Stitch & Full Render:* Only after every individual scene passes visual approval, assemble the full `film.json`, run full audio sync + full contact-sheet check, and render the 1080×1920 MP4.

---

### PHASE 4 — PROVE IT ON TWO REAL BENCHMARKS (STOP & SHOW STILLS AT EACH PROOF)
1. **Proof 1 — Pin Tumbler Lock (Its 3 Worst Shots):**
   - Build and visually verify the 3 core lock shots using `tpl_cutaway_solid`, `tpl_blocked_attempt`, and `tpl_align_and_release`:
     - *Shot A:* Solid stencil-capped cutaway lock cylinder with real drilled pin chambers, brushed brass key pins, steel driver pins, springs, and a crisp cyan shear line on a softly lit workshop bench.
     - *Shot B:* Wrong key inserted → pins stay misaligned across the shear line → plug tries to twist, physically hits the overhanging brass/steel pins, shudders with a subtle red jam highlight, and snaps back.
     - *Shot C:* Right key slides in → every pin lifts smoothly to the exact cyan shear line → line glows clean green → cylinder turns freely and deadbolt slides open.
   - Run blind child-clarity VLM check on the 3-shot contact + triplet strip (must score **>= 8.5/10 craft & 100% blind comprehension** before moving on).
2. **Proof 2 — Swallowed Magnets Full Rebuild (`magnets4.mp4`):**
   - Rebuild the full ~38–42s swallowed-magnets Short using the approved shot templates (`tpl_translucent_entry` → `tpl_lumen_travel` [with BOTH magnets clearly visible!] → `tpl_pinch_starve_rupture` [3 distinct angles, zero locked 7-shot hold!] → `tpl_clinical_xray` [clean margins] → `tpl_surgical_extract_payoff` [real extraction + steel tray, zero T-shirt sticker!]).
   - Verify EVERY beat passes the Word-to-Frame Hero Visibility Check, luma (`0.44–0.52`), near-black (`4%–12%`), loudness (`-14.0 LUFS`), voice pace (`~168 WPM`), and Blind VLM Audit (`>= 8.5/10`, `>= 9/10` blind questions right).
   - Once approved, render `work/watch/magnets4.mp4` (1080×1920, 30 fps) and output the full metrics table + paths to:
     - `review/lock_proof_contact.png` (Proof 1: Lock 3-shot strip + triplets)
     - `review/magnets4_contact_clean.png` & `review/magnets4_contact_labeled.png` (Proof 2)
     - `work/watch/magnets4.mp4`
