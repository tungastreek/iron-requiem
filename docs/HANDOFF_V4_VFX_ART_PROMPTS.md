# IRON REQUIEM: VFX and art upgrade prompts

Short task prompts for implementers, covering battle VFX, map events, art, audio and 3D. Each one names a skill, then gives a few quoted hard rules: beat timing, the shapes that must stay different, and a budget. Paste the shared header and then one prompt into a fresh session. Every prompt can run on its own. The order below is the suggested order, and any dependency is marked on the prompt.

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

## Map event effects and sound (MAP-01 to MAP-04)

On the tactical map today, every destruction plays the same `boom` with the same "DESTROYED" floater (`unitDown` in `js/map/tactics.js`). Every one of the 15 spirit commands plays the same `spirit` sound, and machine-class passives fire with no cue at all. Each prompt below covers the effect and the sound together, because they share beat markers. They are independent of the battle passes. Run MAP-01 first, because it sets up the shared map effect layer.

Rules shared by all four map prompts (paste with the prompt):

```
Map effects live in a new js/render/map-fx.js (MAP_FX), drawn as a 2D overlay above the
board snapshot. Only persistent effects (burning tiles, marks, auras) may touch board3d.js.
Map sound goes through SFX (js/render/audio.js) as named cues. Generated files go into
assets/audio/sfx/map/ and are listed in the audio manifest.
Every event uses the 5 beats at map scale: buildup, telegraph, a 60–90 ms hold, hit,
cooling. Each SFX cue is keyed to a beat, not to a setTimeout guess.
Each event takes 1.2 s at most, bosses 2.5 s at most. Input is blocked only until the hit
beat, and cooling plays under the next action. Fast mode doubles the speed. Reduced motion
removes shake, flash and screen tint but keeps the shape and the sound.
Budget: ≤ 8 extra board draw calls for persistent effects, ≤ 40 overlay sprites at once,
≤ 4 map SFX voices at once, battle and music ducked under a map stinger.
Readability: effects never cover the HP bar, the selection ring, move or threat overlays,
or the next unit's tile once the hit beat ends (ir-map-kit rule 5).
Tests: a node test drives each event through MAP._qa hooks and asserts a cue and an effect
fire with distinct ids. Evidence: a webm of #mapCanvas for each event.
```

### MAP-01 · Destruction: every body type dies differently

```
Use threejs-aaa-vfx-builder (topology diversity, 5 beats, budget), threejs-audio-generator
(SFX defaults, beat-aligned cues), sakurai (references/effects.md) and ir-map-kit to replace
the single boom in unitDown with a death that tells you what died. Key it on the unit's
armor (MECHS[mech].armor): HEAVY, LIGHT, COAT, BIO, VOID, HULL. Bosses get a bespoke
version, and player units eject instead of dying.
```
“5 beats for a kill: buildup with internal glow seams or a tissue swell, a telegraph shake on the victim only, a 60–90 ms hold at white or black, the hit (the death shape), then cooling with a decal and wreck that stays for one phase”

“no two body types share a death: HEAVY (super robots, siege frames) collapses slowly, with glowing seams, two secondary blasts, a tall smoke column and armour plates that bounce. LIGHT (real robots) dies fast: a limb spins off, one sharp fireball, a scatter of sparks. COAT flashes off its lacquer in a prismatic shard spray. BIO (Ourobor monsters) never explodes: the tissue ruptures, amber ichor and spores burst out, and the body sags into a dissolving husk. VOID (Vael) implodes: light is pulled in, the pearl lattice shatters into motes that rise, and the colours invert once. HULL (capital ships) has explosions walking along the hull until it breaks in two and sinks off the board”

“sound matches the body: HEAVY is a metal groan, a deep boom, then debris clatter. LIGHT is a crack, a whoomph, then a tick of falling parts. COAT is a glassy crackle and a shatter. BIO is a wet shriek, a rupture, then a hiss. VOID is a reverse swell, a glass chime, then 300 ms of silence. HULL is a klaxon, rolling explosions, then a long groan”

“the last ember takes the attacker's damage-type colour, so a plasma kill and a blade kill end differently. a player unit ejects: an escape-pod flare in its machine-class colour (CLASSES), a retreat chime, and the 'retreats for repairs' toast. a vital pilot's loss plays a held, muted version before the lose screen”

“bosses: a 2.5 s sequence with a board shake, a held beat, two false-stop blasts, then the final one. the boss's name sticker breaks apart. write each boss's variant in docs/v4-skills/ir-battle-director/SKILL.md”

“budget: ≤ 18 overlay sprites per death and ≤ 1 board draw call for the wreck decal. a death that happens with animations Off still plays in full on the map”

### MAP-02 · Spirit commands: 15 shapes, 15 sounds

```
Use threejs-aaa-vfx-builder, threejs-audio-generator and threejs-game-ui-designer to give
every spirit command in SPIRITS (js/data/types.js) its own cast effect and stinger on the
map. Casts happen in js/map/tactics.js (the SFX.play('spirit') calls, including multi-cast
and command orders).
```
“5 beats for a cast: buildup with the pilot's portrait chip sliding in and a glyph forming at the caster, the telegraph showing the target or radius, a 60 ms hold, the hit (the spirit's shape lands), then cooling as the status ring that stays under the avatar while the buff lasts”

“no two spirits share a shape: Focus is an aperture iris closing on the pilot. Strike is one locked crosshair line pointing at the facing. Alert splits the avatar into 3 ghost offsets. Valor is a blade crown rising above the head. Iron Wall is hex plates snapping shut into a shell. Guts is a heartbeat ring with welding sparks sealing cracks. Zeal is a double chevron surge, and the acted greyscale lifts off the avatar. Ardor is a column of rising embers. Accel is floor streaks and a thruster kick. Mend is a repair arc from caster to target carrying nano-motes. Rally is a banner ring spreading out and pinging each ally. Fortune is a spiral of coin glints. Insight is a data ribbon orbiting the head. Resolve fuses the Focus, Strike and Valor sigils into one. Cleanse is a water-wash ring that sweeps the status icons off”

“the stinger family matches the intent: offense spirits (Focus, Strike, Valor, Resolve) are a rising metallic lock-on. defense (Alert, Iron Wall) is a hard clamp. recovery (Guts, Mend, Cleanse) is a warm swell. tempo (Zeal, Accel, Ardor, Rally) is a percussive surge. economy (Fortune, Insight) is a bright chime. each stinger lasts 0.4–0.9 s and stays distinct inside its family. an optional pilot bark (A-04) follows the hit beat”

“multi-cast plays the shapes in sequence, 280 ms apart (it does now), sharing one portrait chip. Resonant class casts add a violet discount shimmer to the chip”

“budget: ≤ 24 overlay sprites per cast. a persistent status ring costs 1 board draw call for all of them together (instanced)”

### MAP-03 · Machine-class signatures

```
Use threejs-aaa-vfx-builder, threejs-audio-generator and ir-map-kit to give each of the 11
machine classes in js/data/classes.js a visible, audible tell when its passive fires on the
map. The class colour is already in CLASSES. Use it as the class's accent everywhere.
```
“every passive gets a small 5-beat tell (≤ 600 ms) that never blocks input. the class motif is a 2–4 note sound in a shared key, so players learn the class by ear”

“no two classes share a tell: Aurora's core fills as a cyan ring around the avatar and shatters outward when it pierces a barrier. Titan shows a forward stride wave and a Will ember as it advances. Interceptor traces its reposition as a vector after firing. Duelist flashes a parry glint on the sure counter. Artillery deploys anchor feet and a brace dust ring when stationary. Sniper draws its overwatch cone, and a scope glint snaps a shot when an enemy crosses. Bulwark shows a soft dome edge over the adjacent allies it protects, not over itself. Engineer drops a service drone and wrench sparks for repair or resupply. Resonant adds the violet discount shimmer (MAP-02). Command shows a 3-tile aura and an order banner. Starborn pulses a regen halo on friendly phases and a gravity streak when it pulls”

“tells also show on hover: the dormant state is shown quietly (a dim cone, a dim dome), so players can plan around it”

“budget: a dormant tell costs ≤ 1 board draw call per class in play (instanced). a firing tell uses ≤ 10 overlay sprites”

### MAP-04 · Board, phase and story events

```
Use threejs-aaa-vfx-builder, threejs-audio-generator, threejs-game-ui-designer and
ir-story-voice to cover every other map event: the phase banner, reinforcements (ev.add,
ev.join, ev.ally, ev.defect, ev.retreat), boss entrances, level up, secret found, objective
complete or failed, guard interceptions, counters, misses, statuses applied and expiring,
terrain hazards (hive flesh damage, Vael lattice SP), map exchanges with animations Off or
Fast, victory and defeat.
```
“reinforcements arrive differently by faction: Concord by dropship shadow and drop pod, Free States on a burning ground skid, Ourobor by burrowing up through the tile, Vael by a pearl fold opening in the air. Halcyon allies arrive on a teal and gold launch streak. each has its own arrival sound and a 1-turn telegraph tile when the script allows it”

“no event borrows another's shape: level up is a rising chevron column with the pilot chip. secret found is a map-paper unfold. objective complete is a gold stamp, and failed is a red tear. guard is a shield snap between the two units. counter is a return arrow. a miss is a sidestep blur, and an evade is a dodge chime. a status applied is the status icon dropping in, and one expiring is the icon dissolving. hive flesh pulses green under the unit it hurts. Vael lattice sends rising violet motes to whoever stands on it”

“phase changes have a sound identity: player phase is a rising brass hit, enemy phase a low drum and alarm, ally phase a teal chime. each is under 1.2 s and ducks the music”

“an exchange with animations Off plays on the map: a muzzle flash or swing on the attacker, a projectile or dash along the line, the damage-type hit shape on the target, the damage floater, then a counter if there is one. it uses the battle cues for that family, shortened to ≤ 900 ms in total”

“victory and defeat are full-board events: a sweep of light with the last kill frozen for victory, and desaturation with the HUD dimming for defeat. each pairs with the A-01 victory and defeat stingers”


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

“the map events from MAP-01 to MAP-04 get the same treatment: a webm of #mapCanvas for each event, with sound recorded from the page's audio output, so the cue can be checked against its beat”

“write the results into tests/V4_RESULTS.md, with captures in tests/evidence/vfx/”

---

## Art prompts

The same format, for surfaces outside the VFX meshes. IDs refer to [ASSET_REQUESTS_V4.md](ASSET_REQUESTS_V4.md). Generating art needs a `GEMINI_API_KEY` network secret in the environment. Never put a key in a prompt or a file.

### ART-01 · Art direction reset and every battle sprite (K-03, K-04, B-03)

```
Use threejs-aaa-graphics-builder (references/visual-scorecard.md, authoring-recipes.md),
threejs-image-generator and ir-art-bible to re-score battle screenshots, then bring all 46
sprites in assets/units/ to one standard: heroes, allies, Concord, Free States, Ourobor
monsters, Vael, the faction lineup sheets and the capital ships. Make the cutout part sheets
for the hero chassis. Do the weakest sprites first, ranked by the scorecard.
```
“every chassis has one silhouette that reads at 96 px (ir-art-bible rule 5). keep the identity details from rule 6: Alteon's falcon wings and visor band, Sylph's fins, the crawler's articulated body, Kaiser's furnace grille. monsters read as living tissue, Vael as pearl lattice, ships as hulls. faction colours follow ir-art-bible rule 3”

“run node tools/art-lint.cjs on every changed sprite”

“3-value cel shading (dark rim, mid, hot accent) matched to the chassis' main damage type, so VFX and body agree”

“poses needed per chassis: idle, aim, raise, punch, guard, hit and down, so each SPECTACLE pose has art. Sylph fighter mode needs its own battle sprite (it reuses the robot art today)”

“transparent PNG, consistent light from top left, no baked glow (bloom is the engine's job), no gameplay markers”

### ART-02 · Battle plates as depth layers (B-01, B-02)

```
Use threejs-image-generator, threejs-aaa-graphics-builder and ir-art-bible (rule 4, climate
light) to replace the flat battle backdrops in assets/battle/ with 4-layer depth plates (sky, far, mid, ground) plus
speed-line plates for dash and travel shots.
```
“the ground layer has a clear floor plane at the height of BATTLE_VFX's floor proxy, so contact rims, craters and trenches land on something”

“values stay mid and low. the brightest plate pixel stays below the VFX mid value, so effect cores always win. no white skies”

“4 locations first (Ashfall, city, ice, space), then all 14 in assets/battle/. speed lines in 3 generic directions plus one per location”

### ART-03 · Map diorama (M-02, M-03, M-04)

```
Use threejs-aaa-graphics-builder (technical-art.md budgets, instancing),
threejs-image-generator and ir-map-kit (rules 4–6) to upgrade js/render/board3d.js terrain materials, prop kits and
ambient effects.
```
“terrain roles read at a glance and in grayscale: road, rough, water, high ground and cover each have their own value and texture, with the grid on top at .22”

“props stay off unit tiles, and tall city blocks never hide an SD avatar (use the camera angle and cutaway)”

“budget: instanced props, ≤ 60 board draw calls in total, and the snapshot redraw stays the only cost per frame”

“tests/map-readability.cjs passes, and the tile textures in assets/tiles/ match the new materials”

### ART-04 · SD avatar coverage (M-01)

```
Use threejs-image-generator and ir-map-kit (rules 1–3) to give every chassis in MECHS an SD sheet in
assets/map-units/, for every form UNIT_FORMS.avatarKeys() returns. Chassis with no sheet
still draw as the old scaled sprite, and tests/forms.cjs skips them, so list them first.
Follow the M-01 spec: 8-cell 256 px strip plus the JSON metadata.
```
“chibi proportions (head ≈ 40% of height), a 3 px dark outline at 256 px, distinct as a solid silhouette at 48 px, the same silhouette cue as the battle sprite, and a team-neutral palette (team colour comes from the ring). 2×2 bosses use 512 px cells”

“a form change must be readable from the silhouette alone: robot vs fighter, Alteon vs Alteon Zero”

“after delivery: tests/forms.cjs covers the new chassis automatically. run it, then python3 tools/build_offline.py”

### ART-05 · Cut-ins, portraits and finisher splash (P-01, P-02, S-02)

```
Use threejs-image-generator, threejs-game-ui-designer, ir-art-bible and ir-story-voice
(for who each character is) to produce portrait expression sheets for all pilots and
villains in assets/portraits/, cut-in busts, and finisher splashes that frame VFX-05's
finishers.
```
“the cut-in is a 600 ms beat at buildup. the bust faces the attacker's direction with negative space for the attack name”

“expressions per pilot: neutral, strain, shout and hurt, so SCENE can pick one by HP and will”

“splash art leaves the centre third empty for the finisher's signature shape”

### ART-06 · Title key art and logotype (K-01, K-02)

```
Use threejs-image-generator, ir-art-bible and threejs-game-ui-designer to produce the title
key art (plus 2 alternate crops), the logotype and the mark for assets/key/. They replace
assets/field/title.png on the title screen.
```
“key art: Alteon and the Halcyon against a painted sky, with the rival's silhouette in the background. readable as a 320 px store thumbnail. negative space for the logo, upper or left third”

“logotype: IRON REQUIEM in a custom-feeling display cut, not a stock font. it must work in one colour, at 24 px high, and over the key art. the mark is a single glyph that works as a favicon and a save icon”

“no text in the key art bitmap. the logo is a separate transparent PNG plus an SVG”

### ART-07 · Story event pictures and scene backgrounds (S-01, assets/backgrounds/)

```
Use threejs-image-generator, ir-art-bible (rule 4, climate light) and ir-story-voice to
paint the event pictures for the reveals and set pieces in the V4 story (HANDOFF §7), and
to bring all 16 scene backgrounds in assets/backgrounds/ up to the same painted standard.
assets/events/ has 9 pictures today. Keep, redo or retire each one against the new story.
```
“each event picture shows one reveal, with a clear focal character and a clear emotion. no text or UI in the bitmap. 16:9, safe for a dialogue box in the bottom 28%”

“the backgrounds are where the story's scenes happen (bridge, hangar, lab, city, colony and so on). light continues into the portraits standing in front of them. the bottom third stays quiet behind the dialogue box”

“make a story-beat → picture table in docs/narrative/ so nothing is drawn without a scene that uses it”

### ART-08 · Interface: fonts, Command Deck kit, bridge hub, icons (U-01 to U-03, assets/icons/)

```
Use threejs-game-ui-designer, threejs-image-generator and ir-art-bible ("field print" for
the briefing, dossier and archive) to vendor the two OFL fonts and build the Command Deck UI
kit, the bridge hub scene with its 5 overlays, and new icon sheets for skills, parts and
capstones (the 3 sheets in assets/icons/ today), plus icons for the 15 spirits, the 9 map
verbs and the statuses.
```
“icons read at 24 px on dark and light panels, one silhouette per meaning, and the colour comes from data (damage type, class, status), not from the bitmap”

“the UI kit uses 9-slice panels, the same corner language as the logo mark, and no baked text”

“contrast ≥ 4.5:1 for all text. the bridge hub keeps every hotspot reachable by keyboard”

### ART-09 · Painted effect elements (B-04)

```
Use threejs-image-generator to paint only the effect elements the procedural atlas can't
make well: the slash crescent (3 widths), the impact star (4-point and 8-point), debris
chunks (metal, bio, crystal) and the shockwave ring with a chromatic edge. Make them after
VFX-01, and only when a VFX pass asks for one.
```
“white on transparent, so the engine tints them. ≤ 384 px each, packed into one atlas so the total stays within the 4 shared VFX textures”

### ART-10 · Legacy art audit (assets/field/, manifests)

```
Use ir-art-bible and threejs-aaa-graphics-builder (visual-scorecard.md) to audit the older
art still in use: the 22 images in assets/field/ (chassis art, portraits, title, maps), the
_v4 duplicates in assets/units/, assets/battle/ and assets/events/, and assets/offline/.
```
“for each file decide one of keep, replace (name the prompt that replaces it) or retire. write the table into assets/README.md”

“anything retired is removed from assets/manifest.json and assets/art-metadata.js, and nothing still references it (grep the js/ folder). rebuild with python3 tools/build_offline.py”

### G3D-01 · 3D hero-mech experiment (G-01, A/B only)

```
Use threejs-3d-generator (with threejs-image-generator for the concept and image-to-3D
input), threejs-aaa-graphics-builder (technical-art.md) and ir-art-bible to build GLB
versions of 3 hero chassis and A/B them against the cutout rig from ART-01 in the battle
scene. This is an experiment, not a commitment. It needs a TRIPO_API_KEY network secret.
```
“the GLB must render cel-shaded to match the painted plates (toon ramp plus an outline pass), and its silhouette at 96 px must match the sprite's”

“budget: ≤ 15k triangles per mech, 1 material, one 1024 px texture. it renders into the same depth pre-pass as the sprite proxies, so VFX contact rims still work”

“deliverable: a side-by-side webm of the same exchange with the sprite and with the GLB, plus a scorecard. the lead picks one”

---

## Audio prompts (AUD-01 to AUD-04)

IDs refer to A-01 to A-04 in [ASSET_REQUESTS_V4.md](ASSET_REQUESTS_V4.md). Today's sound is a synthesised bank in `js/render/audio.js` (SFX) plus the PCM combat bank built by `tools/build_combat_audio.py`, with 2 music files. Generation needs an `ELEVENLABS_API_KEY` network secret. Never put a key in a prompt or a file.

### AUD-01 · Battle sound per attack family (A-02)

```
Use threejs-audio-generator (references/audio-workflows.md) with the threejs-aaa-vfx-builder
beat markers to give every attack family in SPECTACLE its own sound, keyed to the 5 beats.
Pair it with VFX-02 to VFX-05.
```
“each family has up to 4 cues: buildup (charge whine, a blade being drawn), release (muzzle or swing), impact, and tail. cues fire on the beat markers from SPECTACLE.profile, never on fixed timers”

“no two families share a release or an impact. tails may be shared within a damage type (a KIN metal clatter, a PLAS sizzle, a BEAM ozone hiss)”

“the hold is the quiet beat: duck everything about 6 dB for its 90–160 ms, then the impact lands at full level. finishers get a bespoke stem”

“budget: ≤ 8 battle voices at once. the combat bank stays under its current size × 3, and the offline build still works”

### AUD-02 · UI and map system sounds (A-02)

```
Use threejs-audio-generator and threejs-game-ui-designer to replace the synthesised UI
sounds (select, confirm, cancel, text, step) and give footsteps per terrain and per body
type: heavy, light, bio, hover. Map event stingers come from MAP-01 to MAP-04.
```
“UI sounds last 0.15–0.5 s with clean transients, and they're never louder than a map stinger”

“a step sound plays once per tile moved, 3 variants per surface, with the pitch scaled by unit size”

### AUD-03 · Music (A-01)

```
Use threejs-audio-generator (music strategy, seamless chunked loops) and ir-story-voice to
compose the A-01 track list: P0 tracks first, then the rest. Loops are seamless, and the
victory and defeat stingers run under 6 s. SFX.music() and SFX.phase() choose tracks by
chapter and phase today. Keep that interface.
```
“each act has a motif. the rival has a theme, and the boss track quotes it. player, enemy and boss phases change intensity layers rather than cutting the track”

“original only: no pastiche of existing mecha anime themes”

### AUD-04 · Ambience and voice barks (A-03, A-04)

```
Use threejs-audio-generator and ir-story-voice to make looping ambience per climate (Ashfall,
coast, lab, polar, hive, Vael, space) and pilot voice barks for spirits, finishers, getting
hit, kills and being shot down.
```
“ambience loops run 12–30 s with no audible seam, sitting about 18 dB under the music”

“barks are 0.5–1.5 s, 4–6 per pilot, matching each character's voice in ir-story-voice. subtitles go through the existing text system. every bark can be turned off in settings”

---

## DIR-00 · Running the whole pass

```
Use threejs-game-director to run this document end to end. It routes across the 9 sibling
threejs-* skills plus sakurai and the 4 ir-* skills. Use a lead plus up to 2 workers, each
with separate file ownership: VFX in js/render/battle-vfx.js and js/render/map-fx.js, art in
assets/, audio in js/render/audio.js and assets/audio/.
```
“order: VFX-01 → (VFX-02, 03, 04 in parallel) → VFX-05. MAP-01 → (MAP-02, 03, 04). ART-01 and ART-02 before any VFX capture is called final. audio follows each VFX and MAP pass. ART-06 to ART-10 and AUD-03/04 run whenever the keys are available”

“before generating, run threejs-game-director/scripts/probe_asset_credentials.sh. a missing key blocks only that prompt, so report it and continue”

“the lead owns the shared interfaces (SPECTACLE beat markers, MAP_FX events, SFX cue names) and the final pass: every test in the shared header, VFX-07, and a before-and-after scorecard from threejs-aaa-graphics-builder”

---

## Coverage

**Skills → prompts**

| Skill | Used by |
|---|---|
| threejs-game-director | DIR-00 |
| threejs-aaa-vfx-builder | VFX-00 to 07, MAP-01 to 04 |
| threejs-aaa-graphics-builder | VFX-07 scorecard, ART-01 to 03, ART-10, G3D-01 |
| threejs-gameplay-systems | VFX-00 (hitstop, shake, trauma) |
| threejs-game-ui-designer | VFX-06, MAP-02, MAP-04, ART-05, ART-06, ART-08, AUD-02 |
| threejs-image-generator | ART-01 to 09, G3D-01 |
| threejs-3d-generator | G3D-01 |
| threejs-audio-generator | MAP-01 to 04, AUD-01 to 04 |
| threejs-debug-profiler | VFX-01, VFX-07 |
| threejs-qa-release | VFX-07 |
| sakurai | VFX-00, VFX-03, VFX-05, MAP-01 |
| ir-battle-director | VFX-05, MAP-01 (boss deaths) |
| ir-art-bible | ART-01, 02, 05 to 08, ART-10, G3D-01 |
| ir-map-kit | ART-03, ART-04, MAP-01, MAP-03, map rules |
| ir-story-voice | ART-05, ART-07, MAP-04, AUD-03, AUD-04 |

**Asset requests → prompts**

| ID | Prompt | ID | Prompt |
|---|---|---|---|
| K-01, K-02 | ART-06 | P-01, P-02 | ART-05 |
| K-03, K-04 | ART-01 | S-01 | ART-07 |
| M-01 | ART-04 | S-02 | ART-05 |
| M-02, M-03, M-04 | ART-03 | U-01 to U-03 | ART-08 |
| B-01, B-02 | ART-02 | A-01 | AUD-03 |
| B-03 | ART-01 | A-02 | AUD-01, AUD-02, MAP-01 to 04 |
| B-04 | ART-09 | A-03, A-04 | AUD-04 |
| G-01 | G3D-01 | | |

**Asset folders → prompts:** `units/` ART-01 · `battle/` ART-02 · `tiles/` ART-03 · `map-units/` ART-04 · `portraits/` ART-05 · `key/` ART-06 · `events/`, `backgrounds/` ART-07 · `icons/` ART-08 · `field/`, `offline/`, the manifests ART-10 · `music/` and the new `audio/` AUD-01 to 04.
