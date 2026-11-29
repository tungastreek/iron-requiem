---
name: ir-art-bible
description: Apply Iron Requiem V4's painted-cinema palette, silhouettes and originality rules when commissioning, importing, or reviewing world, character, battle, map, or title art.
---

# Painted Cinema, Printed Command

1. Paint the world, characters, battle and key art in the saturated, high-contrast language of the original set. Reserve field print for the briefing, dossier and archive.
2. Set the value order in context. Dark scenery supports readable lit subjects. Effects have the hottest local core. Palette order alone cannot recover a blurred silhouette.
3. Keep faction colors distinct. Concord is steel blue and white. Free States are red and black. Halcyon is teal and gold. Ourobor is bio-green and amber. Vael is pearl and violet. Silence is inverted black and magenta.
4. Light the climate. Ashfall uses warm scatter and cool foreground ash. Coast uses cool sky and hard sun rims. Lab uses clean strips, cold steel and isolated warning light. Polar glare, bioluminescence and star rims identify later climates. Keep light direction continuous between planes and actors.
5. Scale line weight to use. Terrain has soft far edges and crisp playable boundaries. Battle frames read in silhouette at 96 px. SD map units use a roughly 3 px dark outline at 256 px and remain distinct at 48 px.
6. Preserve Alteon's falcon wings and visor band, Sylph's tapered fins, and Crawler's articulated body. Use a furnace grille for Kaiser and a closed visor with swept jaw fins for Gigas. Reject recognizable third-party mech silhouettes, V-fin and mono-eye combinations, lion chest plates, and copied marks. Keep unique details consistent across poses.
7. Keep text, watermarks, grids, deployment boxes, hazard marks and other gameplay signals out of bitmap art. Use engine overlays.
8. Run the art lint on changed ship art and review the assets in context. Review silhouette, marker and originality rules by eye. The numerical bounds flag value and color drift.

Use `docs/HANDOFF_V4_ELEVATE.md` §8 and `docs/ASSET_REQUESTS_V4.md` for commissioning. Compare with `assets/units/alteon.png`, `assets/units/sylph.png` and `assets/units/crawler.png`. Treat the pitfalls in `docs/COMMERCIAL_ART_REVIEW.md` and the prior `tests/evidence/` captures as review examples. The numerical bands and invocation live in `tools/art-lint.cjs`.
