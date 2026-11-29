# Changelog

## V4 Elevate preview

Changes since the V3 Depth and Spectacle baseline at `04aa41b`.

### Art and interface

- Restored the painted world, portrait and terrain assets across the title, story, bridge and battle presentation. Added desktop and portrait title paintings, a falcon-wing mark and a darker Command Deck treatment.
- Added Ashfall, coastal and lab battle paintings, a Kaiser awakening illustration, and new Kaiser and Gigas pose atlases with socket coordinates. The backdrop loader accepts separate sky, far, mid and floor layers as well as legacy layers and single paintings.
- Added dedicated tactical avatars for Alteon, Gigas, Sylph, Kaiser, the Crawler and the Lancer. Each atlas supports idle, movement, attack and damage frames. Team bases use line patterns alongside color. The map can still draw units with legacy sprites.

### Battle and 3D effects

- Added sampled camera shots, body movement and target reactions for all 23 weapon families, with larger actor framing, windup poses, brief holds, and damage-scaled hitstop. The HUD shows a delayed HP drain. A presentation error now returns control to the map and applies the resolved combat result.
- Expanded the Three.js effects into distinct mesh sequences. Rifles fire narrow tracers, beams carry braided cores, missiles arc in depth, blades leave banked ribbons and a delayed split, plasma leaves molten debris, and gravity wells pull debris inward before release. Final hits in finisher sequences add a layered climax.
- Added socket-following charge effects, impact shockwaves, localized heat haze and gravity lensing, plus depth-softened smoke and ground contact. The renderer uses half-float targets, selective bloom and a smaller effects buffer on compact screens. Reduced motion keeps the 3D silhouettes and suppresses the optical impact effects. Low quality and unsupported hardware use the Canvas effects.
- Updated the Choreo Lab to run the same 3D renderer as live battles. It can scrub the windup through aftermath, compare bloom and Canvas previews, and export a frame strip or an edited effect profile.

### Preview review pass

- Rebuilt the showcase impacts for punch, beam, plasma, slash and Final Kaiser Inferno with flowing additive energy, soft HDR cores, and dark silhouettes. The update adds two-frame impacts, longer smoke and scorch, visible target recoil and squash, and material-specific debris. Special attacks use close-ups and whip-pans. Dash attacks switch to a speed-line plate.
- Added rendered attack-identity checks for coverage, hue, value and bloom. Rifle, vulcan, drill and lightning now use separate impact silhouettes to make light hits easier to tell apart.
- Rebuilt Ashfall's terrain with blended materials, irregular ridges, instanced ruins and trees, animated stormwater and dusk lighting with drifting ash. The map information pane shows the lead unit when idle, hover reveals terrain or unit details, and secret hints glint.
- Added 20 dedicated map avatars, completing the 26-unit opening roster across both starting routes and the recruitment options. Halcyon, Executor and Behemoth use 2×2 art.

### Review 2 pass

- Calmer, slower battles. Each attack is a few held shots joined by hard cuts, with at most one eased move per shot and one smeared whip-pan per special. Camera moves are capped at one screen width and one zoom step per second. Close-ups frame the machine instead of the sky. Shake uses horizontal trauma noise and stays still while the camera moves. Ordinary attacks take about 2 s, specials about 2.5–3 s, and finishers about 5.5 s, with brisk lead-in strikes. Settings add Cinematic battle speed and a Battle camera option (Full, Gentle, Static).
- Map avatars follow form changes. Sylph uses separate robot and fighter sheets (it starts in robot mode), and Alteon Zero and Zero S have their own avatars. A transform plays a squash and a white flash, and the Zero awakening adds a light pillar. A missing form sheet falls back to the base form with a badge.
- Impact effects have small hot cores, interior rays and flow, irregular silhouettes and a hue-preserving tone curve. The knuckle burst is a jagged starburst, beam hits splash, plasma licks outward, the finisher column is bright flame, and missiles chain fireballs.
- The map grid is visible again, with a setting and the G key. Terrain roles have distinct colours, and city blocks are taller. Stormwater stops animating when redraws are slow.
- Weapon families act on the map. Harpoons reel and gravity pulls the target in. Rotary guns suppress movement, plasma and breath scorch the ground, sonar marks, and null fields silence Will-gated weapons. Lightning chains, rails and lances pierce, and missiles splash. Tags appear on the forecast and the weapon list. On the enemy side, only bosses, named pilots and elite, commander or corrupted variants use them.

### Content and verification

- Added the V4 handoff and asset requests, the art, battle, map and story project skills, and import, art audit, map readability and attack identity checks. Wired the V4 art into the web and offline launch paths.
- The opening slice covers Ashfall through The Kaiser Awakens. Full layered stages, additional tactical avatars, the story and cold-open rewrite, external audio and voice, and Ace Objectives remain in development.
