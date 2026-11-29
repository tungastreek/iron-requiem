---
name: ir-map-kit
description: Design and review Iron Requiem V4 SD map avatars, terrain materials, overlays, camera views, and tactical encounters for small-scale readability.
---

# Tactical map kit

1. Use M-01 SD sheets with eight frames in a row. Regular cells are 256 px and 2×2 boss cells are 512 px. Keep the feet and center steady within 3 px over the idle cycle. Keep each unit distinct as a solid silhouette at 48 px.
2. Separate affiliation from sprite tint with a base ring, readable when the unit has acted. Contrast the signal at least 4.5:1 against its adjacent backing colors. If terrain varies too much, use a dark backing stroke. Show HP on selection/hover and under the enemy-in-range rule.
3. Draw flyers' shadows separately. Make damage smoke, hover lift and acted desaturation secondary to silhouette and selection.
4. Give terrain material, geometry and prop cues. Keep labels in the terrain readout. Draw the tile grid, movement, threat and shape previews as separate togglable overlays. Use line patterns and color together.
5. Keep map rotation, zoom and targeting consistent across input and quality tiers. Distinguish water and cliffs from flat traversable ground. Bound ambient effects so busy areas leave the movement field legible.
6. Review each encounter against §6.4. Check purpose, footprint, approach choices, the threat tell, squeeze and release, and how players recover from a mistake.

Use `docs/HANDOFF_V4_ELEVATE.md` §6 and `docs/ASSET_REQUESTS_V4.md` M-01 through M-04. Inspect the projected path in `js/map/tactics.js` and `js/render/board3d.js`. Run `tests/map-readability.cjs` and review the 48 px roster lineup manually or from a supplied contact sheet.
