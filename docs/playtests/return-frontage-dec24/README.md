# Cargo handoff at a narrow store frontage · December 24

An ordinary carrier already beside a finished town hall could keep walking away with its load. The coarse grid closes the 1.2 m gap, while the actual body fits. The wide entrance search returns no spot, so the normal unload check never runs. In the [baseline](before.log), player and rival carriers each kept eight berries after strict save validation and reload. They reported that they were finding a way off blocked ground.

When the standard route search cannot offer an entrance, an ordinary ground carrier already within reach can hand cargo to its own finished supply building if the actual path from the carrier to the frontage is clear. The ordinary delivery code still checks capacity, item custody and real food receipts. A wall, foreign store, full cache, explicit move, or held emergency or production assignment remains a blocker. The same rule runs for player and rival societies and uses the current save format.

The fixtures use authored flat ground and building footprints. The authored terrain is reapplied after strict reload, which otherwise regenerates the seed's terrain. Each successful return posts exactly one eight-berry receipt and retains the locked food job. The full-cache check leaves the real pottery with the carrier until there is room. The [focused tests](focused.log) also exercise ordinary field deliveries and a separate native long-route river recovery.

The frontage case is one reproducible failure in supply delivery. It has not been established as the cause of the historical hunger losses. The report from the actual hunger cases also has travellers who are still away from a store and residents who spend extended periods on alarm.

1. Continue the two generated hunger cohorts until actual long no-store and shelter episodes are observed. Track stock, physical receipts, and how far the same carriers are from an eligible cache.
2. Review the active-raider termination and demobilization transition with the war and Auto lanes. Preserve the existing strict snapshot tests and follow finite weapon custody through a repeated two-town alarm.

Changed-file lint, TypeScript, the development build and [15 bundle evaluations](bundle.log) passed under Node 24. The final focus run passed 11/11. The [wider check](wide.log) passed 12/15. All three C00 assertions have matching failure states on [unchanged main](defense-base.log): the tests did not reach the intended in-transit weapon save at 70.8 simulated seconds. The war and Auto lanes received those cases on [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8040933532).

Mac publication and separate browser evidence are tracked on [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4). Acceptance remains 37/98.
