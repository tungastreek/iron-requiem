# V4 Elevate implementation record

This preview starts the opening vertical slice covering Ashfall through The Kaiser Awakens and the two intervening missions. The campaign still runs past the slice.

## In the preview

- **Art reset.** World art, portraits and terrain use the original painted assets again. The falcon-wing title has separate desktop and mobile paintings and a vector mark. Kaiser and Gigas have new pose atlases. The Kaiser awakening illustration uses the new furnace chest. New Ashfall, coastal and lab combat backdrops have clear floors. The new backgrounds are single plates. The loader also accepts the V4 four-layer format.
- **Battle direction.** Twenty-three weapon families have authored camera, body and reaction tracks. The opening set adds distinct holds and reactions, with larger battle framing, damage-scaled hitstop, a delayed HP drain and type-based effect colors. The Choreo Lab can scrub the same tracks and export frame strips. Painted actors and the Three.js effects layer still share the existing compositor.
- **Tactical map.** Six dedicated SD atlas strips provide four idle poses, two move poses, an attack pose and a damaged pose. Team rings use both color and line patterns. The map keeps a playable sprite fallback for the remaining roster.
- **Project skills.** The art, battle, map and story skills are staged under [docs/v4-skills](../docs/v4-skills/README.md) because the managed workspace marks `.agents` read-only. The art audit and map readability checks are available from the command line.

## Verification scope

The launch path, reach/Spirit and recoil regressions, finale logic, deterministic meshes and 196 simulated attacks passed. The attack identity check measured ten slice sequences across six logic channels and found a minimum separation of four channels. This check measures sampled tracks and effect signatures. It still needs human motion and audio review.

The map check measured the six imported sheets and their team rings. The remaining opening-roster sheets are listed as missing by the strict check. The dimmed player ring measured 5.57:1 against its backing. The Ashfall backdrop measured a .224 value span against the current .24 art-audit threshold, so the art gate remains open.

The original V4 handoff remains the acceptance bar for the full slice. Dedicated terrain materials and props, the full layered stage and hero rigs, the story and cold open, external audio and voice, and Ace Objectives are still pending.

## 3D combat VFX

- The mesh regression sampled 460 layouts across all 23 weapon families, with 23 distinct shape sequences. The opening-slice test measured a minimum separation of five of its six logic channels.
- Chrome played all ten opening-slice effects in the Choreo Lab from windup to aftermath. The [frame comparison](evidence/v4/signature-vfx-motion.jpg) covers four phases and compares the impact with bloom disabled and with Canvas. The isolated WebGL regression checks visible output, depth masks, sprite texture resizing and the compact tier.
- The busiest sampled lab frame used 20 effect meshes and 26 draw calls including the depth and composite passes. The [compact reduced-motion sample](evidence/v4/compact-reduced-motion.jpg) used 13 effect meshes and 19 total calls. Idle frames skipped the effects render. Desktop Chrome reported a 16.94 ms mean frame interval across the live test. The phone viewport used desktop emulation, so physical-device performance remains unmeasured.
- Chrome cleared the targeting, forecast, battle and return-to-map flow on desktop High and emulated phone Low. The [desktop battle recording](evidence/v4/desktop-high-battle.webm) shows the live combat route. A fresh extraction of the preview ZIP resolved a map attack and recovered from an injected presentation failure.

## Preview review follow-up

The showcase impacts use a dark backing and a separately blended energy body and core. The Ashfall board and roster pass preserve the original tactical grid and the six approved avatars.

| Attack | Pixels above 1.05 HDR at contact +32 ms | Lit width at contact +110 ms | Pixels gained with bloom at contact +58 ms |
| --- | ---: | ---: | ---: |
| Punch | 2.32% | 28.75% | 8.22% |
| Beam | 2.19% | 31.25% | 6.61% |
| Plasma | 3.05% | 19.06% | 6.92% |
| Slash | 2.16% | 26.25% | 5.20% |
| Final Kaiser Inferno climax | 5.60% | 67.19% | 16.97% |

Measurements use a 320 × 180 sample of the 1280 × 720 battle view in desktop Chrome. Bloom gain counts pixels that gain at least ten points in any 8-bit color channel. Rifle, vulcan, drill and lightning span 8.75%, 10.31%, 10.94% and 11.25% at the same +110 ms sample. Run the rendered coverage, position, hue and value checks with `node tests/attack-identity.cjs --rendered http://localhost:8000/`.

- [Impact contact sheet](evidence/v4-review/signature-vfx-motion.jpg) shows the comparison with bloom off and Canvas. [Choreo Lab playback](evidence/v4-review/vfx-playback.webm) and [live showcase exchanges](evidence/v4-review/live-signature-exchanges.webm) cover the timing and show the mirrored Gigas counter.
- [Ashfall](evidence/v4/ashfall-diorama.jpg) renders 70,403 triangles in 13 calls on Chrome desktop High. All 180 tile centers mapped back to their correct tactical coordinates. The animated stormwater is outside the playable grid.
- [The roster](evidence/v4/opening-avatar-roster.png) has 26 dedicated avatars. The strict check found zero missing art entries and a minimum team-base contrast of 5.57:1. Chrome loaded every atlas over HTTP and from the offline launcher.
- Art lint still reports nine flags in 141 assets, including the Ashfall battle plate. All 26 avatar sheets pass. Layered battle plates, title lettering, and the remaining narrative, audio and gameplay work stay on the slice gate.
