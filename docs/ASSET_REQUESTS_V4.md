# IRON REQUIEM: Asset Requests V4 ("Elevate")

Art and audio for [HANDOFF_V4_ELEVATE.md](HANDOFF_V4_ELEVATE.md). Agents generate these with `threejs-image-generator` (Gemini), `threejs-3d-generator` (Tripo) and `threejs-audio-generator` (ElevenLabs) when keys are available. Otherwise a person generates them from these prompts and drops the files into the listed folders. Agents always build the importer and integration, and keep a fallback so the game runs with any subset.

**Binding rules (from `ir-art-bible`):** one painted-cinema style for world/battle/characters, no gameplay markers or UI in art, no text or logos or watermarks, and original designs only: **no V-fin crest on a twin-eyed face, no red mono-eye on a V-fin, no lion-face chest plate, no recognizable franchise silhouettes.**

Reuse the **shared style blocks** from [ASSET_REQUESTS_V2.md §Shared style blocks](ASSET_REQUESTS_V2.md) (`MECHA`, `CHARACTER`, `BACKGROUND`). They describe the painted look V4 restores. Every prompt below says which block to prepend.

---

## Summary and priority

P0 = needed for the vertical slice (c1–c3). P1 = campaign. P2 = polish/marketing.

| ID | Request | Count (slice / full) | Pri | Folder | Used by |
|---|---|---|---|---|---|
| K-01 | Title key art (new, IP-safe) | 1 (+2 alt crops) | P0 | `assets/key/` | V4-02 |
| K-02 | Logotype and mark | 1 sheet | P0 | `assets/key/` | V4-02, V4-08 |
| K-03 | Lookalike redesigns (Kaiser chest, Alteon S head) | 2 units × poses | P0 | `assets/units/` | V4-02 |
| K-04 | Identity restores (Alteon wings, Sylph fins, crawler body) | 3 units × poses | P0 | `assets/units/` | V4-02 |
| **M-01** | **SD map avatars** | 14 / 62 player + ~40 enemy + 8 boss | P0 | `assets/map-units/` | V4-03 |
| M-02 | Terrain materials (carry V3 **L-01**, plus 4 new) | 8 / 18 | P0 | `assets/materials/` | V4-04 |
| M-03 | Map prop kits (carry V3 **L-02**) | 3 / 8 climates | P0 | `assets/props/` | V4-04 |
| M-04 | Map ambient VFX sprites | 1 atlas | P1 | `assets/vfx/` | V4-04 |
| B-01 | Clean battle plates as depth layers (carry V3 **L-03**, **no markers**) | 4 / 11 locations × 4 layers | P0 | `assets/battle_layers/` | V4-05 |
| B-02 | Speed-line plates | 4 / 11 + 3 generic | P0 | `assets/battle_layers/` | V4-05 |
| B-03 | Cutout part sheets for hero chassis | 3 / 12 | P0 | `assets/rigs/` | V4-07 |
| B-04 | VFX element textures (carry V3 **L-04**; procedural first) | 4 atlases | P1 | `assets/vfx/` | V4-06 |
| P-01 | Portrait expression + talk sheets (carry V3 **L-08**, V2 **R-05**) | 6 / 18 pilots + 5 villains | P0 | `assets/portraits/` | V4-08 |
| P-02 | Cut-in busts (carry V2 **R-03**) | 6 / 18 + 5 | P0 | `assets/cutins/` | V4-05 |
| S-01 | Event CGs for reveals and set pieces | 5 / 14 | P0/P1 | `assets/events/` | V4-10 |
| S-02 | Finisher splash art (carry V2 **R-04**) | 3 / 10 | P1 | `assets/events/` | V4-05 |
| U-01 | Fonts (OFL, vendored) | 2 families | P0 | `assets/fonts/` | V4-08 |
| U-02 | Command Deck UI kit (supersedes V3 **L-06**) | 3 sheets | P1 | `assets/ui/` | V4-08 |
| U-03 | Bridge hub scene (carry V3 **L-07**) | 1 + 5 overlays | P1 | `assets/hub/` | V4-08 |
| A-01 | Music | 9 / 18 tracks | P0 | `assets/audio/music/` | V4-11 |
| A-02 | SFX banks | 10 families + UI + map / 24 | P0 | `assets/audio/sfx/` | V4-11 |
| A-03 | Ambience loops | 3 / 8 | P1 | `assets/audio/amb/` | V4-11 |
| A-04 | Voice barks | 5 / 23 speakers | P1 | `assets/audio/voice/` | V4-11 |
| G-01 | GLB hero-mech experiment (A/B only) | 3 | P0 (experiment) | `assets/glb/` | V4-07 |

---

## K-01 Title key art

**Format:** `assets/key/title.png`, 3840 × 2160, plus `title_mobile.png` 1440 × 2560 (a recomposed portrait crop). Keep the left 40 % calm for the logo and menu.

```
[BACKGROUND block] + [MECHA block]
Epic title key art for an original mecha tactics game. In the foreground right, the hero
robot ALTEON stands on a broken ridge at dawn: a slender white-and-teal humanoid frame with
huge FALCON-LIKE SWEPT WINGS of layered blade feathers, a smooth visor face with a single
horizontal teal light band (no crest, no horns, no mono-eye), and a long beam lance held low.
Behind it, ash falls through golden light rising FROM THE GROUND in a vast column (the
mystery light), and a ragged rescue ship (white hull, teal and gold stripes) lifts off.
In the far sky, faint silhouettes of a living bio-mechanical swarm and a pearl-violet alien
ark. Strong value structure: dark foreground, the bright light column as the focal point,
warm gold vs teal palette. The left 40% of the frame is quiet sky for the logo. No text.
```

## K-02 Logotype and mark

**Format:** `assets/key/logo.png` 2400 × 800 transparent, plus `logo_mark.png` 512 × 512. The final wordmark is set by an agent in vector using the U-01 display face. The image model supplies only the **mark** and texture treatment.

```
Emblem for "IRON REQUIEM": a stylized falcon wing made of five blade feathers forming a
circular arc, with a small rising light at the center. Flat, bold, two colors (teal #2fd9ff,
gold #ffb347) on transparent, plus a monochrome white version. No letters.
```

## K-03 / K-04 Redesigns and restores

Same format as the existing `assets/units/<id>.png` and `.json` (pose atlas plus anchors). Prepend the `MECHA` block.
- **kaiser:** replace the lion-face chest with a **geometric furnace grille** (three vertical intake slats with orange glow) and a riveted ram-bar collar. Keep the heavy super-robot proportions.
- **alteon_s:** replace the horned twin-eye head with **a closed visor plus swept-back antenna fins along the jaw**, matching Alteon's falcon family.
- **alteon / sylph / crawler:** the painted originals still exist in `assets/units/` (`alteon.png`, `sylph.png`, `crawler.png`). The field pack only re-pointed usage to `assets/field/*`. Restore usage first; re-generate only if the originals fail art-lint. Identity musts: Alteon falcon wings; Sylph long dorsal fins and narrow manta body; crawler segmented armored centipede body, not a shell.

---

## M-01 SD map avatars (the big one)

**Why:** SRW-style map readability. Units on the map are **super-deformed (SD) avatars**, not shrunken battle art (handoff §6.2).

**Format (per unit):** `assets/map-units/<id>.png` sheet, **cells 256 × 256**, transparent background, **8 cells in one row (2048 × 256)**:

| Cell | Content |
|---|---|
| 0–3 | idle loop (4 frames: subtle bob / vent glow / blink) |
| 4–5 | move (2 frames: lean forward, step or thrust) |
| 6 | attack pose |
| 7 | damaged pose (slumped, sparks drawn on) |

Plus `assets/map-units/<id>.json`:

```json
{ "cell": 256, "frames": { "idle": [0,1,2,3], "move": [4,5], "attack": [6], "hurt": [7] },
  "fps": { "idle": 4, "move": 8 }, "foot": [0.5, 0.92], "flyer": false, "hover": 0,
  "facesLeft": false, "tiles": 1 }
```

- **Flyers:** draw the unit floating with **no** ground shadow. Set `"flyer": true, "hover": 0.18` (the engine draws the shadow).
- **Bosses and ships:** cells 512 × 512, `"tiles": 2`.
- **View:** 3/4 top-down (camera about 35° above), facing right. The engine mirrors for left.
- **Consistency tip:** generate the 8 poses **in one image** as a sprite strip in a single prompt ("eight poses of the same robot side by side, identical design and colors"), then the importer slices and re-centers by alpha bounding box. If the model drifts, generate cell 0 first and use it as the image reference for the rest.

**Prompt (prepend nothing; this style is its own):**

```
SD (super-deformed) chibi mecha game sprite sheet, 8 poses of the SAME robot in one row on
a transparent background, evenly spaced, each pose centered in its own square cell.
Style: chunky cute proportions (head and torso about 45% of height, short stubby legs),
thick clean dark outline, flat cel shading with 3 value bands, bright saturated colors,
small glossy highlights, readable at very small size. View: 3/4 top-down from about 35
degrees above, facing right. Poses left to right: idle 1, idle 2 (slight bob up), idle 3
(vents glow), idle 4 (blink/visor flicker), move lean, move step, attack pose with weapon
forward, damaged slump with sparks. Keep exactly the same design, colors and proportions in
every pose. No ground, no shadow, no text, no UI, no background.
ROBOT: {description}
```

**Per-unit `{description}`:** derive it from each chassis' battle art and `js/data/mechs.js`, **exaggerating the signature feature**. Slice roster first (P0):

| id | `{description}` |
|---|---|
| alteon | `slender white and teal humanoid with HUGE falcon wings of blade feathers, visor face with a teal light band, beam lance` |
| gigas | `bulky cream and red heavy humanoid, oversized fists, round cyan chest core, short thick legs` |
| bastion | `wide grey-blue shield walker with a giant tower shield on one arm and a short cannon` |
| kaiser | `towering black and gold super robot, furnace grille chest with orange glow, ram-bar collar, huge forearms` |
| sylph | `narrow manta-shaped flyer in pale green, long dorsal fins, twin wingtip guns, floating` |
| halcyon | `white rescue ship with teal and gold stripes, blunt prow, twin engines (2x2 tiles, 512 cell)` |
| hound | `crimson lean wolf-like quadruped mecha with a blade tail and shoulder cannon` |
| crawler | `armored ochre centipede bio-machine, many segmented legs, glowing amber joints` |
| lancer | `Concord steel-blue knight frame with a long spear and kite shield` |
| behemoth | `massive Ourobor bio-titan, ridged green-amber carapace, glowing spine (2x2 tiles, 512 cell)` |
| (others) | follow the same pattern, one line, signature feature first |

**Acceptance:** `tests/map-readability.cjs`: black-silhouette recognition at 48 px (a human or agent check against a 9-unit lineup), team-ring contrast, and idle loop with no pop between frames (alpha-bbox jitter ≤ 3 px).

---

## M-02 Terrain materials

Use **V3 L-01** prompts and format verbatim (`assets/materials/<key>.png`, 1024², tileable, top-down, flat light). Add:

| key | Material |
|---|---|
| `forest_floor` | `dense forest floor of moss, roots and fallen needles, dark green and brown` |
| `rubble` | `broken concrete rubble with rebar and dust, mixed sizes` |
| `ash` | `grey volcanic ash ground with faint glowing embers in cracks` |
| `lattice` | `dark space-station lattice grating over deep shadow, thin lit seams` |

Also provide a `<key>_h.png` grayscale height (same size) where possible. The engine derives normals. Slice set: grass, forest_floor, rock, asphalt, rubble, ash, water (procedural shader; no texture needed), concrete.

## M-03 Map prop kits

Use **V3 L-02** prompts and format. V4 adds the rule that **props must read as silhouettes from a 3/4 top-down view at 64 px**. Slice climates: urban (city blocks with windows, cranes, wrecked cars), forest (3 tree types, rocks), ash-plains (ruined towers, tank wrecks, shelters). Optional: low-poly GLB via `threejs-3d-generator` (≤ 1.5k triangles per prop, one 512² atlas texture per climate).

## M-04 Map ambient VFX atlas

`assets/vfx/ambient.png`, 1024², 4×4 grid of 256 cells, white-on-black (additive) or alpha: ash flake, snowflake, spore, ember, spark streak, dust puff, rain streak, bio-glow mote, plus 8 variations. **Prefer procedural** (vfx-kit). Generate only if the procedural version fails the scorecard.

---

## B-01 Clean battle plates as depth layers

Use **V3 L-03** format (`assets/battle_layers/<loc>_{sky,far,mid,floor}.png`, 2560 × 1440, transparent except sky). **V4 rule: absolutely no deployment rectangles, hazard boxes, arrows, numbers or UI shapes.** The current `assets/battle/*.png` were rejected for this. Floors are perspective ground planes with a clear horizontal horizon line at 58 % height. The mid layer contains set pieces (cranes, ruins) as cutouts.

Slice locations: `city`, `ruins` (Ashfall), `sky` (coast escape), `elevator` or `colony` (lab: whichever c3 uses).

```
[BACKGROUND block]
Layer {layer} of a 4-layer parallax battle backdrop for {location}. {layer guidance}.
Wide 16:9, transparent where noted, consistent lighting {time of day}, painterly anime.
Absolutely no rectangles, markers, arrows, grids, text or UI shapes anywhere.
```

## B-02 Speed-line plates

`assets/battle_layers/<loc>_speed_{h,radial}.png`, 2560 × 1440. A motion-blurred version of the location's palette: horizontal streaks (`h`) and radial burst toward the center (`radial`), plus 3 generic plates (`speed_dark`, `speed_light`, `speed_type` grayscale for engine tinting).

```
Anime action speed-line background, {horizontal | radial burst toward center} motion streaks,
derived from the colors of {location palette}, high contrast streaks with soft gaps,
no objects, no characters, no text.
```

## B-03 Cutout part sheets (hero rig)

**Format:** `assets/rigs/<id>.png` (4096 × 4096 max, transparent) plus `assets/rigs/<id>.json` listing parts, pivots and hierarchy:

```json
{ "parts": {
    "torso":   { "rect": [x,y,w,h], "pivot": [px,py], "parent": null,   "z": 0 },
    "head":    { "rect": [...],     "pivot": [...],   "parent": "torso", "z": 1 },
    "arm_u_f": { ... "parent": "torso" }, "arm_l_f": { ... "parent": "arm_u_f" },
    "weapon":  { ... "parent": "arm_l_f" }, "wing_f": { ... }, "wing_b": { ... },
    "leg_u_f": { ... }, "leg_l_f": { ... }, "arm_u_b": { ... }, "leg_u_b": { ... } },
  "normal": "<id>_n.png", "neutral": "<id>_assembled.png" }
```

**How to produce:** generate the assembled hero pose (side view, arms slightly away from the body, legs apart, so the parts don't overlap). Then an agent segments the parts (manual masks or a segmentation tool), fills the hidden overlap areas by in-painting ("extend the armor plate under the shoulder"), and authors the pivots. Normal maps: generate from the image with a depth-estimation step, or paint simple bevel normals.

```
[MECHA block]
Full-body side view of {unit}, T-pose-like action-neutral stance: arms held slightly away
from the body, legs apart, weapon held out to the side, wings spread, so that no limbs
overlap the torso. Even studio lighting, transparent background, no shadow, no text.
```

Slice: alteon, kaiser, sylph. Full: plus gigas, bastion, hound, lancer, behemoth, aurelion frame, kroll's capital frame, and two Vael frames.

## B-04 VFX element textures

Carry **V3 L-04**. **The vfx-kit's procedural atlas is the default** (noise, flowmap, smokePuff, starGlint). Request painted elements only for: slash crescent (3 widths), impact star (4-point and 8-point), debris chunks (metal, bio, crystal), and shockwave ring with chromatic edge, all white on transparent for engine tinting.

---

## P-01 Portrait expression and talk sheets

Carry **V3 L-08 / V2 R-05**. Per speaker: `assets/portraits/<id>_sheet.png`, a 6-cell row of 768 × 768 busts: neutral, determined, angry/shout, grief, smile, shock. Plus a `<id>_talk.png` 3-cell mouth set (closed/half/open) and a 2-cell blink (open/closed) cropped to the face rect given in `<id>_sheet.json`. Same `CHARACTER` block. **Slice speakers:** Rei, Rina, Mira, Gunnar, Brann, Lucien (new rival look: red-black flight jacket, scar through the left eyebrow, white hair tied back), Draike.

## P-02 Cut-in busts

Carry **V2 R-03**. `assets/cutins/<id>.png`, 1920 × 640, a dynamic close-up (cockpit or helmet, wind, light streaks, intense expression), with the face in the right third and a transparent background. Variants: `<id>_shout.png` for finishers.

```
[CHARACTER block]
Dramatic anime cut-in of {pilot}, extreme close-up from the nose up, inside a cockpit lit by
{type color} light, hair whipping, intense {emotion} expression, speed streaks behind,
cinematic, transparent background, face in right third, no text.
```

## S-01 Event CGs

1920 × 1080, `BACKGROUND` + `CHARACTER` blocks. Slice (P0):
1. `ev_coldopen_light`: a child in a ruined hangar looking up at golden light rising from a fissure, a small prototype robot shielding them.
2. `ev_ten_years`: the same hangar, rebuilt and empty, at dawn (transition card).
3. `ev_lucien_spares`: a crimson wolf-mecha's blade tail stopped an inch from Alteon's visor, rain.
4. `ev_kaiser_awakens`: Kaiser rising from the lab floor, furnace chest blazing, technicians fleeing below.
5. `ev_ilse_broadcast`: Ilse at the bridge mic, the crew silent, a red ON AIR light (no readable text).

Full (P1): the Lethe reveal, Sera defects, Gunnar's last stand, Odessa's shot, Draike's cavalry, Kroll's capital frame, the Gate opening, the Silence wearing Hal's voice (abstract: a black silhouette lined with a familiar cap), the final Requiem.

## S-02 Finisher splash art

Carry **V2 R-04** (bespoke finisher key frames used as impact frames and cut cards).

---

## U-01 Fonts

Pick from OFL-licensed families and vendor the WOFF2 files plus the license in `assets/fonts/`. A suggested pairing (agent may substitute, keeping OFL):
- **Display** (attack names, banners): a condensed, angular heavy face, e.g. *Chakra Petch Bold*, *Saira Condensed ExtraBold* or *Oxanium Bold*.
- **UI/body:** *Inter*, *IBM Plex Sans* or *Barlow*.
Check the glyph coverage for any planned localization.

## U-02 Command Deck UI kit

3 sheets (`assets/ui/deck_{frames,buttons,banners}.png`): smoked-glass panels with angular cuts, thin luminous trims (engine-tinted, so draw them white), and a 9-slice layout described in JSON. Prefer CSS and SVG. Request raster only for texture (glass grain, scanline, scratches).

## U-03 Bridge hub

Carry **V3 L-07**: the Halcyon bridge painted scene with 5 hotspot highlight overlays (hangar door, quarters corridor, archive terminal, briefing table, captain's chair).

---

## A-01 Music (ElevenLabs music or human composer)

OGG/Opus 160 kbps plus an MP3 fallback, loop points in `assets/audio/manifest.json` (`loopStart`, `loopEnd` in seconds). Map themes come as **2 stems** (calm, tension) of identical length and tempo for crossfading.

| key | Brief (prompt seed) | Len | Slice |
|---|---|---|---|
| `title` | heroic orchestral rock, soaring brass and electric guitar, hopeful minor-to-major lift, 120 bpm | 2:00 loop | ✓ |
| `hub` | warm, quiet piano, soft synth pads, brushed drums, a feeling of a ship at night | 2:30 loop | ✓ |
| `map_ashfall_{calm,tension}` | driving tactical synth-orchestral, 110 bpm; tension adds taiko and distorted bass | 2:00 | ✓ |
| `map_coast_{calm,tension}` | adventurous strings and guitar, 124 bpm | 2:00 | ✓ |
| `boss_behemoth` | huge, primal, low brass and choir, 96 bpm, heavy percussion | 2:00 | ✓ |
| `rival_lucien` | aggressive rock, sharp guitar riff, synth arpeggio, 150 bpm, menacing then glorious | 1:45 | ✓ |
| `pilot_rei` | hot-blooded anime rock anthem, 160 bpm, instantly hummable lead melody | 1:30 | ✓ |
| `pilot_brann` | big, brassy super-robot march, 140 bpm, joyous | 1:30 | ✓ |
| `pilot_mira` | fast emotional rock, strings plus guitar, 150 bpm | 1:30 | ✓ |
| `sting_{victory,defeat,phase_player,phase_enemy,reinforce}` | 2–6 s stingers | — | ✓ |
| (full) | 3 more map themes, Kroll, Aurelion, Silence (no melody, reversed choir), 3 pilot themes, `requiem_final` (all pilot motifs woven, choir, 6 min) | — | |

Originality: no reference to existing anime songs in prompts. Avoid "in the style of <named composer/series>".

## A-02 SFX banks

WAV 48 kHz for the source, shipped as OGG. Per family: `<family>_windup`, `_release`, `_travel` (loop), `_impact_{1,2,3}`, `_tail`. Prompts start from the §4.2 "sound shape" (e.g. bolt: "crisp electric rifle shot, metallic click, high whine, sharp crack, short tail"). UI: `ui_cursor`, `ui_confirm`, `ui_cancel`, `ui_error`, `ui_banner`. Map: `step_{light,medium,heavy}`, `hover_loop`, `ring_select`, `fog_part`. All with a strong attack and a short, moderate tail (Sakurai `sound.md`).

## A-03 Ambience loops

30–60 s seamless loops: ash wind, night-rain city, coastal wind with gulls, lab hum with alarms, polar wind, hive breathing, space station hum, Vael chorus air.

## A-04 Voice barks (TTS or voice actors)

Per speaker, ≤ 12 lines for V4: 4 attack calls (generic, special, finisher, combo), 3 hit reactions (light, heavy, critical), 2 evade quips, 1 kill line, 1 retreat line, 1 duel opener. Scripts come from V4-10. TTS voice design prompts:

| Speaker | Voice brief |
|---|---|
| Rei | young adult, bright, determined, slight rasp when shouting |
| Rina | young adult, low and steady, explosive when angry |
| Brann | big warm baritone, laughing energy, roars on finishers |
| Mira | quick, clipped, emotional cracks under strain |
| Lucien | cool tenor, amused, cutting, a dangerous whisper before attacks |
| Gunnar / Draike / Kroll / Aurelion / Sera | (V4-10 fills these in) |

Ship OGG mono, −16 LUFS, with subtitles in `story.js`.

---

## G-01 GLB hero-mech experiment

For handoff V4-07 option B only. `threejs-3d-generator`: image-to-3D from `assets/units/{alteon,kaiser,sylph}.png` (plus B-03 neutral poses as better inputs), PBR texture, auto-rig (humanoid; custom for Sylph), smart low-poly to ≤ 25k triangles, export GLB to `assets/glb/<id>.glb`. Record task IDs in `tests/V4_RESULTS.md`. Keep only if it wins the A/B. Otherwise delete the files before the release build.

---

## Delivery checklist (for whoever generates)

1. Files go in the listed folder with the exact key names.
2. Run the importer (`tools/import-assets.cjs`, new in V4-03: slices sheets, writes JSON metadata, updates `assets/manifest.json`) and then `python3 tools/build_offline.py`.
3. Run `node tools/art-lint.cjs` and fix outliers.
4. Open `tools/vfx-lab.html` (Choreo Lab) and the map test scene to eyeball the results in context.
5. Note any prompt changes in `assets/prompts/v4.md`, so the next batch matches.
