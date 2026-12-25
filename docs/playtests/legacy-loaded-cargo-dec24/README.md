# Older loaded cargo at the custody limit

Base `26583ef2b9f9e2c3005be2b4e23c368d3be67b01`. An older version-one save could contain an unmarked recovery worker carrying real cordage, in addition to 64 active ownership marks. On Continue, the old behavior accepted the player's Move without room to record the worker's load. After another strict save, Continue and death, the four cordage were missing from the ground. [Baseline reproduction](before.txt).

Continue now restores ownership for existing unmarked bulk returns along with their job reservations. The additional room is bounded by the 12 pre-existing trip slots. No inventory quantity, issued ID, movement order or regular pickup limit changes. The regression checks that all 64 other ownership records survive, an extra foreign pickup waits, and the original four cordage fall once at the worker's location after a real Move and strict reload.

The same rules apply automatically to every society using cargo recovery. There is no new control, art, good or unlock. The trigger is an existing saved return with actual physical cargo. A marked load remains recoverable even if a newer order ends its return. The previous binary can reject or repair a *newly written* snapshot while it contains more than 64 marks. A rollback to that binary should use the protected pre-update checkpoint.

## Follow-ups in priority order

1. Check ordinary unloading after an interrupted return, followed by unrelated cargo before the next custody sweep. Verify neither ownership nor raid provenance follows the old worker into the next load.
2. Replay a legacy return carrying someone else's bulk goods across capture or a change of allegiance. The source society must remain identifiable at the death site while the captivity rules retain control of the person.

C00's natural mature two-town evidence and the isolated M1 performance and release handoff remain in the Mac lane. The Cloud checkout has no live player saves.

## Verification

[21 native checks](regressions.txt) passed for recovery, death custody and wounded defenders on the integrated release-candidate base. [TypeScript](type.txt), [changed-file lint](lint.txt) with two existing warnings, the [hosted build](build.txt) and [23 evaluated chunks](smoke.txt) passed. A read-only specialist reviewed the load and save validators and ranked the adjacent cases. Cloud Node 24 was used. The Mac Node 22 release was unavailable here, port 8126 refused the probe and the browser executable was absent. No new FPS or simulation throughput measurement. Acceptance remains 37/98.
