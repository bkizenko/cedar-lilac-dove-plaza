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

## A drafted woodworker returns to the same work

On `a2c1c1306810a61ba0360eb57c3681d0bf6de90d`, the existing society-2 resident 2332 entered the known-town raid with Wood locked and borrowed the one stocked spear. After real contact at 577.00 seconds, the harness starts withdrawal through the same executor used by the raid leader. Continue preserves the original resident, mission and borrowed spear. On the base build, the resident returned the spear to owned cache 2771 at 619.30 seconds and began unlocked Food work. The original assignment was gone.

The departure now remembers the current assignment before creating the raid and drawing weapons. The original lock uses the existing saved assignment field. The return consumes that record at a reachable owned cache and uses the normal weapon handoff, which can still wait for nearby danger. New orders and captivity use the existing interruption rules. The raid return defers to guard, escort and prisoner relief duties. Permanent enlisted soldiers do not receive a temporary levy record. A refused mission at the capacity limit cannot draw weapons because the mission must exist first.

The corrected branch starts the return with room for more wood and an observer near a reachable generated grove. Resident 2332 returned one spear to cache 2771 at 616.00 seconds and delivered 49 timber to the same cache at 716.40 seconds. Wood stayed locked. This exercises regular work assignment and cargo delivery with no job command between withdrawal and the receipt. It does not validate the unavailable original two-town village.

Both older `society-live.test.mjs` cases fail identically on untouched `a2c1c13` and the patch. One stops before automatic raid dispatch at line 31. The peace-messenger case fails its earlier hostility expectation at line 35. Those fixtures are unchanged.

The next independent C00 witness is a saved Food specialization or a new duty assigned mid-return. Confirm the same resident keeps the newer assignment while retaining any physical loan until an authorized handoff. Separately trace a real carried raid load through Continue to one delivery at an owned cache. The known group-versus-physical-frontage C01 comparison remains queued. No gate is closed.

## A drafted food specialist keeps the assignment

On `ace53676ad431cf59d322d2458816949a2e8c32a`, the same generated age-2 route dispatched worker 2332 with Wood locked and worker 2333 with specialized Food locked. Both drew the only two spears from society 2. The harness allows real raid contact before triggering withdrawal with the game executor. Strict Continue precedes contact and the walk home. Both spears were physically returned, but 2333 lost the specialist flag at the return to Food work.

The existing call-up record now carries the optional Food specialization through save and reload. A renewed alarm can take over the same assignment. Old records with only a job and lock still load. The same work record is available for ordinary call-up and campaign stand-down. The raid selector and weapon accounting follow their existing rules.

| Actor | Weapon handoff | Civilian delivery |
| --- | --- | --- |
| 2332, Wood | One spear at owned cache 2771, 616.00 s | 43 timber at cache 2771, 716.30 s |
| 2333, specialized Food | One spear at owned cache 2760, 645.80 s | 8 food at cache 2760, 744.00 s |

Both locks survived and the Food specialization remained active after delivery. Stock went from two before dispatch to zero in transit and two after the handoffs. The seed stages job choice and withdrawal timing. Travel, return and both deliveries use normal simulation updates.

The read-only raid cargo review traced native mixed lots from a standing-store raid to a scalar return deposit. Next reproduce that case with a victim stock debit, strict Continue while loaded, and one owned-cache receipt with the same typed quantities. This belongs to save reliability and C05 physical campaign supply. After that, check original ownership of the parcel when a standing-store looter falls, and retain the independent four-to-three C01 first-contact comparison. The original two-town checkpoint and mature Mac review are unavailable. No acceptance gate closes.

## A rival raid returns mixed food to its cache

The version-21 age-2 seed-11 replay uses a generated hall and the normal dispatcher. The harness stages a prior sighting, the original raider at the known hall and a mixed pantry. The game records actual raid contact. Its standing-store AI loads 7.25 fish and 12.75 grain, debiting the defender’s pantry from 108 to 88. The same raider walks home on the generated terrain. Both lots and the mission survive strict Continue on the road.

On `7af20e259a12d5b415ea4b70fe4cd66812b644eb`, actor 2332 reached owned cache 2771 and recorded a 20-food delivery. The scalar deposit went to provisions and cleared the amount without clearing the typed manifest. Strict save validation rejected `!validCarriedFood(u)` immediately after. The physical return now uses the same typed receipt as other cache deliveries. At the 562.70-second handoff, before pantry consumption or spoilage, the cache credits 7.25 fish and 12.75 grain. Cargo and the raid journal each show one 20-food receipt. The same actor carries no residual load or mission through a second strict Continue.

The read-only follow-up ranks two separate cases. First, a levy taking fine goods from a standing market may start a new trip that suspends the original raid and discards the saved job. Test a real gold debit, one owned-cache delivery, finite weapon return and civilian work through Continue. Second, a fallen standing-store looter’s dropped food may preserve its exact lots but give immediate recovery priority to the looter’s society. Compare the victim’s physical recovery with existing marked raid cargo. The C01 frontage comparison stays queued. These are source findings awaiting native reproduction. The mature Mac and original two-town checkpoint remain unavailable. No frozen gate closes.
