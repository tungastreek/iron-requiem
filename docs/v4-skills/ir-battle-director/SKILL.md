---
name: ir-battle-director
description: Author and review the timing, camera, actor tracks, effects, sound, and map consequences of Iron Requiem V4 weapons, finishers, battle transitions and replays.
---

# Battle direction

1. Author every family across body motion, camera, topology, impact, target reaction and sound. Use the corresponding row in `docs/HANDOFF_V4_ELEVATE.md` §4.2. Require measurable differences on four of those six channels between any two families.
2. Use the shot structure in §5. Give standard attacks three or more shots and specials five. Keep locked holds under 0.8 s. Establish the fighters at 40–55% frame height, then use close framing selectively. Bespoke finishers last 3–6 s.
3. Synchronize pose, contact frame and cue. Keep anticipation at 120–500 ms, telegraph at 80–250 ms and tension hold at 50–110 ms. Sustain aftermath for 300–900 ms. Use the type rim, body color and light core from §5.4. Show fire, sparks or smoke after the primary impact.
4. Scale impact stop to damage and criticals. Target 60–180 ms for the recipient and about 60% of that for the attacker. Shorten intermediate stops on multi-hits. Use direction and decay in shake. Apply the §5.4 flash limiter and turn off impact frames/shake in reduced motion.
5. Keep combat resolution authoritative. Skip jumps to result, fast-forward scales presentation, and the Low renderer preserves silhouettes. The 350 ms entrance target and damage/ghost HP priority apply across tiers.
6. Maintain a depth pass shared with the stage, selective bloom and the §5.7 budget. Confirm impact and aftermath in a deterministic frame strip. Audit effect boundaries and camera continuity on the mirrored and support exchanges too.

Use `docs/HANDOFF_V4_ELEVATE.md` §§4–5 as the choreography table and timing source. Current integration points are `js/battle/scene.js`, `js/render/spectacle.js`, `js/render/battle-vfx.js`, `tools/vfx-lab.html` and `tests/attack-identity.cjs`.
