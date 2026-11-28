# Campaign browser check

Chrome on macOS, 1440 × 900, served over loopback HTTP. Playwright sent ordinary browser clicks and menu actions. The movement planner read the board and combat forecasts to choose tiles and weapons. It did not modify combat or campaign state during the Ashfall run.

- **New Game to Ashfall.** Selected Rina, Alteon Gigas, and Easy. The game opened on Pell’s breach report with the runway illustration. Skip led to the mission briefing and playable map. Set Low graphics, animation off, and auto-counter using the tactical settings. [Opening capture](01-ashfall-breach.png)
- **Ashfall victory.** Held west through the first two turns, met the Halcyon and Bastion reinforcements on turn three, and cleared both enemy waves on turn four. The result showed rank S, 10 kills, and zero frames lost. [Victory capture](02-ashfall-victory.png)
- **Recording custody.** Continued from the result through the real debrief. Both choices appeared. Selecting Anika displayed Mira’s reply, saved `kestrel_custody: shelters`, and advanced to chapter i1. Opened its Sortie page, launched the briefing, and clicked the pump road choice. The script then tried to press Skip after the briefing had already closed, so the live-run check stops at that selection. [Choice capture](03-recording-choice.png)
- **Shelter Line map, save fixture.** Imported a valid post-Ashfall save and repeated the real Sortie, dialogue choice, and Begin actions. Both escort carriers appeared. The selected carrier path turned south from (6, 5) to (6, 6), then followed the marked row to the gate at (13, 6). [Escort capture](04-shelter-pump-route-fixture.png)

Neither run recorded a JavaScript page exception. The browser run did not play past Shelter Line deployment. Separate rules simulations covered both campaign routes and endings.
