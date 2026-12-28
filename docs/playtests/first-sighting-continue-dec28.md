# Dec 28 First sighting, report delivery and raid contact

The replay uses a generated version-21 island, seed 11, age 2, and source `3708016ae65e9b5cc532822d38b45ca7b905c92f`. At a staged world clock of 400 simulation seconds, an existing society-2 resident loads a finite scout pack at its own cache. The harness places that resident 43 metres from society 1’s town hall, outside both sight distances, then walks the same resident into sight and back to an owned cache using native simulation. Unrelated reviews are deferred and the target’s existing residents are posted out of the approach. The test invokes the ordinary raid dispatcher after delivery so the timing and selected pair are reproducible.

| Strict checkpoint | Observed result |
| --- | --- |
| Outside sight | No active landmark for hall 2719 and zero known raid targets. |
| On foot in sight | Scout 2331 had the hall landmark and carried the actual report. The landmark existed by 416.00 seconds. Continue preserved the dated landmark, witness, pack and carried report. Society 2 still had zero known raid targets. |
| Returned to an owned cache | The same resident delivered the hall report at 556.00 seconds. The receipt timestamp and original witness survived Continue. |
| Inbound raid | Mission 2814 kept target hall 2719 and the original residents 2332, 2333 and 2336 through Continue. |
| First physical contact | The journal recorded one departure and one contact, with 194.83 cumulative party metres. Society 2 and society 1 became hostile at contact. The player remained outside the war. Another strict reload preserved the contact and relation. |

The measured route includes the persisted report cargo and the later outbound mission. It stops at first contact. Raid frequency, cargo theft, victory, civilian stand-down and a mature world’s save performance require separate witnesses. There is no change to discovery, trade, combat, controls, artwork or save schema in this batch.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/first-meeting.test.mjs scripts/first-sighting-continue.test.mjs scripts/save-reports.test.mjs scripts/wild-years.test.mjs
```

## Next checks

1. C00 retains priority. The read-only specialist found that a wild raid levy can accept a worker with a locked job, while stock arming and mission creation clear the original job. The existing live society replay reaches contact and return but checks neither the drafted worker’s original assignment nor a fresh delivery. Reproduce with a real armed levy, a strict Continue, a physical weapon receipt and actual civilian cargo before editing the Claude-owned selection seam.
2. Follow an original raider from first actual carried spoils through strict Continue to its owned cache. Check the same actor and food kind in transit, one activity-journal receipt and the corresponding cargo receipt. Keep this distinct from C00’s separate weapon handoff and from already verified trade-cargo recovery.
3. The next independent C01 trial is the first native mounted hit after the fourth spear leaves and before the stored combat group loses cohesion. Its premise is different from the matched collision study already shipped.

The original two-town C00 checkpoint and mature Mac review remain open. Acceptance remains 37/98.
