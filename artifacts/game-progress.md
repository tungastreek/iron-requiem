# Iron Requiem release progress

## Design brief

The Halcyon holds evacuation routes while its crew decides who gets heard and who can use that testimony. Preserve the painted sprite battles, the Earth and Space campaign branches, and compatibility with V3 saves. Build on the existing 20 maps and 11 machine classes.

## Core loop

Inspect the threat and terrain, move a frame into position, then choose a shot, signature maneuver, protection order or service action. The forecast exposes the risk before commitment. Securing the map earns funds and mission ranks, opens new crew perspectives, and gives the player a chance to fit new skills before the next deployment. Defeat restarts the current map, with assistance offered by the existing difficulty rules.

## Encounter plan

Ashfall starts with a live evacuation call and pairs the two starter frames with different resource decisions: use Alteon's energy to synchronize the core or wait for an opportunity to brace Gigas after advancing. Shelter Line switches the objective from elimination to clearing a path for two civilian carriers. The Earth and Space routes return to the opening decisions through later testimony and the finale.

## Implementation and evidence

- Preserve the existing hand-painted backgrounds, sprites and tactical perspective. External credential probe returned missing for Tripo, Gemini and ElevenLabs. No generation jobs were submitted.
- Capture baseline desktop battle and board before the combat and terrain pass.
- Verify desktop High, portrait and landscape touch Low, actual opening and retry, route progression, and the combat timings in the packaged build.

## Release handoff

The release archive, browser captures, story route check, and rules evidence are complete. See [final evidence](final-evidence.md) for the tested build and remaining coverage.

## Signal build

Completed the direct Three.js combat layer, original combat cue bank, menu styling and six pilot expression atlases. Stationary Rail and Siege openers now expose the shooter, and the forecast represents that exposure. The [Signal web ZIP](Iron-Requiem-Signal-Web.zip) supersedes the earlier archives for publishing. See [Signal evidence](signal-evidence.md) for the verified game logic and the human playtest scope.

## V4 preview review

The review pass targets punch, beam, plasma, slash and Final Kaiser Inferno, Ashfall's diorama, and every c1–c3 avatar. The six approved sprites, paintings and tactical rules remain the art and gameplay baseline. Evidence and the scope of the next slice gate are in [V4 results](../tests/V4_RESULTS.md).
