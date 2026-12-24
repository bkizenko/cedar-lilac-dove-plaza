# Roads and construction on 8126

Release 2026-12-24T16-35-13-958Z from 3f1ca84f82e95fe45246919a4cfc367a6cf379d0. Subsequent commits through c5bc5c3 changed study automation and the roadmap only. The prior 2026-12-24T16-16-32-478Z release remains available for rollback. No owner's screen, village or Lab save was opened.

* [120 release tests](releaseTests.txt) passed including blocked posts for player and rival builders, short cart routes, drawn roads, combat orders, peace envoys and reloads. [Type and strict saves](strict.txt) passed for disposable 300, 323 and 1,000 person worlds. [Bundle](stage.txt) loaded eight chunks.
* [Update test](switch.txt) kept a generated paused village at 323 people through four polls. Only Update ready switched the page. Clock, terrain and population matched before resuming. [Activation](activate.txt) checked health, HTML, entry and 152 retained scripts and styles.
* [Staging](preview.txt) and [live](live.txt) Chrome checks at 1280×720 opened the [build sandbox](http://127.0.0.1:8126/?sandbox=build) in disposable sessions. Clicked two points, confirmed an 11 m road for six stone and two logs, switched to Coast, enabled Build at once and reset. No errors, local storage keys or IndexedDB databases. Drawing tools and Settings stayed within the viewport and separate.

## Gameplay and review

In a regular village the Road tool lives under Defense when roads are available. Crews lay stone roads with existing material costs. The separate sandbox offers quick experiments without loading a village. No new campaign toggle or change to starting Auto. A failed approach releases the builder and pauses further assignments to that site for both sides. The first pause lasts 60 simulation seconds. Further failures increase it to at most 600. This addresses a reported 34 of 69 people stuck at one post. The original hunger study has not been rerun here.

The release also includes ranks and group targeting, short cart journeys and the envoy rules. New diplomatic controls still await integration. Owner review and wider hunger and congestion evidence remain open. Next for Mac is bestOffers for goods and then achievements. No acceptance gate count changed.
