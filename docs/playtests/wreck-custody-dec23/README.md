# Destroyed workshop stock · December 23

Base `a1d3ad30ed2f566830adec35c63ffcc189e816a8`. A destroyed workshop and a saved buffer whose building was missing both credited the player with two bone and two cordage on their first stock review. In both cases the previous stock balance was seven bone and nine cordage. The deliberate recycling control returned the same amounts once as expected. [Raw baseline](baseline.log)

Deliberate recycling now settles the live building's stock alongside its construction refund. Destruction and debris clearance retain surviving goods in the existing buffer with their original site ID. An older buffer without a building stays recorded, with no presumed owner or coordinates. A destroyed, missing or foreign buffer cannot count toward the player's garment supply or stop a paid Iron tool order that needs bloom.

## Verification

All nine building-store regressions passed. The broader clothing run reported 10/11 across both files. The worker received the garment and used both hides, but the existing completion flag remained set. [Unchanged main reproduces the same failure](outfit-main-baseline.log) at outfit-village.test.mjs:35. The assertion was preserved. [Raw combined results](regressions.log)

## Design and follow-up

- The warehouse review reads the same ownership evidence for all societies. The existing player action to reclaim a standing workplace returns that workplace's goods. No new control, art, recipe, game setting or save field.
- There is no physical salvage route for these retained goods yet. Fire can still destroy stock under its existing loss rules. Rebuilding creates a new site ID. This patch prevents unintended stock credit and preserves the remainder in the save.
- Next rank a recovery action for a known ruin ahead of orphan migration. Existing loot uses a separate ruin ID and resource list. Recovering workshop goods would need an actual visit and transfer at the known site. Test ruins that retain the source ID and ruins whose debris has already been removed separately.
- The civilization slot-reset path can also leave legacy buffers without a building. Reproduce the path with strict reload in cooperation with Claude and preserve ownership/location when the site still exists. Do not guess either for old orphans.

After applying the patch over `e9a08285`, all [nine storage checks](final-stores.log) and [three Iron tool checks](iron-tools.log) passed. The isolated Node 24 typecheck, scoped lint with zero errors and 24 existing unused-code warnings, development build and [seven bundle checks](smoke.log) passed. No cloud access to the Mac checkout or port 8126. The latest Mac-confirmed release is 2026-12-24T04-16-00-285Z on a1d3ad30. This commit awaits guarded rollout and browser verification. Frozen acceptance remains 37/98.
