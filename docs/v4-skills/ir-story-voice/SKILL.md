---
name: ir-story-voice
description: Write and review Iron Requiem V4 mission scenes, in-map radio, rival duels, battle barks and ending flags using the Ashfall mystery and distinct cast voices.
---

# Story voice

1. Lead with a playable Ashfall memory. Ask what the light was before giving the answer. Let crisis and character choice carry exposition.
2. Keep the three reveals ordered. The protagonist called the Aurora Heart and Concord attacked it. Kroll ordered the Lethe cover-up because the Silence had heard. The Gate needs the different voices of the crew the player recruited.
3. Give characters different motives and verbal rhythms. Rei/Rina acts on instinct and owns its cost. Mira is quick and precise until doubt breaks through. Brann takes up space, laughs under strain and makes duty tangible. Lucien needles before showing respect. Ilse speaks in orders until she chooses to testify. Draike's conflict is duty versus loyalty. Kroll sounds persuasive while accepting terrible losses. Aurelion sounds serene and utterly certain. Sera starts as an outsider and chooses a place aboard.
4. Target median lines of at most 14 words in maps and 25 in intermission. Keep intermission scenes to 90 s. Preserve the backlog, skip, line advance and auto paths across new content. Aim for playable choices and radio delivery during action.
5. Give rival encounters a distinct first exchange and honor one-time duel flags. Keep flags compatible with routes, roster state and migrated saves.

Review checklist:

- The scene changes the objective, relationship or understanding.
- A line still sounds like its speaker with the nameplate hidden.
- The tension has a playable or emotional payoff.
- The clue is earlier than the reveal and can survive skipped optional scenes.
- Optional dialogue checks roster and route, and branch flags are exercised in campaign logic.

Use `docs/HANDOFF_V4_ELEVATE.md` §7, `docs/narrative/` and `js/data/story.js`. Pair dialogue changes with the relevant mission and save flag logic.
