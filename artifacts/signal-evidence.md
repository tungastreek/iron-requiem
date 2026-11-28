# Iron Requiem · Signal build

[Static web build](Iron-Requiem-Signal-Web.zip) · [Combat audio reel](Iron-Requiem-Combat-Audio.wav) · [Campaign simulation data](signal-campaign.json)

## Implemented

- **Three.js combat.** The battle timeline drives an orthographic mesh layer over painted sprites. Sprite alpha masks write the depth buffer so effect geometry can pass behind actors. Rail gates, missile arcs, blade ribbons, barriers and singularities have distinct motion and shapes. Soft intersections, selective half-resolution bloom and local refraction belong to this layer. The mesh pool is capped at 32. Low graphics, reduced motion and unavailable WebGL2 HDR use Canvas effects.
- **Combat sound.** The game loads an original, locally generated bank of 73 cues. Charge, release and contact voices cover the 23 weapon families. Barrier, armor, miss and knockout use separate cues. Weapon tails and music duck briefly on decisive contact. The reel demonstrates knuckle, rail, blade, missiles, beam, gravity, then barrier, armor, miss and knockout.
- **Menus and avatars.** Ivory type and vermilion accents carry across the title, setup, Halcyon bridge, pause/settings, hangar and archive. Briefings sit above the crew strip, and the combat forecast pairs portraits with the commitment and counterfire risks. New 2×2 expression atlases cover Rei, Rina, Ilse, Brann, Odessa and Seraphyne. Mira’s painted atlas appears in the same presentation.
- **Tactics and timing.** Opening with a stationary Rail or Siege weapon adds 12 accuracy points to attacks against that shooter until its next turn. The cost applies to both sides, including immediate counterfire. Support fire and counters are exempt. Shortened neutral waits give ordinary weapon exchanges a quicker cadence while finishers keep their dedicated timing.

## Skill references applied

- The project’s Three.js Game Director routed the combat, interface, audio and release work. The AAA VFX Builder’s architecture and geometry references informed the depth pass, selective bloom, mesh silhouettes and sequence timing. The Game UI Designer guided portrait framing and command hierarchy.
- Sakurai’s risk-and-reward guidance informed recoil exposure and the pre-commitment forecast. His motion and effects guidance informed the distinct windup and follow-through. Sound references #032 and #165 informed contact priority and strong attacks with short tails. Original foley was generated locally because ElevenLabs credentials were unavailable.

## Verification

| Check | Result |
| --- | --- |
| Source and offline art | Launch, asset manifest and wrapper integrity passed for 134 images. The player avatar cache resolved Rei and Rina independently. |
| Game logic | Combat range, Spirit caps, recoil forecast parity and phase expiry, maneuvers, skill progression, enemy behavior, combinations, finale and save checks passed. |
| Animation and VFX | 196 simulated attack timelines completed. 345 mesh layouts across 23 families were finite and peaked at 19 emitted meshes in this sweep. In an isolated WebGL2 check, eight representative families rendered through the depth, HDR and composite passes without reported shader errors. |
| Audio logic | Sample selection, lane panning, thinning of lower-priority sounds, mute, skip, 3× playback timing and absent-bank fallback passed with a simulated Web Audio clock. |
| Normal difficulty | Three seeds in each of 38 mission/route/ending cases under two automated policies. The simpler policy won 75 of 114 runs. The formation policy won 92 of 114 and won at least once in all 38 cases. |
| Web ZIP | ZIP integrity, 47 HTML dependency paths, 134 WebP paths, and the packaged combat, audio, UI and avatar code matched the checked source. |

Verification followed the requested logic-only scope. The WebGL check used synthetic frames. Browser play, layout review, listening and device performance remain for human playtesting.
