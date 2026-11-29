# IRON REQUIEM: V4 "ELEVATE" HANDOFF

> **Audience:** implementation agents (Claude Code / Codex / any runner) and the human producer.
> **Status of the build this targets:** `origin/main` @ `04aa41b` ("Update", the V3 Depth & Spectacle pass).
> **Companion file:** [`docs/ASSET_REQUESTS_V4.md`](ASSET_REQUESTS_V4.md) lists every new art/audio deliverable, with prompts and output formats.
> **Tone of this document:** blunt. V3 added real systems but made the game *look, sound and feel smaller*. V4 is the pass that makes people want to play it, watch it and pay for it.

---

## 0. Read this first

### 0.1 Skills every agent loads

The repo vendors two skill packs in `.agents/skills/`. They are **mandatory reading** for the tasks that cite them. They are not optional inspiration.

| Skill | Use it for | Must-read references |
|---|---|---|
| `sakurai` (kociden/sakurai-skill) | Every design decision: risk/reward, difficulty, rewards, onboarding, hitstop, effects, UI, sound | `references/gameplay.md`, `planning.md`, `specs.md` (hitstop ×8, "slowness is a sin", screen transitions), `effects.md` (hit marks, explosion stages, shake, flash), `motion.md` (anticipation → attack → follow-through), `graphics.md` (silhouette, unified touch, scale), `ui.md`, `sound.md` |
| `threejs-game-director` | Router and lead discipline for all graphics/VFX/UI work | `SKILL.md` phase table, `references/evidence-manifest.md` |
| `threejs-aaa-vfx-builder` | **All battle and map VFX.** Its *Six Non-Negotiable Laws* are law here | `references/vfx-architecture.md`, `vfx-geometry-and-motion.md`, `vfx-shaders-and-textures.md`, `assets/vfx-kit/` |
| `threejs-aaa-graphics-builder` | Map diorama, materials, lighting, post, budgets, **10-category visual scorecard** | `references/visual-scorecard.md`, `technical-art.md`, `shader-cookbook.md`, `authoring-recipes.md` |
| `threejs-gameplay-systems` | Hitstop, trauma shake, FOV punch, camera, game feel | `references/game-feel.md`, `genre-design.md` |
| `threejs-game-ui-designer` | HUD, menus, dialogue, cut-in banners, touch | `references/ui-patterns.md` |
| `threejs-image-generator` | 2D art generation (Gemini): SD map avatars, painted terrain, plates, logos, cut-ins | — |
| `threejs-3d-generator` | Tripo GLB experiments (see V4-07 hero-mech A/B) and map props | `references/threejs-integration.md` |
| `threejs-audio-generator` | ElevenLabs: music stems, SFX, attack-call voice barks | `references/audio-workflows.md` |
| `threejs-debug-profiler` | NaN blackouts, perf regressions, mobile GPU | `references/debug-playbook.md` |
| `threejs-qa-release` | Motion captures, canvas-pixel metrics, visual regression, bot playtests | `references/visual-test-harness.md`, `playtest-bot.md` |

**Credentials.** Gemini (image), Tripo (3D) and ElevenLabs (audio) need API keys. In a cloud session, request them through the environment's credential mechanism. Never paste them into files or commits. If a key is unavailable, the asset task falls back to the prompt pack in `ASSET_REQUESTS_V4.md`, a human generates the files, and the agent still builds the importer and integration.

### 0.2 New skills this project must create (V4-00)

V3 drifted because nothing stopped it. One agent introduced a cream "field print" look and nobody had a written rule to reject it. Fix the process before fixing the pixels. The **four Iron Requiem project skills** live in [`docs/v4-skills/`](v4-skills/README.md). Every task that names an `ir-*` skill loads its `SKILL.md` from that directory:

| New skill | Contents | Enforced by |
|---|---|---|
| `ir-art-bible` | The art direction in §8 as hard rules: palettes, value structure, silhouette rules, IP guardrails, "no baked UI", reference boards (paths into `assets/`), banned looks with screenshots from `tests/evidence/` | a `tools/art-lint.cjs` check (saturation/value histogram per asset vs. the bible's bands; flags beige-washed outliers) |
| `ir-battle-director` | The battle shot grammar, the attack choreography table (§4), the impact grammar (§5.4), timing budgets, and the "two attacks must never look alike" rule | `tests/attack-identity.cjs` (§4.4) |
| `ir-map-kit` | Map readability rules, the SD avatar spec, terrain material roles, level-design rubric (§6) | `tests/map-readability.cjs` |
| `ir-story-voice` | The new story spine, tone rules and line-length limits (§7), plus a cast quick-sheet | review checklist in the skill |

If extra public skills are installed in the runner (for example Anthropic's `webapp-testing` or `frontend-design`), they may be used. They never override the `ir-*` skills.

### 0.3 Shared brief (paste at the top of every task prompt)

```
You are working on IRON REQUIEM, an original browser tactical mecha RPG (no-build HTML/JS,
classic script globals loaded by js/launch.js; vendored three.js in vendor/three).
Read docs/HANDOFF_V4_ELEVATE.md §0–§3 and the section your task cites. Load the skills your
task lists before writing code. Resolve sakurai and threejs-* from .agents/skills/.
Resolve every ir-* skill below from docs/v4-skills/<skill>/SKILL.md.
Rules:
- Originality: genre conventions are fair game (grid tactics, SD map units, cut-ins, battle
  animations). Specific designs are not (no V-fin crests, no Gundam/Mazinger/Getter/Eva
  lookalikes, no copied attack names, logos or music).
- No gameplay markers baked into art. Ever.
- Every visual claim needs evidence: screenshots AND a motion capture (webm or frame strip)
  via threejs-qa-release, plus renderer diagnostics. Paused stills alone are not evidence.
- Keep reduced-motion, skip, fast-forward and the low-quality tier working.
- Run: node tests/e2e.js http://localhost:8000 <outdir> run desktop high, plus the
  task's own tests and tools/verify.cjs. After asset changes: python3 tools/build_offline.py.
- Report: what you ran, what you saw, the scorecard delta, what is still weak.
```

---

## 1. Verdict: why V3 reads as a downgrade

This is a designer's teardown, tied to evidence in the current build.

| # | Symptom the player feels | Cause in the build | Severity |
|---|---|---|---|
| 1 | **"There are only two attacks: ranged and melee."** | `js/battle/scene.js` `anim()` (≈ lines 390–450) is one routine with a single `if (melee)` branch. All 24 families in `js/render/spectacle.js` differ only in `charge/travel/impact` milliseconds, burst count and which of ~8 instanced primitives (`gem`, `shaft`, `disk`, `blade`, `dome`, `chip`, `gate`, `smoke`) `battle-vfx.js` emits. The camera never moves (max zoom 1.027, 5 px shake). The stage never changes. The target reaction is identical. Mechanically, weapons are `W(name,type,pow,min,max,{…})`, a range band plus numbers, with no shapes, displacement or setup. **Both the presentation and the rules collapse to two verbs.** | Critical |
| 2 | VFX are "underwhelming" | Effects are small, tone-on-tone, and painted in the paper palette (`PAPER '#fff0cf'`). Impacts read as a beige wash over the target (see `tests/evidence` battle-effects capture: "2890" over a flat yellow blob). There is no dark backing, no impact frame, no shockwave, no debris and no aftermath. This breaks VFX Law 1 (shape and value before bloom) and Law 2 (5-beat timing). | Critical |
| 3 | Battle looks like a static diorama | Mechs are about 20 % of screen height, side-on, on a backdrop with **red deployment rectangles baked into the painting**. A bottom-left panel stays empty during effects. There are no contact shadows and no lighting coupling between mech and plate. | High |
| 4 | Art lost its identity | The "Kestrel field print" pack (`assets/field/*.png`, 24 images, cream/rust) replaced only some assets. The other ~88 painted assets kept saturated anime color, so **two art directions fight on screen**. Alteon lost its falcon wings, Sylph its silhouette, and the crawler became a nautilus. Saturation and drama are drained. | Critical |
| 5 | Title screen is a liability | The new key art has a **V-fin crest and a red mono-eye**, which is lookalike risk. The logo became flat cream sans with no mark. | High (legal + first impression) |
| 6 | The map reads as a debug board | `js/render/field-art.js` prints beige chart tiles with **text labels** (`WOOD`, `RIDGE`, `BLK`, `BREACH`…), glyph triangles and "+" bases. `board3d.js` extrudes them into a low-relief board. The painted tiles are unused. Units are the **full robot battle sprite scaled down**: unreadable at map scale, silhouettes merge, and team affiliation reads from tint only. | Critical |
| 7 | Sound is thin | `js/render/audio.js` (922 lines) and `assets/music/*.js` are entirely oscillator synthesis. Nothing is recorded or generated. No pilot themes, no voice, no weight. | High |
| 8 | Story is earnest but low-temperature | Every arc in `docs/narrative/CAST.md` is a variant of "learn to share agency and consent". Stakes are archives, votes, ledgers and checksums. There is no rival ace duel arc, no awakening/power-up beats, no cavalry moment and no loud villain. Mission objectives are mostly escort/relay logistics. Sakurai's "average is mediocre" applies here to *characters*. | High |
| 9 | Too easy, then flat | `docs/difficulty/CURVE.md`: **20/20 maps below the band**. c3 is 0.08 vs. target 0.79, and c9 is 0.11 vs. 1.12. Late Normal clears take 4–14 turns. The game never asks the player to be good. | High |
| 10 | First 3 minutes | Setup → long story text → a 2-unit tutorial map. It does not lead with the best thing we have (Sakurai: "show the fun in the first three minutes; start with a highlight"). | Medium |

**What V3 got right (keep it):** 11 classes with unique trees (`js/data/classes.js`), the cooperation governor that caps the Resonance/Support Attack abuse, difficulty modes, the retry cushion, sensor fog, `tools/vfx-lab.html` scrubbing, deterministic effect stages, and the test and evidence culture. V4 builds on this. It is not a rewrite of the rules engine.

---

## 2. The product

### 2.1 Pitch (store-page first line)

> **Command a ragged rescue fleet of wildly different war machines. Every attack is a cinematic event. Every map is a set piece. One question waits under the ice: what was the light at Ashfall?**

### 2.2 Pillars (every task must name which pillar it serves)

1. **Every attack is its own event.** No two attack families share choreography, camera, impact or sound. Each also *plays* differently on the map (§4).
2. **Readable war table, cinematic battle.** The map is a clean, beautiful, instantly legible diorama with SD avatars. Battle is the opposite: loud, close and operatic. The contrast is the product.
3. **Hot blood with a heart.** The story keeps its humane core but delivers it through rivals, awakenings, betrayals, rescues and last stands (§7).
4. **Mastery is rewarded, not required.** The difficulty rises to a plateau. Expert play is paid out through **Ace Objectives** (§11), not through a punishing base curve.

### 2.3 Signature feelings (what playtesters should say unprompted)

- "I wanted to watch the animation again." (Battle replay button usage > 15 % of exchanges in playtests)
- "I always knew what was going on on the map." (zero "which unit is that?" questions in a 20-minute test)
- "That rival again!" (recall of the rival's name after chapter 3)
- "I *barely* made it." (≥ 1 near-loss per chapter on Normal, measured by the sim as min-HP ≤ 30 % on a key unit)

### 2.4 Quality bar

The **10-category visual scorecard** (`threejs-aaa-graphics-builder/references/visual-scorecard.md`) is scored on active-play captures of map and battle separately. V3 baseline (lead estimate; re-score in V4-01) is about 1 in art direction, VFX/motion and UI, and about 1–2 elsewhere. **The V4 ship gate is 3 in Art direction, Hero/player, VFX/motion and UI/HUD, and ≥ 2 in everything else.**

---

## 3. Design law: the Sakurai lens applied to this game

These are binding interpretations of `.agents/skills/sakurai`. Cite the rule number in PR notes when you lean on one.

| # | Sakurai principle (source) | What it means for IRON REQUIEM |
|---|---|---|
| L1 | Risk and reward sit close together and in proportion (`gameplay.md` §1) | Big attacks have a cost the player can *see on the map*: cooldown turns, self-root, an exposed facing, or a telegraphed charge an enemy can interrupt. Ranged safety costs damage or ammo. Melee damage costs counter exposure. |
| L2 | "Average is mediocre"; sharpen until each thing is describable in one phrase (`gameplay.md` §1, `specs.md` 216) | Each chassis has a **one-line identity** ("the wall that punches back", "the sniper who must not move", "the swarm queen"). Balance through secondary axes (EN cost, range shape, wind-up), never by sanding power down. |
| L3 | Squeeze → release (ギュッとしてパッと) | Every mission has a squeeze beat (reinforcements, a boss phase, a collapsing objective) and a release beat (rescue arrival, a super move, a combination unlock). These beats are scripted on the beat sheet. |
| L4 | Slowness is a sin; fast transitions (`specs.md` 073, 244) | Map → battle transition ≤ 350 ms. Each battle can be skipped per exchange, fast-forwarded, or set to "first time only / always / never" per attack. Enemy phase has a 2× toggle. |
| L5 | Hitstop and the 8 hitstop specs (`specs.md` 003, 047) | Hitstop scales with damage share and crit. The attacker's freeze is shorter than the victim's. Multi-hit attacks shorten each stop and lengthen the final one. Shake decays and has direction. See §5.4. |
| L6 | Explosion stages: flash → fire → smoke (`effects.md` 056); hit marks; screen shake (`effects.md` 103, 130) | Every impact goes through the 5-beat VFX grammar and *ends* in smoke, embers or scorch. Hit marks are shaped by damage type, never a generic burst. |
| L7 | Anticipation → attack → follow-through; exaggeration (`motion.md`) | Mechs wind up, overshoot and recover. A punch pulls back before it lunges. A beam recoils the shooter. Heavy frames settle with a ground stomp. |
| L8 | Make it fun to watch (and the map is also a game screen; `specs.md` 118) | The map has life: idle bobs, flyer shadows, ambient VFX (sparks, snow, spores), and enemy-phase camera follow. Battle has a replay button. |
| L9 | Rewards right in front of you; numbers paired with a use (`gameplay.md` §3) | After each map, show the next unlock explicitly ("120 PP to Wrath of the Wall"). Ace Objectives pay out visible, cosmetic-plus-mechanical rewards. |
| L10 | Never unwinnable; quick retry; no humiliation in assists (`gameplay.md` §2) | A retry from turn start ≤ 2 s. After two losses, offer the cushion without shaming. The difficulty plateau is guaranteed by the sim gate (§11). |
| L11 | Start with the highlight; tutorials inside real play (`planning.md`) | The new cold open is a playable battle animation in the Ashfall memory (§7.3). Tutorial prompts appear inline during c1, never as text walls. |
| L12 | Unified touch; silhouettes; scale (`graphics.md`) | One art direction per layer (§8). Silhouette tests pass at 48 px for SD avatars and 96 px for battle sprites. |
| L13 | SFX priority; strong attack, moderate reverb (`sound.md`) | A mixer bus with ducking: impact > voice > weapon > music > ambience. Every impact has a transient. |

---

## 4. Pillar A: every attack is its own event

### 4.1 The rule

> If you can swap two attacks' VFX and nobody notices, one of them is a bug.

An attack's identity has **six channels**. Each family must differ from every other family on **at least four**:

| Channel | Examples of variation |
|---|---|
| **Body motion** | stand-and-fire, recoil-slide, dash-through, leap-and-dive, orbit, transform/unfold, plant-and-brace, deploy (pods/drones leave the body), grapple-and-throw |
| **Camera grammar** | locked wide, over-the-shoulder, tracking dolly, whip-pan to target, crane up/down, slow push-in, Dutch tilt, split-screen, target-POV |
| **VFX topology** (Law 3) | linear rail, 60° cone, chain arcs, spline tendrils, swarm, vertical drop, ring wave, curved barrier, fault-line rupture, sculpted summon |
| **Impact signature** | shard spray, molten splash, implosion, ricochet sparks, slash-line delayed split, crater, freeze-crack, spore puff |
| **Target reaction** | knockback slide, launch-and-fall, stagger-stack, crumple, spin, pinned (rooted by tether), dragged (gravity), burning loop |
| **Sound shape** | click-whine-crack, thump-roar, hiss-boom, chime-swell, grind-scream, choir-swell |

### 4.2 Attack family table (the 24 families in `spectacle.js`, re-authored)

This table is the core of `ir-battle-director`. "Map verb" is the **gameplay** identity: the thing that makes the attack play differently on the grid (§4.3).

| Family | Damage type | Body motion | Camera | VFX topology | Impact | Reaction | Map verb |
|---|---|---|---|---|---|---|---|
| bolt (rifle) | KIN/BEAM | step-aim, crisp recoil | over-shoulder → snap to target | thin tracer rail + muzzle star | spark ricochet, small decal | flinch | **Snap**: +hit after not moving |
| repeat (vulcan) | KIN | strafe-walk while firing | lateral tracking dolly | 3–5 offset tracer lanes, brass ejection | stitched spark line across target | stagger-stack (small hits accumulate) | **Suppress**: target −1 Move next phase |
| shell (cannon) | KIN/EXPL | brace, ground anchors deploy, huge recoil | low angle wide, then fly-along with shell | arcing tracer with heat trail | crater, dust column | knockback slide | **Arc**: ignores line-of-sight blockers |
| salvo (missile) | EXPL | pods open (part rig), launch cascade | crane up to follow the swarm, drop on target | flocking swarm with curl-noise trails | rolling multi-blast walk | juggled | **Saturate**: 3-tile cross splash, friendly-fire flag |
| beam | BEAM | charge pose, cyan inhale | slow push-in on muzzle → whip | straight rail with braided core, cross-section rings | burn-through, glowing slag | pushed back, smoking | **Pierce**: line attack, hits 2 in a row |
| lance (megabeam) | BEAM | stance plants, armor vents open | 3-shot: muzzle macro → side wide → target POV | fat rail, ground-scour trench, heat haze | white-out impact frame, explosion column | hurled off frame | **Line 5**: full lane, 1-turn cooldown, shooter rooted |
| edge (slash) | BLADE | dash-through, pass behind target | tracking with attacker, freeze at pass | crescent ribbon trail, afterimage | **delayed split line** (0.25 s later), then blast | spins | **Through-cut**: swap sides with target |
| crosscut (multislash) | BLADE | 3–5 teleport-dashes | rotating orbit cam | X/asterisk ribbons, stacking light lines | multi-line flash, then a single heavy pop | lifted and dropped | **Sever**: +damage per adjacent ally (flank chain) |
| knuckle (punch) | KIN | wind-up pullback, rocket lunge | low close-up of fist → pull-back wide | rocket exhaust cone + shock rings at contact | **crater shockwave**, impact frame | launched into wall/backdrop | **Shove**: push 1–2 tiles; collision damage |
| auger (drill) | KIN | spin-up, corkscrew charge | dolly behind drill, through target | helix spark spiral, debris spray | grinding sustain (5–8 micro-hits) then burst | pinned then blown back | **Breach**: destroys cover/terrain tile |
| drone (funnel) | BEAM/SPIR | stands still, pods detach | wide orbit to show drones surround | 4–8 drones on spline paths, crossfire rails | cage of hits from every angle | jitter, no escape | **Surround**: ignores facing/guard, +crit if 2+ allies adjacent |
| plasma | PLAS | cups hands, sun forms | push-in on growing orb | inner-swirl sphere + flame tongues | molten splash, burning floor decal | burning loop (status) | **Scorch**: leaves burning tile 2 turns |
| singularity (gravity) | GRAV | raises arms, ground lifts | slow crane up, debris floats | inward-spiral lensing, debris orbit | implosion → delayed pop | dragged toward center, crushed | **Pull**: drag target 2 tiles toward shooter |
| chorus (spirit) | SPIR | stillness, wings/halo unfold | soft dolly with choir light | vertical light pillars, ribbon chorus | silent flash then a delayed chord | kneels, void bodies crack | **Resonate**: ally in range +Will |
| breath | PLAS/BIO | rears back, jaw opens | low wide, cone fills frame | 60° cone, rolling fluid noise | wash across target and ground | pushed, coated | **Cone 3**: hits all in a 3-tile cone |
| rail (railgun) | KIN | rails split open, capacitor whine | target POV, freeze, then impact from off screen | hairline rail + delayed vacuum tube | punch-through hole + backlit exit spray | knocked flat | **Overwatch-shot**: fires at end of phase on any mover in lane |
| fork (lightning) | BEAM | conductor rod raised | flickering exposure, quick cuts | fractal branching lightning | chain arc to secondary targets | twitch-stun | **Chain**: jumps to 2 more enemies within 2 tiles |
| tether (harpoon) | KIN | throws harpoon | follow spear, then reel | catenary chain | spear embeds, sparks | yanked forward | **Reel**: pull target adjacent OR pull self to target |
| scan (sonar) | — | ping pose | wide with ring wave crossing terrain | concentric ground-hugging rings | outline highlight on hidden units | — | **Reveal**: reveals fog/secrets 3 tiles, marks target (+15 hit for allies) |
| shield (shieldburst) | KIN | shield forward, ram | front-on close | curved barrier wall surging forward | barrier slam, ripple | pushed back | **Bulwark**: shove + grant adjacent allies guard |
| bloom (spores) | BIO | vents open, cloud | macro on spores, rack focus | flocking puffs, soft particles | puff blooms on contact | coughing debuff loop | **Blight**: area debuff hit/evade, spreads 1 tile/turn |
| null (nullring) | VOID | dark halo | camera loses saturation | negative-space ring (light *removed*) | colors invert on target briefly | parts flicker | **Silence**: target cannot use specials 1 turn |
| crest (wave) | GRAV/KIN | stamps ground | low ground-level tracking | cresting fluid wave / fault-line rupture | wave crash, spray | lifted and dropped | **Quake**: row attack, knocks flyers down |
| finisher (combos/aces) | any | bespoke | bespoke 3–6 s sequence | bespoke | bespoke | bespoke | **Bond**: requires partner adjacent; consumes both actions (see governor) |

New families may be added, but **never** by recoloring an existing one.

### 4.3 Map verbs: the gameplay half

Today a weapon is a range band. V4 gives every weapon a **shape** and an optional **verb**. This is the light positioning layer the original design asked for: "Into the Breach as an add-on, not the core".

- **Shapes:** single (default), line N, cone N, cross, ring, row, chain. The forecast panel draws the shape on the grid before confirming.
- **Verbs** (at most one per weapon): shove, pull, reel, swap, breach terrain, scorch tile, reveal, suppress, silence, chain.
- **Collision rules:** a shoved unit hitting a unit or wall takes `10 % of attack damage`, uncapped by type. Water/void tiles drown or strand non-flyers (stun, no kill). Shove off a ledge: −1 elevation tile, +10 % damage.
- **Enemy use:** about 30 % of elite and commander enemies get a verb. Telegraph it (the AI shows its threatened shape at the end of its previous turn for charge attacks: an ITB-style "I will hit this lane").
- **Counter fairness:** shape attacks cannot be countered. Single-target attacks can. That is the risk/reward trade (L1).
- **Implementation:** add `shape` and `verb` fields in `W(...)` (`js/data/mechs.js`, `expansion.js`). Resolve them in `js/battle/combat.js` (`applyResult` gets a post-hit `resolveVerb`). Display them in `js/map/tactics.js` forecast. Extend the AI in `tactics.js` to score verbs (shove into hazard > damage when lethal). Add tests: `tests/verbs.cjs`.

### 4.4 Attack identity test (automated, `tests/attack-identity.cjs`)

For every family, capture a frame strip at fixed timestamps (deterministic effect time) and compute:
- the camera transform track (position/zoom over time),
- the attacker displacement track,
- the screen-space VFX coverage centroid and area over time,
- the dominant hue/value histogram at the impact frame.

Pairwise distance between families must exceed a threshold in ≥ 4 of 6 channels. **The test fails if any two families are "twins".** This is the regression net that stops V3 from happening again.

---

## 5. Pillar B: battle cinema rebuild

### 5.1 Architecture: the Battle Director

Replace the single `anim()` path with a **timeline-driven director**:

```
BattleDirector.play(exchange) → Sequence
Sequence = [Shot]        // authored per family; bespoke per finisher
Shot = { duration, camera:{from,to,ease,fov}, stage:{plate,parallax,lighting},
         actors:[{id, track:[pose/offset/rot keys]}], vfx:[{event, t}],
         sfx:[{cue, t}], ui:[{banner|cutin|damage, t}], hitstop:{t, ms} }
```

- Lives in a new `js/battle/director.js` with sequences in `js/data/choreo.js` (data, not code, per Sakurai's "put parameters outside the code" in `tech.md`).
- `evaluateAt(t)` scrubbing works in `tools/vfx-lab.html` (extend it into a **Choreo Lab**: pick family + attacker + defender, scrub, then export a frame strip).
- Sequences compose: `establish → windup → release → travel → impact → reaction → aftermath → result`. Each family overrides any segment.
- Skip semantics are unchanged (skip jumps to `result`), and fast-forward is a time scale.
- **Rendering moves fully to three.js.** The battle stage becomes a 3D scene: painted plates split into 3–4 depth layers on planes (bg sky, far set, mid set, floor), so the camera can truck, dolly and tilt with real parallax. Mech sprites become lit cards (normal map plus rim light, §5.3). V3 already composites three.js VFX over a 2D stage (`battle-vfx.js`, `r3d.js` composer), so finish the job the V3 open items list as "full WebGL battle compositor".

### 5.2 Staging and the camera

- **Scale:** mechs at **40–55 % of screen height** in establishing shots and up to 90 % in close-ups. Bosses and ships break the frame on purpose.
- **Floor contact:** contact shadow, dust kick on landing, a floor reflection hint on wet/ice plates.
- **Dynamic backdrops:** every plate has a **speed-line variant** (radial or horizontal motion blur plate) that swaps in during dashes and travel shots. This is the classic mecha-anime trick that sells speed cheaply.
- **Camera rule of thumb:** ≥ 3 shots per standard attack, ≥ 5 per special, a bespoke 3–6 s sequence for finishers. Never hold a locked side view longer than 0.8 s.
- **Remove baked markers:** regenerate `assets/battle/*` plates without deployment rectangles (asset request B-01). The empty bottom-left panel either hosts the dialogue line or collapses.

### 5.3 Making the sprites act

The 2–4 frame sprites are fine for the map but too stiff for close-ups. Two options; do both experiments in V4-07 and keep the winner:

- **Option A: cutout rig (default).** Split each hero chassis into 6–10 layered parts (torso, head, upper/lower arms, legs, weapon, wings/pods) with pivots (asset request B-03). A small 2D bone rig in three.js (planes parented in a hierarchy) gives real anticipation, overshoot, follow-through and secondary motion (wings flex, pods open). Normal maps let the card take key, rim and impact light.
- **Option B: generated GLB.** For 3 hero mechs, use `threejs-3d-generator` image-to-3D from the existing battle art, auto-rig, toon shader with ink outline. Keep it only if, at battle camera distance, it scores ≥ the cutout on the Hero/player scorecard row **and** passes the IP and identity check against the original 2D design.

### 5.4 Impact grammar (applies to every hit; `ir-battle-director` encodes it)

| Beat | Duration | What happens | Source |
|---|---|---|---|
| Anticipation | 120–500 ms | socket glow, inward suction, pose pullback | VFX Law 2, `motion.md` |
| Telegraph | 80–250 ms | lane or shape visible (beam rail ghost, blade glint) | VFX Law 2 |
| Hold | 50–110 ms | everything freezes, value dips | VFX Law 2, `specs.md` 047 |
| **Impact frame** | 1–3 frames | full-screen 2-tone impact frame (black/white or type color), radial shockwave post pass | `effects.md` 221 (flash with care; obey photosensitivity cap: ≤ 3 flashes/s, luminance-limited in reduced motion) |
| Hitstop | victim 60–180 ms (scaled by damage share and crit), attacker 60 % of that | sprite shudder on victim | `specs.md` 047 |
| Payload | type-specific | debris, sparks, molten, spores | §4.2 |
| Aftermath | 300–900 ms | smoke, embers, scorch decal, heat haze settling | `effects.md` 056 |
| Result | — | damage number, status icons, Will gains | §5.6 |

**Damage-type color language** (dark rim / mid body / hot core). This replaces the paper palette for VFX:

| Type | Rim | Body | Core |
|---|---|---|---|
| KIN | `#2a1c0e` | `#ffb347` | `#fff4d6` |
| BEAM | `#04263a` | `#2fd9ff` | `#eaffff` |
| PLAS | `#3a0a00` | `#ff5a1f` | `#fff1b0` |
| BLADE | `#151a2e` | `#9fb4ff` | `#ffffff` |
| EXPL | `#2b1100` | `#ffcc33` | `#fffbe6` |
| GRAV | `#12002a` | `#9b5cff` | `#f1e6ff` |
| SPIR | `#00261a` | `#4dffa6` | `#f0fff7` |
| VOID (enemy) | `#000000` | `#3b0f4f` | `#ff4dd2` (inverted-light accents) |

These stay coherent with `ATK.*.color` in `js/data/types.js`.

### 5.5 Cut-ins and pilot drama

- **Pilot cut-in** for specials: an animated bust (eyes, blink, mouth flaps, expression swap) sliding in on a speed-line card with a type-colored rim. 0.6–0.9 s, skippable. Assets: P-01..P-04.
- **Attack name banner:** large display typography (a licensed or OFL display font, vendored for offline use), kinetic entrance, type icon, effectiveness tag (`EFFECTIVE`, `DEVASTATING`) stamped in.
- **Duel quotes:** SRW's most-loved convention. Specific pilot-vs-pilot opening lines, the first time a named pair fights (`js/data/story.js` → new `duels` table). At least 40 duel pairs across the campaign (§7.5).
- **Battle line voice barks** (attack calls, hit or miss reactions) via `threejs-audio-generator` TTS (A-04). Text subtitles always. A voice-off toggle.

### 5.6 Numbers and result

- Damage numbers are 3D-billboarded with weight: a scale pop, slight overshoot, a type-colored outline, crit stars, and for multi-hits a tally that accumulates then slams the total.
- An HP bar drains in two stages (a white "ghost" bar lags behind).
- Kills: armor-piece burst, a 2-stage explosion (flash → fireball → smoke column), wreck silhouette remains on the plate. Bosses get a bespoke death sequence.

### 5.7 Budgets

Use the VFX budget table in `threejs-aaa-vfx-builder/SKILL.md` verbatim (desktop ≤ 45 extra draw calls, ≤ 3 pooled point lights, HalfFloat MSAA composer, selective bloom with threshold ≥ 1.05). The low-quality tier drops depth soft particles and keeps silhouettes. Frame budget: hold V3's ~17.5 ms battle frame on an M1 Max; mobile tier ≤ 33 ms.

---

## 6. Pillar C: the map, a war table you want to touch

### 6.1 What SRW teaches (reference conventions, not content)

From long-running series conventions (SRW 4th on SNES through the modern 3D entries):
- **Units are SD (super-deformed) avatars**, 2–2.5 heads tall, chunky, iconic, occupying exactly one tile. They are not shrunken battle art. Readability comes from **silhouette and team frame**, not detail.
- **Team identity is unmistakable:** a colored base or frame per side (player blue, enemy red, ally/NPC yellow-green), plus facing. Units that have acted desaturate or grey.
- **Flyers hover** with a shadow offset on the ground, so altitude is read at a glance.
- **Terrain is painted and color-coded** (plains, forest, mountain, city, sea, space). Its numbers live in a **terrain info panel** (DEF/EVA %), **never** printed on the tiles.
- **The map stays calm so battle can be loud.** The map is about information and choices. Spectacle is saved for the battle scene.
- **Modern entries** move to 3D maps with a rotatable camera and rich environments, but keep SD units and clean overlays.

We adopt the conventions and keep our own look: **SD avatars on a painted 3D diorama.**

### 6.2 SD map avatars (replace scaled battle sprites)

- **Spec (asset request M-01):** every chassis and every enemy type gets an SD avatar sheet. 256×256 cells, transparent, 3/4 top-down view facing right (mirrored for left), **4-frame idle** (bob/vent/blink), 2-frame move, 1 attack-pose frame and 1 damaged frame. Flyers are drawn floating, with a separate shadow sprite. Bosses use 2×2 tiles with a 512 cell.
- **Style:** chunky proportions (head/torso ~45 % of height), oversized signature features (Alteon's falcon wings, Kaiser's chest plate, Sylph's fins), 3 value bands, a thick dark outline (3 px at 256), no gradients smaller than 8 px. **Silhouette test:** every avatar recognizable as solid black at 48 px.
- **On the board:** a billboard sprite standing on a **team base ring** decal (blue/red/yellow-green with an inner glow pulse when selectable), a contact shadow, an idle bob for flyers. The acted state desaturates to 35 % with the ring dimmed. Damaged (< 30 % HP): smoke wisp VFX and sparks. Hover: a lift-up and the full battle portrait in the side panel.
- **HP:** a slim bar under the ring only on hover, on selection, or in a "show all HP" toggle (default on for enemies in range). Status icons stack above the head.
- **Code:** a new `js/render/map-units.js` drawing SD billboards in `board3d.js`'s scene (or the tactical canvas via the same projection). Remove the scaled `mechart` path from the map. Fall back to the old sprites if an SD sheet is missing (warn in `tools/verify.cjs`).

### 6.3 Terrain and diorama

- **Kill the debug chart.** Remove the text labels and glyph textures from `field-art.js`. Terrain is identified by material, color family, props and elevation. The terrain panel shows `FOREST · DEF +15 · EVA +10`.
- **Material splatting** (a V3 open item, now required): a per-climate terrain material set (asset request M-02): grass, forest floor, rock/ridge, urban paving, rubble, water, ice, bio-hive flesh, lattice/space plating. These are tileable 1024² painted albedo with height/roughness, blended by a per-map splat texture generated from the tile grid with noise-dithered borders. The grid is drawn as a **subtle projected decal**, toggleable (Sakurai: the grid is information, not decoration).
- **Props, instanced:** trees, city blocks with lit windows at night, cranes, wrecks, hive spires, ice shards, space debris, at 3–6 prop types per climate (M-03, procedural or Tripo low-poly). Forests are *forests*: 30–60 instanced trees per forest cluster, with wind sway.
- **Elevation that matters visually:** ridges are real raised geometry with cliff faces, and water is a shader plane with depth color, foam on shore and reflections.
- **Lighting per mission:** time of day and weather (dawn ash-fall, night rain city, polar glare, hive bioluminescence, starfield rim light). Each mission JSON gets `lighting: {preset, fog, weather}`.
- **Fog of war / sensor fog** becomes a volumetric cloud layer that parts as scouts move, not a grey overlay.
- **Overlays:** movement range in a soft cyan fill with a bright edge; attack range as red edge-only; the shape preview (§4.3) as a hatched pulse; threat zones toggle. Overlays must stay readable for colorblind users (pattern plus color).
- **Camera:** 3/4 view, 4-step rotate (Q/E), zoom, smooth focus-follow on the active unit, enemy-phase follow with 2× speed. Keyboard, mouse and touch parity.
- **Life:** ambient VFX per climate (ash, snow, spores, sparks, dust devils), capped at 8 draw calls.

### 6.4 Level design rubric (each of the 20 maps is re-reviewed against it)

Each map must have:
1. **A one-sentence fantasy** ("hold the bridge while the city burns behind you").
2. **A landmark** visible from anywhere (tower, cruiser wreck, hive heart).
3. **At least two viable approaches** (lanes, flanks, high ground), and at least one tile type that rewards the map verbs (shove-into-water banks, breachable walls, scorchable forest).
4. **A mid-map turn**: reinforcements, an objective change, a terrain shift (bridge collapse, flood, hive bloom).
5. **An Ace Objective** (§11.3) that asks for skill, not grinding.
6. **A secret** under terrain (the V2 system), hinted visually (glint, cracks, a ping from sonar units).
7. **A target length** of 8–14 player turns on Normal (the sim gate).

Mission types to spread across the campaign (no type more than 4 times): defend line, escort, rescue under timer, boss puzzle (weak points/phases), rival duel (1v1 then reinforcements), capital-ship assault (multi-tile target with sections), breakthrough (reach the edge), sensor-fog hunt, and last stand (survive N turns, then cavalry arrives).

---

## 7. Pillar D: story redesign

### 7.1 Diagnosis

The current bible (`docs/narrative/BIBLE.md`, `CAST.md`, `BEATS.md`) is thoughtful and humane, but it plays **one note**: every one of ~25 characters "needs to share agency/consent", and stakes are archives, votes and ledgers. There is no recurring rival, no awakening beat, no betrayal with a face, no cavalry moment and no villain the player loves to hate. Tactical RPGs in this genre run on **operatic, hot-blooded emotion carried by recurring faces**. Ours runs on committee minutes.

### 7.2 Keep / change

- **Keep (world):** the Aurora Heart, Resonants, Ourobor as misunderstood guardians, the Vael and the Choir, the Silence as faceless horror, Lethe as the buried atrocity, the route split, the multiple endings, the protagonist choice (Rei/Rina).
- **Keep (theme):** "a chorus is made of voices that keep their differences". But **dramatize** it through choices under fire, not policy debates.
- **Change:** structure, antagonists, pacing, mission objectives, character arcs (diversify the notes) and delivery (§7.5).

### 7.3 New spine: one question, three reveals

**The question:** *What was the light at Ashfall?* (the protagonist saw light come *out of the ground*; the official story is a meteor).

| Act | Chapters | Promise | Reveal at act end |
|---|---|---|---|
| **I · Ashfall** | c1–c4 (+i1–i4) | Survive, escape and assemble the crew. Meet the rival. | The light was the **Aurora Heart answering a Resonant**: the protagonist, age 8, called it. Ashfall's survivors lived because of that call, and 41,000 died because the Concord *fired on the answer*. |
| **II · Requiem** | route split c5–c6 (+i5) | Two fronts, a growing alliance, the Vael arrive. The rival's turn. | Ilse's ship fired at Lethe, and **Admiral Kroll ordered it to hide that the Silence had already heard**. Humanity has been hiding a war it is losing. |
| **III · Chorus** | c7–c10 (+i6–i8) | The war against the Silence, unite or perish, and the final passage. | The Gate cannot be closed by obedience (Aurelion's Choir) or by force (Kroll's fleet). It needs many *different* voices, the crew you built. Your roster *is* the final weapon (gameplay payoff: §7.6). |

**Cold open (new, about 3 minutes):** a playable fragment, *Ashfall, ten years ago*. A child's memory renders as a stylized battle: a tiny Alteon prototype, the light rising, one turn of play, a single spectacular attack, then a cut to black and "TEN YEARS LATER". This leads with our best feature (L11) and plants the mystery.

### 7.4 Antagonists with faces

- **The Rival: Lucien Ash, "Crimson Hound".** Introduced in **c2** (not c4) as an enemy ace who spares the protagonist ("Not yet. Not like this."). Recurring duels in c2, c4, c5b/c6a, and a turn in c7 (joins or dies depending on flags). He has his own theme, his own duel quotes, and a signature finisher that the player later gets to *use* if he joins.
- **The Hand: Colonel Rhys Draike.** A man doing his duty, hunting the crew. His arc is the "honorable enemy who defects at the worst moment for the villain" (c6 cavalry moment).
- **The Architect: Admiral Viktor Kroll.** The villain the player loves to hate: calm, reasonable, terrifying. The Lethe reveal lands on him. Final human boss in c8, piloting a capital-class frame.
- **The Mirror: Aurelion, Vael Herald.** Not evil, absolutely certain. Second-to-last boss. Can be talked down in the best route (requires Sera plus three duel-quote flags).
- **The Silence.** No face, no voice of its own. It speaks only with **stolen voices of dead characters** (Hal, Soren), which is horror the player has earned by caring about them.

### 7.5 Character arcs: diversify the notes

Each main pilot gets **one distinct dramatic engine** (no two the same) and **one set-piece moment** with a gameplay payoff:

| Pilot | Engine | Set-piece (gameplay payoff) |
|---|---|---|
| Rei/Rina | guilt → acceptance (they called the light) | c4: Alteon **Awakening**. Mid-mission transformation, new finisher, music swap |
| Mira | grief → rage → purpose (Hal) | c3: refuses retreat orders, **solo rescue run** objective. Unlocks her Ace class node |
| Gunnar | the old soldier's last stand | c9: optional **"hold the gate alone"** sequence. Can die permanently if the Ace Objective fails (flagged, warned) |
| Ilse | confession | i2: broadcasts the Lethe order **live during battle**; enemies' morale (Will) drops |
| Brann | joy of the machine (the comic heart, and the hot-blooded super-robot pilot) | c3: **Kaiser awakens**. Boss fight turns into a giant-vs-giant duel, first combination attack with Gunnar |
| Odessa | the sniper who never misses and missed once | c6: **one-shot mission**. A single rail shot at a boss weak point, with the full battle scene slowed |
| Lucien | rivalry → respect | see §7.4 |
| Sera | defection | c7: **defects mid-battle**, her unit switches sides on the map (team ring flips red → blue) |
| Yuna | captive voice | c5b: rescue; her song becomes a map-wide buff |

**Duel quotes table:** ≥ 40 pairs (protagonist/rival/bosses × main pilots), 1–2 lines each, triggered on first meeting and on boss phase changes.

**Auxiliary wing:** keep them, but they speak in **one-breath radio lines during maps** (Sakurai's "radio style" delivery) and get short intermission scenes. Cut their committee arcs to one scene each.

### 7.6 Endings and the final battle

- Final battle (c10/c9): every pilot you raised contributes a **voice** to the Gate. Mechanically, each deployed pilot who has reached their arc's set-piece adds a stack to a final map-wide resonance meter. The last attack is a campaign-wide **Requiem finisher** whose sequence includes cut-ins of every surviving pilot (built from their cut-in assets). This is the payoff of "a chorus of different voices".
- Keep the four outcomes in `FLAGS.md`, but rename and simplify so each is caused by **visible** choices (rival joined? Aurelion talked down? Gunnar survived?).

### 7.7 Word budget and delivery

- Cut the total from ~42k to **~30k words**, louder and tighter. A median line ≤ 14 words in maps, ≤ 25 in intermission.
- **In-map radio** for most exposition (while the player plays). Intermission scenes ≤ 90 s each. Every scene skippable, line-by-line advance, a backlog, auto mode.
- **Event CGs** at each reveal and set piece: about 14 painted stills (asset request S-01).
- Deliverables: rewrite `docs/narrative/BIBLE.md`, `CAST.md`, `BEATS.md`, `FLAGS.md`; re-implement in `js/data/story.js` and the mission data; update `tests/campaign.js` flags.

---

## 8. Art direction reset

### 8.1 Decision

> **"Painted Cinema, Printed Command."**
> The **world, battles, characters and key art** use the saturated, high-contrast painted anime style of the original asset set (the pre-field-pack `assets/units`, `assets/backgrounds`, `assets/portraits`).
> The **Kestrel print** look survives only as **UI paper** (briefings, dossiers, the archive) where diegetic documents justify it.

This is a final decision for V4. Agents do not re-litigate it (Sakurai `mindset.md`: hold the concept, decide fast).

### 8.2 Actions

1. **Revert the field pack in world and battle use.** The painted originals still exist in `assets/units/`; re-point usage back to them, and restore their identities (falcon wings, fin silhouette, crawler body) if re-painting.
2. **Replace the title key art** (asset request K-01). No V-fin, no mono-eye, Alteon's falcon wings as the silhouette, plus a new logotype with a mark (K-02).
3. **Clear the lookalike flags** in `docs/COMMERCIAL_ART_REVIEW.md`: kaiser lion chest and alteon_s horned twin-eye. Redesign the specific features (K-03).
4. **Write the bible into `ir-art-bible`**: value structure (dark grounds, bright subjects, VFX hottest), per-faction palettes (Concord steel blue/white, Free States red/black, Halcyon teal/gold, Ourobor bio-green/amber, Vael pearl/violet, Silence inverted black/magenta), lighting key per climate, line weight per layer.
5. **`tools/art-lint.cjs`:** compute per-asset mean saturation, value range and edge density, and flag outliers against the bible bands (catches a future beige pack).

---

## 9. UI and text drama

`threejs-game-ui-designer` plus the `ui.md` Sakurai rules.

- **Look:** the "Command Deck". Dark smoked glass panels, thin luminous trims in faction color, angular cuts, and one display face for headings and attack names plus one clean UI face (both OFL, vendored). Kestrel paper only inside dossiers.
- **Hierarchy:** forecast panel redesigned around the decision: *hit %, damage, kill?, counter risk*, large. Type effectiveness shown as a stamp. Shape preview on the grid (§4.3).
- **Transitions:** every panel animates in ≤ 180 ms. Map → battle uses a type-colored wipe with the attacker's silhouette. Phase banners ("PLAYER PHASE", "ENEMY PHASE", "REINFORCEMENTS") are full-width kinetic type with a sound sting.
- **Dialogue:** animated busts (blink, mouth flaps, 4 expressions), name plates in faction color, typewriter pacing (punctuation pauses), shake on shouted lines, and radio-filter styling for in-map comms.
- **Intermission hub:** the Halcyon bridge as a painted scene with hotspots (hangar, quarters, archive, briefing) rather than tabs, plus a tab fallback for accessibility.
- **Accessibility:** text size 3 steps, colorblind-safe overlays (pattern plus color), reduced motion (removes impact frames and screen shake, keeps silhouettes), flash limiter, full remapping.
- **Phone layout** stays functional (e2e phone profile), with the forecast as a bottom sheet.

---

## 10. Sound and voice

`threejs-audio-generator` plus `sound.md`.

- **Replace the oscillator synth as the primary sound** (keep it as a no-asset fallback). An audio manifest in `assets/audio/manifest.json`.
- **Music:** about 18 tracks (A-01): title, hub, briefing, 5 map themes (calm/tension layers crossfaded by danger), 4 boss themes, a rival theme, 6 **pilot themes** that play when that pilot attacks in battle (genre signature), victory/defeat stingers, and the final Requiem.
- **SFX:** a bank per attack family (A-02): windup, release, travel loop, impact (3 variations), aftermath tail, plus UI (cursor, confirm, cancel, error), map (move steps per chassis weight class, hover hum), and phase stings.
- **Voice (A-04):** attack calls and reaction barks for main pilots and bosses via TTS, ≤ 12 lines per pilot for V4. Subtitled. A per-voice volume slider.
- **Mixer:** buses (music, sfx, voice, ui, ambience) with ducking. Impacts get a low-end transient and a short tail. Music ducks 4 dB under voice.

---

## 11. Challenge curve and reward pacing

### 11.1 The gap

`docs/difficulty/CURVE.md`: the pressure index is 2–10× under target on every map. The base game does not ask the player to try.

### 11.2 Levers (in priority order)

1. **Enemy AI that plays the game:** focus fire on the weakest reachable unit, flank to remove high-ground and terrain bonuses, use map verbs (shove into water, pull out of cover), retreat damaged elites to repair tiles, and protect commanders.
2. **Enemy aces with Spirit-like commands:** 1–2 per map from c3 on, each with a telegraphed signature (e.g. "Draike: Focus Fire next phase on the unit he marked").
3. **Objective pressure:** timers, escorts that move, reinforcements keyed to player progress (crossing a line triggers them, so rushing is punished and turtling is pressured).
4. **Economy governor:** keep the V3 PP pacing. Upgrade costs scale so a full tree is ~70 % complete by the final chapter on a normal playthrough.
5. **Enemy stat scaling last.** Raw numbers are the least interesting lever (Sakurai: "don't scale enemies to the player's level, or growth means nothing").

### 11.3 Ace Objectives (expert reward without a punishing base curve)

Each map has one optional Ace Objective (clear in N turns, no unit below 50 %, kill the boss with a finisher, rescue all civilians). Rewards: a cosmetic paint or title, plus a modest mechanical bonus (a PP chunk, a unique part). Completing ≥ 70 % unlocks an **"Ace Route"** that raises enemy AI tier for the rest of the run (an opt-in ramp, the SRW "SR Point" idea re-designed).

### 11.4 Gate

Use the existing sim harness: on Normal, every map's PI must land inside the target band ± 0.08, median clear 8–14 turns, and ≥ 1 "near loss" per chapter (a key unit's min HP ≤ 30 %) in ≥ 40 % of sim runs. **Plateau:** PI must not exceed 1.15 on any map. Hard: ×1.25 with the same plateau logic. Easy: ×0.7. Regenerate `CURVE.md` and `pressure.svg`.

---

## 12. Milestones and gates

**Rule:** vertical slice first. Chapters c1–c3 (+i1–i2) must be shippable as a public demo before anything is rolled out campaign-wide.

| Milestone | Contents | Gate (all must pass) |
|---|---|---|
| **M0 · Guardrails** (V4-00, V4-01) | project skills, art-lint, attack-identity test (failing is expected), scorecard baseline | skills exist and load; baseline scores recorded in `tests/V4_RESULTS.md` |
| **M1 · Slice look** (V4-02…V4-08) | art reset, SD avatars, map diorama for 3 climates, Battle Director plus 10 families re-authored, impact grammar, UI Command Deck | scorecard ≥ 3 in Art, Hero, VFX, UI on slice captures; attack-identity passes for the 10 families; map readability test passes; 60 fps desktop / 30 fps mobile tier |
| **M2 · Slice feel** (V4-09…V4-12) | map verbs and shapes, AI, new cold open, story rewrite c1–c3, audio pass for the slice | PI in band for c1–c3; a 5-person playtest hits the signature feelings (§2.3) at ≥ 3/5 |
| **M3 · Campaign** | roll out to all 20 maps and 24 families, the full story rewrite, all assets | the full sim gate (§11.4); attack-identity for all families; e2e on desktop/phone/tablet |
| **M4 · Ship** (V4-14) | trailer capture mode, store screenshots, settings, saves, release QA | `threejs-qa-release` release report with zero blockers |

---

## 13. Task prompts

Each prompt is self-contained. Prepend the **shared brief** (§0.3). File ownership is listed to avoid collisions when agents run in parallel. Do the tasks in order within a milestone unless "parallel OK" is stated.

---

### V4-00 · Project skills and guardrails

**Load:** `anthropic-skills:skill-creator` (if available), `sakurai/SKILL.md`, `threejs-game-director/SKILL.md`.
**Own:** `docs/v4-skills/ir-*`, `tools/art-lint.cjs`, `tests/attack-identity.cjs` (scaffold), `tests/map-readability.cjs` (scaffold).

```
Maintain four project skills in docs/v4-skills/: ir-art-bible, ir-battle-director, ir-map-kit,
ir-story-voice, with the contents described in HANDOFF_V4_ELEVATE.md §0.2, §4, §5, §6, §7, §8.
Each SKILL.md has a precise description (when to load), hard rules as a numbered list, and
references to repo paths. Add tools/art-lint.cjs (per-asset saturation/value/edge metrics vs
bands in ir-art-bible; prints outliers, exit 1 on violations of ship assets). Scaffold
tests/attack-identity.cjs (see §4.4: deterministic frame strips per family via SPECTACLE /
the director's evaluateAt, 6-channel distance matrix, fail on twins) and
tests/map-readability.cjs (SD avatar silhouette test at 48px, no text in terrain textures,
team-ring contrast ratio >= 4.5:1 against terrain). It is expected that the identity and
readability tests FAIL on the current build: record the failures in tests/V4_RESULTS.md.
```

### V4-01 · Baseline scorecard and evidence

**Load:** `threejs-aaa-graphics-builder/references/visual-scorecard.md`, `threejs-qa-release` (`visual-test-harness.md`).
**Own:** `tests/V4_RESULTS.md`, `tests/evidence/v4-baseline/`.

```
Capture active-play evidence of the current build: title, setup, story, map (3 climates),
forecast, battle for 8 families (motion captures: frame strips at 30fps across the full
exchange, plus webm if available), intermission. Score map and battle separately on the
10-category scorecard with one line of evidence per category, citing measured metrics
(canvas-pixel inspector: saturation, value range, VFX coverage, draw calls). Write the
baseline into tests/V4_RESULTS.md. Do not change game code.
```

### V4-02 · Art direction reset (parallel OK with V4-03)

**Load:** `ir-art-bible`, `sakurai/references/graphics.md`, `threejs-image-generator`.
**Own:** `assets/key/`, `assets/field/` (usage only), `js/render/assets.js` (asset mapping), `js/render/field-art.js` (world usage), `docs/COMMERCIAL_ART_REVIEW.md`.

```
Implement HANDOFF §8.2. Re-point world/battle/portrait usage away from assets/field/* back to
the painted originals; keep field-print only for dossier UI. Generate (or integrate human-made
files per ASSET_REQUESTS_V4.md K-01..K-03) the new title key art and logotype, and redesign
the flagged lookalike features. Run tools/art-lint.cjs until clean for ship assets. Run
python3 tools/build_offline.py. Evidence: before/after title, battle, portrait screenshots.
```

### V4-03 · SD map avatars

**Load:** `ir-map-kit`, `threejs-image-generator`, `sakurai/references/graphics.md` (silhouette).
**Own:** `assets/map-units/` (new), `js/render/map-units.js` (new), the map-unit hooks in `js/render/board3d.js` and `js/map/tactics.js`.

```
Produce SD avatar sheets per ASSET_REQUESTS_V4.md M-01 for every player chassis (62) and every
enemy type: start with the slice roster (c1–c3), then the rest. Build tools/import-assets.cjs: slices
sheets into frames + metadata, updates assets/manifest.json (reused by later asset tasks). Implement js/render/map-units.js:
billboard SD sprites in the board scene, team base rings, flyer hover and shadow, acted
desaturation, damaged smoke, hover lift, HP bar rules (§6.2). Remove scaled battle sprites from
the map path, keeping them as a fallback with a verify warning. tests/map-readability.cjs must pass.
```

### V4-04 · Map diorama: terrain, props, lighting

**Load:** `ir-map-kit`, `threejs-aaa-graphics-builder` (all references), `threejs-debug-profiler`.
**Own:** `js/render/board3d.js`, `js/render/field-art.js` (terrain), `assets/terrain/` (new), the mission `lighting` fields.

```
Implement HANDOFF §6.3. Remove text labels/glyphs from terrain textures. Build splat-blended
terrain materials per climate (M-02 assets), real ridge geometry with cliff faces, a water
shader, instanced prop kits (M-03), lighting/weather presets per mission, volumetric sensor
fog, the projected grid decal toggle, overlay styles (move/attack/shape/threat) with pattern
coding, a 4-step rotate camera with focus-follow. Hit the budget: ≤ 19.7 ms map frame on the V3
reference machine, low tier on mobile. Evidence: 3 climates × day/night, overlays on/off, a
motion capture of the camera rotate and enemy phase follow. Score the map on the scorecard.
```

### V4-05 · Battle Director and stage

**Load:** `ir-battle-director`, `threejs-gameplay-systems` (`game-feel.md`), `threejs-aaa-graphics-builder` (lighting), `sakurai/references/specs.md`, `motion.md`.
**Own:** `js/battle/director.js` (new), `js/data/choreo.js` (new), `js/battle/scene.js` (replace `anim()`), `js/render/r3d.js` (stage compositor), `tools/vfx-lab.*` (→ Choreo Lab).

```
Implement §5.1–§5.2 and §5.6. Timeline director with shots (camera, stage, actor tracks, vfx,
sfx, ui, hitstop) and evaluateAt(t) scrubbing; layered 3D parallax stage from painted plates;
speed-line plate swaps; contact shadows; mech scale per §5.2; damage numbers and the 2-stage
HP drain; kill sequence. Port all 24 families to choreography data with a placeholder of
distinct camera + body motion first (VFX comes in V4-06). Keep skip/fast-forward/reduced
motion. Extend tools/vfx-lab into a Choreo Lab with frame-strip export.
```

### V4-06 · Signature VFX library

**Load:** `threejs-aaa-vfx-builder` (all references, **copy `assets/vfx-kit/`**), `ir-battle-director`, `sakurai/references/effects.md`.
**Own:** `js/render/battle-vfx.js` (rewrite), `js/render/battle-particles.js`, `js/render/spectacle.js`, `js/vfx/` (new, from the kit).

```
Re-author VFX for every family in HANDOFF §4.2 following the Six Laws: distinct topology per
family, 3-value palette by damage type (§5.4 table), 5-beat timing, depth-softened contact,
HalfFloat composer + selective bloom, ImpactPostPass (shockwave, impact frame, heat haze),
zero-alloc and seeded. Start with 10 slice families: bolt, repeat, beam, lance, edge, knuckle,
salvo, plasma, singularity, finisher. Remove the paper palette from VFX. Verify with bloom on
and off, motion captures of each, and the budget table. tests/attack-identity.cjs must pass
for the families done.
```

### V4-07 · Acting sprites (cutout rig vs. GLB A/B)

**Load:** `ir-battle-director`, `sakurai/references/motion.md`, `threejs-3d-generator`, `threejs-aaa-graphics-builder`.
**Own:** `js/render/rig2d.js` (new), `assets/rigs/` (new), `assets/glb/` (experiment only).

```
Implement §5.3. Build the 2D cutout rig system (parts, pivots, hierarchy, normal-mapped lit
cards, secondary motion) and rig 3 hero chassis from B-03 part sheets: Alteon, Kaiser, Sylph.
In parallel, generate GLB versions of the same 3 via threejs-3d-generator (image-to-3D from
existing art, auto-rig, toon + outline). Capture both in 3 attacks each and score the Hero row
of the scorecard. Pick the winner with evidence; document in V4_RESULTS.md. Roll out the
winner to the slice roster.
```

### V4-08 · UI Command Deck (parallel OK with V4-05/06 after interfaces are fixed)

**Load:** `threejs-game-ui-designer` (`ui-patterns.md`), `sakurai/references/ui.md`.
**Own:** `css/*.css`, `js/ui/*.js`, `index.html` (markup only), `assets/fonts/` (new, OFL).

```
Implement HANDOFF §9: the Command Deck style, decision-first forecast, kinetic phase banners,
map→battle wipe, attack-name banner, animated dialogue busts (use P-01 expression sets), the
bridge hub with hotspots plus a tab fallback, and the accessibility settings. Keep phone layout
working (e2e phone/tablet). Evidence: every screen at desktop and phone.
```

### V4-09 · Map verbs, shapes and AI

**Load:** `sakurai/references/gameplay.md`, `threejs-gameplay-systems` (`genre-design.md`), `ir-battle-director`.
**Own:** `js/battle/combat.js`, `js/map/tactics.js`, `js/data/mechs.js`, `js/data/expansion.js`, `tests/verbs.cjs` (new).

```
Implement §4.3 and §11.2 (AI). Add shape and verb to weapons; assign per the §4.2 family table
(the data change touches every weapon: keep each chassis' one-line identity, §3 L2). Forecast
shape preview. Collision, water, ledge rules. Enemy telegraphs for charge attacks. AI scoring
for verbs, focus fire, flanking, retreat-to-repair, commander protection. Unit tests for every
verb and edge case; the campaign sim must still complete Normal.
```

### V4-10 · Story rewrite and cold open

**Load:** `ir-story-voice`, `sakurai/references/planning.md` (scenario, intro).
**Own:** `docs/narrative/*`, `js/data/story.js`, the mission scripts in chapter data, `js/ui/dialogue.js`, `tests/campaign.js` (flags).

```
Implement HANDOFF §7. First rewrite the BIBLE/CAST/BEATS/FLAGS docs to the new spine (Acts,
reveals, antagonists, distinct arc engines, set pieces, duel quotes ≥ 40 pairs, endings), then
implement c1–c3 + i1–i2 in data (slice), including the playable cold open and the Brann/Kaiser
awakening set piece, Lucien's first appearance, in-map radio lines, and duel quotes. Line length
limits per §7.7. Update campaign tests for the new flags. Do NOT rewrite later chapters
until M2 passes.
```

### V4-11 · Audio pass

**Load:** `threejs-audio-generator` (`audio-workflows.md`), `sakurai/references/sound.md`.
**Own:** `assets/audio/` (new), `js/render/audio.js` (mixer, manifest loading; synth stays as a fallback).

```
Implement HANDOFF §10 for the slice: music (title, hub, 2 map themes with layers, 1 boss,
rival theme, 3 pilot themes, stingers), SFX banks for the 10 slice families + UI + map,
attack-call voice barks for 4 pilots and Lucien (subtitled). Mixer with buses and ducking.
Sync cues to director shots (sfx events). Offline build must include audio. Measure the total
size and keep the slice audio ≤ 40 MB (OGG/Opus, with an MP3 fallback if needed).
```

### V4-12 · Curve, Ace Objectives and rewards

**Load:** `sakurai/references/gameplay.md` (difficulty, rewards), `docs/difficulty/CURVE.md`.
**Own:** chapter enemy data, `js/data/enemy-deployments.js`, the PI tooling, the results screen UI.

```
Implement §11. Tune c1–c3 to the band using AI, aces, objective pressure and reinforcement
triggers before raw stats. Add Ace Objectives with visible rewards and the opt-in Ace Route.
Show "next unlock" goals on the results screen. Regenerate CURVE.md and pressure.svg. Gate:
§11.4 for slice maps.
```

### V4-13 · Campaign rollout (after M2)

```
Apply V4-03…V4-12 across all 20 maps and 24 families, the rest of the story rewrite, all
remaining assets from ASSET_REQUESTS_V4.md. Level-design rubric review (§6.4) for every map
with notes in docs/levels/<map>.md. Full sim gate, full attack-identity matrix, e2e on all
profiles.
```

### V4-14 · Ship readiness

**Load:** `threejs-qa-release` (`release-checks.md`, `playtest-bot.md`), `sakurai/references/pr.md`.

```
Trailer capture mode (hide UI, a free camera on the map, battle replay with cinematic letterbox),
store screenshot set (show gameplay first: §pr), settings persistence, save migration from V3
saves, a debug-gating review, perf on low-end, the final scorecard, and a release risk report.
```

---

## 14. Do-not list

- Do not ship a new art style for a subset of assets. One direction per layer, enforced by `art-lint`.
- Do not bake UI or gameplay markers into art.
- Do not recolor an effect to make a "new" attack.
- Do not lock the battle camera.
- Do not print text on terrain.
- Do not scale battle art down for map units.
- Do not solve difficulty with raw enemy stats first.
- Do not add a committee scene where a choice under fire would do.
- Do not make claims without motion evidence and numbers.

*End of handoff.*
