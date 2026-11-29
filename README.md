# Iron Requiem · The Unbroken Chorus

Open **index.html** from this folder, or double-click **Play Iron Requiem.bat** on Windows. It runs in a browser with local assets, an original procedural score, and positional combat sound. Keep the whole folder together. Click once to enable audio.

Start a new campaign to follow Mira’s recording from Ashfall to the finale. What you decide about the recording, the Lethe testimony, and the survivors you bring aboard shapes later dialogue and the epilogue. Existing saves in the same folder still load through Continue or Load Game. Use System to save to one of three manual slots or export a JSON backup before switching folders or browsers.

- **New Game** opens full-size portrait and frame selection screens. Compare Alteon and Alteon Gigas, then choose your opening loadout.
- **The Shelter Line**, right after Ashfall, pits the squad against Ourobor and a Concord robot detachment. Later forces include Free States salvage fighters, Vael knights and living machines, and the Silence. Ourobor types have illustrated portraits for conversations, the map panel, and battle HUD.
- **Frame Archive** shows machines and weapon animations. The expansion adds eight playable pilots and 23 enemy designs, plus three modifier variants. Four combination attacks are available to specific pilot pairs. The Sortie tab shows deployment capacity and lets you prioritize recruited auxiliaries.
- There are **20 mission definitions** across both routes, including 17 missions on the normal route through either branch and 18 with the true finale. Maps span 15 sizes, from 16 × 11 to 24 × 16. The map header shows the current size.
- Settings offer Auto, High and Low graphics, animation speed, music and effects, and automatic counterattacks. The map has zoom and touch movement confirmation. Enemy attacks offer Counter, Evade, Defend and any available Support Defend response.

## Field Manual revamp

- The new art direction includes 16 original illustrations and pose sheets, a tactical chart with distinct terrain symbols, and a matching interface. The frame archive opens attack previews.
- Weapons show their stationary and mobile reach separately. Sidearms cover the close band, rifles cover the middle, and rail and siege weapons require a stationary firing position.
- Each pilot can use one Spirit per turn. Focus costs 24 SP and grants +12 accuracy and +10 evasion points. Stronger guarantees and emergency defenses draw more of the pilot's sortie budget.
- Every class can cross-train at ranks 1–2. A rank 3 choice commits the frame to a doctrine, and capstones require field deeds. Old save ranks refund the PP actually spent so you can rebuild your squad.
- Combat uses weapon-specific charge, launch, contact and aftermath effects. A matching local audio cue system and a new arrangement of the score follow the same timings.

## Signal build

- The title, Halcyon bridge, hangar, archive, settings and combat forecast share an ivory, ink and vermilion interface. Six new painted expression sheets supply pilot selection, dialogue and compact avatars. Mira's illustrated sheet joins them in the same portrait treatment.
- On supported High graphics, Three.js draws weapon geometry over the painted battle stage. Rail gates, blade sweeps, missile trails, barriers and gravity wells use depth-aware meshes, selective bloom and localized refraction. Low graphics and reduced motion use lighter effects.
- Combat adds 73 original sound cues across 23 weapon families and shared outcomes. Contact sounds briefly lower weapon tails and music so hits, guards and knockouts read clearly. Hear six weapons and the four shared outcomes in the [combat audio reel](artifacts/Iron-Requiem-Combat-Audio.wav).
- Opening with a stationary Rail or Siege weapon gives enemies +12 points of accuracy against the shooter until their next turn. The forecast includes the immediate counterfire risk. Ordinary exchanges resolve faster between the windup and the result.

## Campaign systems

- **Six frame maneuvers** are available once per mission. Alteon charges its barrier-piercing core, Gigas braces after advancing, Interceptors burn extra fuel for movement, Snipers lock their next shot, Bulwarks cover nearby allies, and Engineers clear faults and restore energy. Select a frame twice to see its commands without moving.
- **11 machine classes** each have three five-tier paths. Rank 3 commits the frame to a doctrine and rank 5 asks you to choose its capstone. Each pilot also has a personal discipline.
- Support Attack and Support Defend use per-phase charges. Combination attacks require shared Will, EN, positioning and a pilot bond. Earn mission ranks and Merits to refit the Halcyon.
- Choose Easy, Normal, Hard or Requiem at campaign setup. Easy and Normal offer assisted retries after two defeats. V1–V3 saves migrate when loaded. V1 and V2 skills refund their points plus 10%, rounded up. V3 skills refund their original purchases.
- High graphics uses a raised, perspective terrain board and GPU combat effects. Low uses the flat board and lighter effects. The combat forecast sits beside or below the map so another enemy can be selected while it is open.
- Use the **Halcyon bridge** to reach briefing, quarters, hangar, engineering, archive and systems. Open the [VFX Lab](tools/vfx-lab.html) to inspect and edit the effect profiles.

## Art and offline play

The original sprite files used charcoal mattes. The offline image scripts allow the importer to read pixels even when opening the game from disk. Painted sprites and backdrops share a canvas in battle. Missing painted art uses the procedural art fallback. The `assets/` folder contains the art, exact generation prompts, optional alignment metadata, and generated offline scripts.

See the [Field Manual art briefs](assets/field/ART-DIRECTION.md) and [ART_PROMPTS.md](ART_PROMPTS.md) for the pose layouts and anchor format. After changing art, run `python3 tools/build_offline.py` to rebuild the image scripts and manifest.

## Verification

Earlier releases recorded [campaign results](tests/CAMPAIGN_REPORT.md), [balance notes](tests/BALANCE.md), and [browser acceptance](tests/BROWSER_QA.md). Recorded checks cover sprite transparency and offline asset bytes, deployment and routes, combat and support systems, save migration, and simulated animation timelines. The [V3 results](tests/V3_RESULTS.md) cover campaign simulations, desktop and touch-size browser checks, and remaining balance targets. The [pressure chart](docs/difficulty/CURVE.md) can be regenerated with `node tools/pressure.cjs`.

## Publish the web build

Unzip [Iron-Requiem-Signal-Web.zip](artifacts/Iron-Requiem-Signal-Web.zip) into a static host directory and serve it over HTTPS. All game URLs are relative, so it can live in a subdirectory. The ZIP excludes duplicate offline files and uses WebP art. Keep the source folder intact if you prefer opening `index.html` directly from disk.

To rebuild the ZIP, install the WebP command-line tools and run `python3 tools/build_web.py Iron-Requiem-Web.zip`. To preview an extracted build, run `python3 -m http.server 8000` from that folder and open `http://localhost:8000`. Browser saves are tied to the page's origin. Export save JSON before changing domains.

See the [Signal verification](artifacts/signal-evidence.md) and the [Field Manual verification](artifacts/revamp-evidence.md) for combat rules, save migration, attack timelines and campaign simulation evidence.

## Roadmap

**V4 Elevate is in progress.** The opening slice adds the falcon-wing title, Command Deck styling, dedicated tactical avatars, and distinct Three.js effects for 23 weapon families. Open `index.html` to play the current source or serve the [V4 preview ZIP](artifacts/Iron-Requiem-Elevate-Preview.zip). See the [V3-to-V4 changelog](CHANGELOG.md) and the [V4 implementation record](tests/V4_RESULTS.md).

[docs/HANDOFF_COMMERCIAL.md](docs/HANDOFF_COMMERCIAL.md) audits the game against a commercial bar and contains self-contained task prompts for agents. [docs/ASSET_REQUESTS_V2.md](docs/ASSET_REQUESTS_V2.md) lists the art, music, sound and voice still to be generated. [docs/HANDOFF_V3_DEPTH_AND_SPECTACLE.md](docs/HANDOFF_V3_DEPTH_AND_SPECTACLE.md) redesigns difficulty, skills and presentation (machine classes, cooperation, progression, map diorama, VFX, UI), with art in [docs/ASSET_REQUESTS_V3.md](docs/ASSET_REQUESTS_V3.md). **Current plan:** [docs/HANDOFF_V4_ELEVATE.md](docs/HANDOFF_V4_ELEVATE.md) rebuilds attack identity and battle cinema, adds SD map avatars on a painted diorama, redesigns the story, resets the art direction, and adds sound and a difficulty curve that rises then levels off. It uses the vendored `sakurai` and `threejs-*` skills in `.agents/skills/`. Art and audio requests are in [docs/ASSET_REQUESTS_V4.md](docs/ASSET_REQUESTS_V4.md). Short skill-driven task prompts for the VFX, map event, art, audio and 3D passes are in [docs/HANDOFF_V4_VFX_ART_PROMPTS.md](docs/HANDOFF_V4_VFX_ART_PROMPTS.md).
