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

No new browser playthrough, visual scorecard, device benchmarks or listening session was run. The original V4 handoff remains the acceptance bar for the full slice. Dedicated terrain materials and props, the full layered stage and hero rigs, the story/cold open, external audio and voice, and Ace Objectives are still pending.
