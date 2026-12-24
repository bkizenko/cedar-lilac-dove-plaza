# HUD comparison and field recovery on 8126

Release 2026-12-24T15-45-26-631Z was built from 2f69fb73f5ea8c9f4b2b1a18c11063d27837e02d. The previous 2026-12-24T15-14-58-672Z directory remains available for rollback. No personal tab, campaign or Lab storage was opened.

* [Release tests](releaseTests.txt) passed 146 cases including field recovery, trade journeys, civilization themes, the war journal and rollback checks. [Type and save checks](strict.txt) used generated populations of 300, 323 and 1,000.
* [Disposable browser update](switch.txt) kept the 323-person fixture paused through five polls. The old page changed only on Update ready. Clock, terrain and population matched on reload. Time then advanced.
* [Staged preview](preview.txt), [live files and health](activate.txt), [live preview](live.txt). The browser checked all four looks at 1280×720, toggled each dock control, selected a people and generated another. No button or selector overlapped or fell outside the window. The test did not cover every theme or size.

## What changes

Open [the HUD comparison](http://127.0.0.1:8126/?sandbox=hud) separately to compare Glass and metal, Ink on hide, Bare and Season dial. This is a still village with 23 choices of people. The preview uses its own selectors and dock, starts no simulation and left local storage empty in a fresh browser. It adds no campaign button, craft, pigment or building shape. The main interface stays as it was.

All societies use the normal farm recovery rule when a row cannot be reached. The gatherer tries another row and can return a partial harvest if the whole field is blocked. The first travelling trade rules use the existing trader and real goods, with ruler offers based on reports that actually came home. These are normal rules and leave new-game Auto settings alone. The new Peoples table is still in development. See [the earlier nine trade failures](../deals-dec24/README.md), which remain outside this release suite.

Next for Mac is a separate peace and truce journey test. Cloud is handling traffic at narrow gaps and passes. The seven historical hunger losses still need evidence. Owner review is pending.
