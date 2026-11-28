# Iron Requiem · The Unbroken Chorus

The static browser build is [Iron-Requiem-Web.zip](Iron-Requiem-Web.zip). It contains 112 WebP images and the game runtime with no install or server process required on the host. Extract to a static HTTPS host and serve index.html. The release was tested with a subdirectory URL. The source folder retains its PNGs and offline launcher. Export JSON saves before moving origin.

## Design and verification

Sakurai's short opening, proximity risk, differentiated frames and impact timing guided the campaign and feel. The Three.js Game Director routed the gameplay, graphics, VFX, UI, audio and release passes through the installed project skills. The design brief and encounter plan are in [game progress](game-progress.md). The existing sprite art is retained. Tripo, Gemini and ElevenLabs credentials were unavailable in the probe, so the release uses existing art and original browser synthesis.

- **Story.** Ashfall starts with the breach. The custody of Hal's recording, Lethe testimony, the method of Yuna's rescue and Sera's choices feed later scenes and epilogues. The canonical 20 maps, Earth and Space paths and both endings remain. In Chrome, a real-input Easy run cleared Ashfall on turn four at rank S with no frames lost and made the recording choice. An explicitly staged save verified the resulting Shelter Line briefing and pump road. [Full story playtest](story-browser/REPORT.md)
- **Rules.** The campaign simulation won 114/114 Normal mission starts on seeds 17, 29 and 71. Those are independent mission starts with canonical loadouts across routes and endings. The live rules for all six maneuvers passed EN, action and one-use gates, the first-hit brace, phase expiry, and range-lock consumption. Existing depth, combos, enemies, saves, launch and presentation checks passed. [Simulation results](release-campaign.json)
- **Browser input.** A Chrome 158 session of the extracted build advanced Gigas through ordinary input, used Anchor Stance, checked one-use behavior and committed movement, and toggled threat. A staged late-health enemy attack exercised defeat and actual retry to a clean map. Desktop High at 1440 × 900 and Low touch at 390 × 844 and 844 × 390 passed without page, console or HTTP errors. A separate desktop and portrait battle flow selected two different targets, cleared selection, attacked and returned to the map. The battle fixture moved enemies nearby. [Desktop](release-captures/desktop/advance-and-brace.png) · [Portrait](release-captures/portrait/advance-and-brace.png) · [Landscape](release-captures/phone/advance-and-brace.png) · [Defeat](release-captures/desktop/defeat.png)
- **Combat presentation.** The shared spectral palette now uses strong impact silhouettes, an opaque rim and drifting fragments. The burst stays active while the defender pauses. The existing socketed cast, projectile and cut-in timings remain intact, with a shorter staged destruction sequence. The timeline harness completed all 196 weapons. [Unpaused Chrome battle clip](release-captures/combat/desktop-high-battle.webm) · [Sampled anticipation, travel, impact and decay frames](release-captures/combat/motion-contact-sheet.png)
- **Audio.** The mixer layers 33 cues with six weapon impact timbres, positional hits, frame and terrain movement cues, ambience, and brief music ducking. OfflineAudioContext probes in Chrome covered 14 representative cues and the six weapon families. Three overlapping cues peaked at 0.61 full scale, and stereo placement and mute passed. A separate real-input offline Chrome test moved Alteon from [3,6] to [8,6], fired at the original Crawler at [13,6], and measured output with music muted. [Audio sample reel](release-captures/audio-preview.wav)
- **Package.** The ZIP is 29.5 MB. It was extracted and served from a nested path, with 112 WebP images and no duplicate offline art scripts. SHA-256 is 1c7c6c3491e8aa5df0dedb988ae8fb0c2cce1a033873dcaa0bb40066ceff692e.

## Renderer and visual review

The representative High board made seven Three.js calls for 1,774 triangles, seven geometries and one texture at DPR 1. The battle spark pass used one draw call for 768 triangles and a pool of 384 quads. Desktop Chrome on Apple M1 Max with ANGLE Metal reported approximately 16.67 ms mean frame intervals over the last 120 board and battle frames, matching the 60 Hz baseline. The board canvas had 29–32 luminance bins and sampled edge density of 0.138–0.172 across the three tested windows. Low uses a flat Canvas board and no GPU spark pass. The phone measurements are viewport checks on the same Mac.

The graphics skill scorecard below evaluates the painted tactical genre. Scores use the baseline Ashfall captures and the current browser evidence. A 2 indicates premium stylized work in that category and a 3 indicates showcase quality.

| Category | Before | After | Observation |
|---|---:|---:|---|
| Art direction | 2.5 | 2.5 | Painted war-torn airfield, cockpit interface and separate faction palettes. |
| Hero/player | 2.5 | 2.5 | Gigas armor and cloak silhouette, Alteon’s lighter shape, and existing poses. |
| Enemies | 2 | 2 | Creature and machine silhouettes are distinct. The smaller Low board favors team bars and targeting colors. |
| Rewards/interactables | 2 | 2 | Rank, merits, marked caches and escort routes are readable in context. |
| World/environment | 2 | 2 | City tiles now have raised roof blocks and the board has a lit edge. Terrain still repeats. |
| Materials/textures | 2.5 | 2.5 | Metal, biomass, smoke and runway reflections remain legible after WebP conversion. |
| Lighting/render | 2.5 | 2.5 | Existing painted highlights, faction lighting and new contact shadows. |
| VFX/motion | 2 | 2.5 | Contact shapes read against fire and metal. Impact, sparks and debris run on separate clocks. |
| UI/HUD | 2 | 2 | Named frame actions and clear costs. The action menu temporarily covers part of the board on phones. |
| Performance evidence | 2 | 2.5 | Baseline and release checks, frame intervals and renderer counts under active play. |
| **Mean** | **2.20** | **2.30** | Representative stylized desktop and touch presentation. |

Release verification covers Chrome on macOS, desktop and emulated touch. A continuous browser run through the late campaign, Safari/Firefox/Windows, real handset performance, and headphone or speaker listening across devices remain unverified. The game uses painted sprite composition with a Three.js spark layer during these battles. It has no 3D scene depth pass for those painted assets.
