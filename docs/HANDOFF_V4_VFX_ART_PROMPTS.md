# IRON REQUIEM: VFX and art upgrade prompts

Short task prompts for implementers. Each one names a skill, then gives a few quoted hard rules: beat timing, the shapes that must stay different, and a budget. Paste the shared header and then one prompt into a fresh session. Every prompt can run on its own. The order below is the suggested order, and any dependency is marked on the prompt.

These prompts sit on top of [HANDOFF_V4_ELEVATE.md](HANDOFF_V4_ELEVATE.md) (family table §4.2, impact grammar §5.4) and [ASSET_REQUESTS_V4.md](ASSET_REQUESTS_V4.md) (asset IDs). When a prompt and the handoff disagree, the prompt wins.

---

## Shared header (paste first, every time)

```
IRON REQUIEM is an original browser tactical mecha RPG with no build step. It uses classic
script globals loaded by js/launch.js. Any new script needs a tag in BOTH index.html and
artifact.html. Skills live in .agents/skills/ and docs/v4-skills/.
Battle stack: SPECTACLE.profile (js/render/spectacle.js) sets the beat timings.
BATTLE_DIRECTOR (js/battle/director.js) sets the camera. SCENE (js/battle/scene.js) plays the
sequence. BATTLE_VFX (js/render/battle-vfx.js) draws three.js meshes over the painted plate
and sprites: an orthographic camera, an opaque depth pre-pass built from sprite-alpha proxies
plus a floor plane, a HalfFloat HDR target, a 2-pass bloom, and a composite with shock, heat,
lens and punch uniforms.
Do not break these, and run them before you report:
  node tests/battle-vfx.cjs
  node tests/attack-identity.cjs
  node tests/camera-comfort.cjs
  node tests/e2e.js http://localhost:8000 <outdir> run desktop high
  node tools/verify.cjs
  python3 tools/build_offline.py   # after any asset change
Keep camera timings: the hold length, travel spans and recovery in spectacle.js and
director.js pass the comfort test. VFX fit inside those beats and must not stretch them.
Keep reduced motion, Fast/Off animation and the low (compact) tier working.
Originality: genre conventions only. No lookalike crests, attack names or logos.
No gameplay markers in art.
Evidence means a motion capture (webm from #battleCanvas, or a frame strip at the beat
markers) with bloom ON and OFF, plus BATTLE_VFX.diagnostics() read at the peak frame.
Headless Chromium uses SwiftShader, so frame times there mean nothing. Report draw calls and
triangles instead.
Report: what you ran, what you saw, budget numbers, and what is still weak.
```

---

## VFX-00 · Master prompt (one implementer does the whole pass)

```
Use threejs-aaa-vfx-builder (all three references, and copy what you need from
assets/vfx-kit/) to upgrade IRON REQUIEM's weapons, specials and impact effects. Give each
family a distinct 3D silhouette, anticipation → impact → aftermath choreography,
depth-softened particles and contact rims, selective HDR bloom, and verification in motion.
Use sakurai (references/effects.md, hitstop) and threejs-gameplay-systems for the feel
coupling.
```
“every attack runs in 5 beats: buildup at the muzzle or fist, a telegraph lane or threat shape, a hold of 90–160 ms (90 standard, 130 rails, 160 specials; spectacle.js owns these numbers), the hit (a 1–3 frame punch plus an optical shockwave), then cooling slag, embers and smoke that outlive the camera cut”

“no two families share a shape. needle tracer, stitched tracer lanes, arcing shell with heat ribbon, flocking missile swarm, braided beam with section rings, trench-scouring capital column, hairline rail and delayed vacuum tube, fractal fork, catenary harpoon chain, crescent with delayed split line, asterisk slash lattice, rocket cone and crater rings, helix bore, furnace sun with tongues, lensing inward spiral, vertical choir pillars, 60° fluid cone, spline drone cage, ground-hugging scan rings, curved surging wall, spore puffs, negative-space ring, cresting fault line”

“damage type sets the palette, never the shape. each family has three values from typePalette (dark rim, mid body, hot core). remove paper-white cores, and use no hue-rotate”

“budget: 45 extra draw calls on desktop and 20 on compact or mobile, read from BATTLE_VFX.diagnostics().calls at the peak frame. bloom threshold ≥ 1.05 with radius .22–.34, so only the hottest cores bloom. no more than 3 transparent full-screen layers. no allocation inside update. seeded and scrubbable”

---

## VFX-01 · Pipeline and budget (do first; the others depend on it)

```
Use threejs-aaa-vfx-builder (references/vfx-architecture.md, vfx-shaders-and-textures.md)
and threejs-debug-profiler. Make the shared pipeline in js/render/battle-vfx.js ready for
authored effects before anyone writes new shapes.
```
“one pooled mesh per emit is the current cost model (POOL 32, COMPACT_POOL 16). move repeated parts (sparks, debris, tracer lanes, embers, glints) to InstancedMesh, one draw call per part type, with matrices allocated at init”

“budget: 45 extra draw calls on desktop and 20 on compact, counted the same way the diagnostics count them. add diagnostics.peakCalls and diagnostics.instances, and add a tests/battle-vfx.cjs assertion that every family's peak layout stays under the limit at power 5200 with big:true”

“depth-softened everything: smoke, domes, beams and shields fade against the sprite proxies and the floor plane, with a luminous contact rim where they touch. uHasDepth = 0 fallback on compact. depth-sampling meshes are never in depthStage”

“selective bloom: threshold ≥ 1.05, so only hot cores and impact edges pass. a test renders each family with bloom off and asserts the silhouette still reads (lit area ≥ 70% of bloom-on)”

“ImpactPostPass beats: shockwave ring, 1–3 frame impact flash, heat haze on plasma and beams, lensing on gravity. each uniform returns to 0 within 400 ms of contact, and a test asserts it”

“NaN-safe: guard every pow and normalize. a test feeds k = 0, .999 and power 0 to every family and requires finite output”

---

## VFX-02 · Ranged families (after VFX-01)

```
Use threejs-aaa-vfx-builder (references/vfx-geometry-and-motion.md) to re-author the ranged
families in BATTLE_VFX.layout: bolt (rifle), repeat (vulcan), shell (cannon), salvo
(missile), beam, lance (megabeam), rail (railgun), fork (lightning) and tether (harpoon).
Muzzle anticipation anchors on the sprite's aim socket (SPECTACLE pose 'aim' or 'chest').
```
“5 beats, ranged: muzzle suction and capacitor glow, then the telegraph lane drawn at 35% opacity along the real trajectory, then the hold with the muzzle at peak and the world dimmed .15, then travel and the hit, then cooling: a smoking barrel and slag or a decal on the target that stays through recovery”

“no two share a shape: bolt is a single needle with a 4-point muzzle star. repeat is 3–5 offset lanes that stitch across the target with brass ejection. shell is a ballistic arc with a heat ribbon and a dust column on landing. salvo is a flocking swarm on curl-noise trails with a rolling blast walk. beam is a braided core with cross-section rings. lance is a fat column that scours a trench in the floor. rail is a hairline, a freeze, then a vacuum tube and a backlit exit spray. fork branches fractally and jumps to the chain target. tether is a catenary chain that goes slack and then snaps taut on reel”

“map verbs need a visible tell in battle: chain arcs off frame toward the spill target, pierce shows the exit spray, splash sends a ring out across the floor, and reel snaps the chain taut. VERBS.of(w) says which verb applies”

“budget per family: ≤ 18 draw calls at peak (salvo ≤ 24 with an instanced swarm). bloom on muzzle and core only, never on trails”

---

## VFX-03 · Melee and contact families (after VFX-01; parallel OK with 02)

```
Use threejs-aaa-vfx-builder and sakurai (hitstop, "shake the victim more than the
attacker") to re-author edge (slash), crosscut (multislash), knuckle (punch), auger (drill),
shield (shieldburst) and crest (wave). Dash families stay at the target after the hit
(director.js), so the aftermath must read with both actors close.
```
“5 beats, melee: the blade or fist charges with inward sparks, then the telegraph is a ghost arc or lunge vector on the floor, then the hold freezes the attacker mid-swing for 90 ms, then the hit is a 2-frame white silhouette on the victim plus the shape, then cooling: the split line, the crater, or the debris settling”

“no two share a shape: edge is a crescent ribbon with a split line that lands 250 ms later. crosscut is an asterisk lattice that stacks light lines and then pops once. knuckle is a rocket exhaust cone with 2–3 crater rings in the floor. auger is a helix spark bore with 5–8 grinding micro-hits, then a burst. shield is a curved barrier wall that surges forward and ripples on contact. crest is a cresting fluid wave along a fault line that cracks the floor”

“no crater or ripple on a family that does not own it. only knuckle and crest touch the floor. the star glint belongs to bolt and edge only”

“budget per family: ≤ 16 draw calls. the hot core stays under 35% of the effect area (tests/attack-identity.cjs coreShare)”

---

## VFX-04 · Exotic families (after VFX-01; parallel OK)

```
Use threejs-aaa-vfx-builder (vfx-shaders-and-textures.md: flowmap advection and erosion
ramps) to re-author plasma, singularity (gravity), chorus (spirit), breath, drone (funnel),
scan (sonar), bloom (spores) and null (nullring).
```
“5 beats, exotic: buildup pulls the environment inward (debris, light or color), the telegraph shows the area the effect will claim, the hold has a stillness dip with the world desaturated, the hit is the payload, and the cooling fits the element: embers for plasma, floating debris falling back for gravity, a fading chord of light for chorus, spores drifting down, and color slowly returning for null”

“no two share a shape: plasma is a furnace sun with licking tongues and a molten floor splash. singularity is an inward spiral with screen lensing and an orbiting debris ring, then an implosion and a delayed pop. chorus is vertical light pillars rising from the floor with ribbons between them. breath is a 60° cone of rolling fluid noise that washes the floor. drone is 4–8 drones on spline paths that close into a crossfire cage. scan is concentric rings hugging the floor that outline the target. bloom is flocking soft puffs that open on contact. null is a ring where light is removed, the only family with a negative core”

“null and singularity must read with bloom off: null is dark on light, singularity is lensing, not glow”

“budget per family: ≤ 20 draw calls (drone ≤ 24). no more than 2 full-screen layers (lens plus heat or wash)”

---

## VFX-05 · Finishers and combos (after 02–04)

```
Use threejs-aaa-vfx-builder, sakurai and the ir-battle-director skill
(docs/v4-skills/) to give each finisher in js/data (anim:'finisher', w.finisher / w.combo)
its own 3–5 s sequence built from parts of the families above, plus one shape it alone owns.
```
“5 beats, stretched: buildup is a cut-in plus a chassis-specific charge (wings, vents, the drill sun), the telegraph is a big arena-scale shape, the hold runs 160 ms in total white or black, the hit is 2–3 escalating contacts ending on one huge one, and cooling holds on a battlefield that has changed: a trench, a frozen field, a crater, a burning skyline”

“each finisher owns one signature shape no other attack uses: a sky-splitting blade, a planet-sized fist silhouette, a ring of 12 rails, a black sun. write the list in docs/v4-skills/ir-battle-director/SKILL.md before you build”

“duration fits camera-comfort's finisher window of 2400–5000 ms, with lead-in segments short (scene.js leadIn)”

“budget: 45 draw calls on desktop and 20 on compact, even at the climax. reuse instanced parts, and do not spawn more pools”

---

## VFX-06 · Map-side VFX (independent of the battle passes)

```
Use threejs-aaa-vfx-builder (budget table, anti-patterns) and threejs-game-ui-designer for
readability. Upgrade effects on the tactical map: js/render/board3d.js (diorama snapshot),
js/render/map-units.js (SD avatars, morph FX) and js/map/tactics.js (verb floaters,
burning tiles).
```
“5 beats at map scale, shorter, each beat ≤ 250 ms: buildup on the attacker avatar, the telegraph shows the affected tiles, a 60 ms hold, the hit on the target tile, then cooling: a tile decal that lasts while the effect lasts”

“no two verbs share a shape on the map: reel and pull draw a chain or a gravity streak with the drag shown along the path. scorch is burning tile edges with ember motes (lasting 2 rounds, as it does now). chain is an arc that jumps to the second avatar. pierce is a line through two tiles. splash is a cross-shaped shock on 4 tiles. mark is a reticle over the avatar. suppress is a pinned chevron under it. silence is a desaturated ring around it”

“form changes keep the M-01 rule: transform is a 620 ms flash and swap, awaken is a 1250 ms pillar and motes. readable at 64 px avatar size, and never hiding the HP bar or tile highlights”

“budget: the map is a snapshot plus a 2D overlay. ≤ 8 extra board draw calls for persistent effects (burning tiles, marks), and transient verb FX go on the 2D overlay. water freezes on slow redraws as it does now. a test asserts that the board's renderer.info stays within the baseline plus 8”

---

## VFX-07 · Verification in motion (run after each VFX pass; can be its own agent)

```
Use threejs-qa-release and threejs-debug-profiler to produce the evidence pack for the VFX
passes. Use tools/vfx-lab.html (scrub, loop, bloom and low-quality toggles) and live
exchanges in the game.
```
“for every family capture a webm from #battleCanvas at 30 fps, plus a 5-frame strip at the beat markers (buildup, telegraph, hold, hit, cooling). capture with bloom on and off, at high and compact, with reduced motion on and off”

“automated: silhouettes differ (attack-identity fingerprint per family at k = .42), bloom-off readability, hot-core share, uniforms back at rest, peak draw calls ≤ 45 or ≤ 20, and no NaN fragment (an all-black HDR frame fails)”

“human check: a side-by-side contact sheet of all 23 families at the hit frame. if any two can be confused at thumbnail size, the pass fails”

“write the results into tests/V4_RESULTS.md, with captures in tests/evidence/vfx/”

---

## Art prompts

The same format, for surfaces outside the VFX meshes. IDs refer to [ASSET_REQUESTS_V4.md](ASSET_REQUESTS_V4.md). Generating art needs a `GEMINI_API_KEY` network secret in the environment. Never put a key in a prompt or a file.

### ART-01 · Art direction reset and battle sprites (K-03, K-04, B-03)

```
Use threejs-aaa-graphics-builder (references/visual-scorecard.md, authoring-recipes.md) and
threejs-image-generator to re-score battle screenshots, then regenerate the weakest unit
sprites in assets/units/ and the cutout part sheets for the hero chassis.
```
“every chassis has one silhouette that reads at 120 px on a 1280×720 plate: Alteon has wings, Kaiser a heavy chest, Sylph fins, the crawler its body. no lookalike crests”

“3-value cel shading (dark rim, mid, hot accent) matched to the chassis' main damage type, so VFX and body agree”

“poses needed per chassis: idle, aim, raise, punch, guard, hit and down, so each SPECTACLE pose has art. Sylph fighter mode needs its own battle sprite (it reuses the robot art today)”

“transparent PNG, consistent light from top left, no baked glow (bloom is the engine's job), no gameplay markers”

### ART-02 · Battle plates as depth layers (B-01, B-02)

```
Use threejs-image-generator and threejs-aaa-graphics-builder to replace the flat battle
backdrops in assets/battle/ with 4-layer depth plates (sky, far, mid, ground) plus
speed-line plates for dash and travel shots.
```
“the ground layer has a clear floor plane at the height of BATTLE_VFX's floor proxy, so contact rims, craters and trenches land on something”

“values stay mid and low. the brightest plate pixel stays below the VFX mid value, so effect cores always win. no white skies”

“4 locations first (Ashfall, city, ice, space), then the rest. speed lines in 3 generic directions plus one per location”

### ART-03 · Map diorama (M-02, M-03, M-04)

```
Use threejs-aaa-graphics-builder (technical-art.md budgets, instancing) and
threejs-image-generator to upgrade js/render/board3d.js terrain materials, prop kits and
ambient effects.
```
“terrain roles read at a glance and in grayscale: road, rough, water, high ground and cover each have their own value and texture, with the grid on top at .22”

“props stay off unit tiles, and tall city blocks never hide an SD avatar (use the camera angle and cutaway)”

“budget: instanced props, ≤ 60 board draw calls in total, and the snapshot redraw stays the only cost per frame”

### ART-04 · SD avatar coverage (M-01)

```
Use threejs-image-generator to give every chassis in MECHS an SD sheet in
assets/map-units/, for every form UNIT_FORMS.avatarKeys() returns. Chassis with no sheet
still draw as the old scaled sprite, and tests/forms.cjs skips them, so list them first.
Follow the M-01 spec: 8-cell 256 px strip plus the JSON metadata.
```
“chibi proportions (head ≈ 40% of height), the same silhouette cue as the battle sprite, and a team-neutral palette (team colour comes from the ring)”

“a form change must be readable from the silhouette alone: robot vs fighter, Alteon vs Alteon Zero”

“after delivery: tests/forms.cjs covers the new chassis automatically. run it, then python3 tools/build_offline.py”

### ART-05 · Cut-ins, portraits and finisher splash (P-01, P-02, S-02)

```
Use threejs-image-generator and threejs-game-ui-designer to produce cut-in busts and
finisher splashes that frame VFX-05's finishers.
```
“the cut-in is a 600 ms beat at buildup. the bust faces the attacker's direction with negative space for the attack name”

“expressions per pilot: neutral, strain, shout and hurt, so SCENE can pick one by HP and will”

“splash art leaves the centre third empty for the finisher's signature shape”
