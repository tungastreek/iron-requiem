# Iron Requiem · Field Manual revamp

[Web release ZIP](Iron-Requiem-Revamp-Web.zip) · 35.7 MB · 128 WebP files. The archive passed an integrity check and its JavaScript, CSS and entry point match the workspace. All referenced launch scripts, styles and images are present. SHA-256 is 352c986d43a8f34ad83f041a7f72e48aefec246935d59bb14003e0eaa6a12146.

## What changed

- **Art.** Sixteen new images cover the title, Halcyon bridge, four battle environments, nine machines and Mira’s portrait sheet. Opening and late game frames have newly authored silhouettes and poses. Remaining illustrations use the new ink treatment. The tactical map was redrawn with separate chart symbols for service pads, cover, settlements, ridges, debris and the hive. Interface colors and type follow the illustrated field manual theme. [Asset paths and prompts](../assets/field/ART-DIRECTION.md)
- **Spectacle.** The 23 effect families have individual anticipation, release, contact and decay timing. Rail penetrators, missile salvos, blade arcs, tethers, plasma, gravity wells, shield facets and resonance pillars use their own shapes rather than a shared burst. Weapon name, attack type and power drive variation. Charge, launch and contact cues use matching Web Audio voices, and the score has a new arrangement. Reduced motion keeps contact legible while suppressing shake and faster overlays as appropriate.
- **Weapon reach.** Mobile rifles normally reach three tiles and their stationary reach normally caps at four. Sidearms reach two. Siege and rail weapons use stationary bands with close blind spots. The longest reach is seven and mobile reach caps at four, including class bonuses. Targeting, counterattacks, threat display and the weapon panel follow the same range rules.
- **Spirits and pressure.** Focus goes from 15 to 24 SP and from +30 hit/evasion to +12 accuracy and +10 evasion points. Each pilot can cast one Spirit per turn. Strike and Alert cost more, Valor adds 55% damage, Iron Wall cuts damage by 40%, and normal SP regeneration is slower. Enemy AI values counterfire risk and exposes reckless advances more often. Lethe’s Shadow stages its reserves in marked lanes. After Ixion falls, Halcyon replenishes surviving frames once. Aurelion’s prism can be bypassed with resonance or gravity, or interrupted by Shock.
- **Skills.** Eleven classes now have 33 doctrines and 357 total class and personal skill options. Ranks 1–2 allow cross-training, rank 3 commits one doctrine per frame class, and capstones require deeds. Conditional bonuses reward the strongest applicable opening. A full Aurora Core hit can refund EN or build adjacent allies’ Will, while other paths trade away stationary damage for movement, or focus on support and counterfire. V3 save migration refunds original spent PP and preserves campaign progress.

## Logic verification

- Focus changes were checked against actual rolls and the Spirit lock was checked before and after a player phase. Weapon checks include rifle movement reach, rail blind spots, bracing, and the longest legal bands. Maneuver, deployment, support, combo, enemy, and save regression checks passed.
- Both normal and true ending route graphs resolve, and the finale checks confirmed a single post-Herald supply event, Aurelion’s spawn and Shock interrupting the prism.
- The animation harness ran **196 weapon timelines** against a neutral drawing surface. The simulated Web Audio graph scheduled charge, release, impact, miss and guard for all **23 weapon families**. Asset verification checked **128 image files** and their byte-matching offline wrappers. [Timeline results](revamp-vfx/animations.json)
- Visual layout, device rendering and a human listening pass are outside this logic-only verification.

## Campaign simulations

Three seeded Normal runs per mission, route and ending configuration, using two automated approaches. Each simulation starts a mission with a prepared roster, levels and upgrades. The formation policy evaluates counterfire, adjacent recovery, range bands and preserving vital frames. It also spends Spirit and frame moves when they help its plan. These are independent scenario runs.

| Normal approach | Wins | Starts |
|---|---:|---:|
| Prior campaign policy | 76 | 114 |
| Formation policy | 94 | 114 |

Every one of the **38 Normal mission, route and ending configurations** had a win across the two approaches and three seeds. Losses and turn caps still occurred. Aurelion is the longest and least consistent late fight in these fixtures. [Prior policy data](revamp-normal-legacy.json) · [Formation policy data](revamp-normal-formation.json)

The seed-17 formation runs won **33/38 on Easy** and **29/38 on Hard**. [Easy data](revamp-easy.json) · [Hard data](revamp-hard.json)
