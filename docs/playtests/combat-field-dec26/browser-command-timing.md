# Dec 26 Browser command and frame timing

The isolated browser harness uses trusted mouse input on the real game canvas. It hit-tests the friendly and rival bodies and picks ground destinations through the live camera. The 1280×720 fixture uses a fresh profile, seed 42, controlled level ground, mixed spears and bows against rider formations at speed 1. The cloud run used software WebGL. The staged renderer reported Medium at pixel ratio 1. It touched no campaign exports.

Order timing starts at the browser's pointer-release timestamp and ends when a listener registered after the engine observes the order on all selected actors. It includes the event queue and handler through that observation. Moving-frame latency ends at the first valid submitted frame with over 1 cm of actor movement sampled inside scene synchronization. FPS counts only completed render calls with draw calls, and game seconds are recorded separately. The 30 fps canvas recordings are for review. Display scan-out and the owner's Mac are outside these measurements.

The earlier `f039497b` release hit-tested and double-clicked eight spears and box-selected ten fighters. Right-click Attack reached all ten in 203.1 ms and Move reached all ten in 89.6 ms. That earlier attempt timed out waiting for Playwright's Attack-button stability check. A separate pass observed the raid warning extending below its panel once and fitting on the next run. The layout assertion remains active in the normal harness.

On staged `28ec29eb`, double-click sometimes missed. In the failing 40-on-40 clip, the two trusted releases were 0.1 ms apart and their handlers ran 676.6 ms apart. The first selected one fighter and the second cleared the selection. The engine used handler time to decide the 350 ms gesture. It now uses the pointer releases, preserving the same time and distance limits. The targeted test reproduces the stall and also checks that releases 351 ms apart stay separate even when processed together.

The original 40-on-40 drag started beneath First steps and gave no selection, so the harness now begins the same rectangle on exposed canvas and drags upward. The regular layout assertion remains active. The recorded comparison used the diagnostic layout option to keep an intermittent warning clip from hiding the independent controls.

| Staged fight | Right-click Attack | Right-click Move | Attack-Move | First moving frame | Submitted FPS | p95 frame gap | Game seconds / measured wall seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 on 10 | 98.4 ms | 84.4 ms | 101.9 ms | 9,423 ms | 0.58 | 5,598 ms | 0.23 / 8.63 |
| 40 on 40 | 150.6 ms | 131.3 ms | 135.2 ms | No movement observed | 0.86 | 3,189 ms | 0.13 / 3.50 |

Both samples applied all three orders to every original fighter after box selection. The 10-on-10 measured six submitted frames and the 40-on-40 measured four, with zero page or simulation errors. Only a fraction of a game second elapsed. These clips show command acceptance and the start of movement in the smaller fight. Full contact, target-hardware performance and a comparable earlier 40-on-40 measurement remain open.

The timed camera and fixture are reproducible with `scripts/combat-browser.mjs` against an isolated release. Use `--size=10` or `--size=40` for a focused run. The script writes WebM and exact frame JSON in the local `.play/battles` directory.

## Follow-up

1. C00 has first priority whenever the original two-town checkpoint can be replayed.
2. For C02, replay an actual resident-facing raid with the horn visible through selection changes. Compare the one-click acknowledgement, restored work and warning geometry at 1280×720. Use the established defense harness for the paid-work trace.
3. Measure repeated order acknowledgement, physics motion and frame tails on the target Mac with the same army sizes at the owner's graphics settings. The current cloud numbers cannot close the 100 ms or 30 FPS gates.
