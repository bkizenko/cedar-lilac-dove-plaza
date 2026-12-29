# Defense recovery after loss of a store · December 25

The [previous native witness](../defense-loaded-hunter-dec25/README.md) followed a wounded hunter to the original hall, then assigned a new job manually. This batch destroyed the hall during the escape and continued with Auto enabled. On `4db0eb6` the hunter already delivered five raw meat to an alternate warehouse and returned the spear at game second 12.2. It then delivered 28 timber to the camp at second 140.3 without an individual order. This is a controlled village, with a wounded hunter and authored loss, and has no mature campaign performance claim.

A separate loaded-water case exposed a stall. The isolated defender still carried five litres and a borrowed spear after 45 seconds following Continue. An owned barracks was reachable and the existing water-delivery rules selected it. The defense return required an ordinary supply cache before it would use those rules. The fix calls ordinary water delivery when the returning defender has no reachable supply cache. It rechecks ownership and actual arrival and lets the normal stand-down finish once the water cargo is empty. It does not credit timber or workshop cargo to a barracks. The test reapplies its authored flood channel after decoding the seeded map. The defender, saved job, water cargo and finite weapon are restored from the snapshot.

This uses the same water and borrowed-weapon rules for all applicable societies. The change adds no resource, control, saved field, strategic rule or visual asset. A loaded defender can finish the job when the ordinary store is cut off but the village still has a reachable water drop and weapon store.

## Verification on Node 22.15.0

The water carrier deposited five litres and returned one spear about 5.5 game seconds after Continue. After the fixture opened an ordinary warehouse, the resident delivered 28 timber under the saved job. No second weapon or water credit appeared.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{defense-retreat,post-defense-work,post-defense-reload,survival-needs,food3}.test.mjs
```

```text
not ok 2 - a stranded defender carries water to the reachable barracks and returns the same spear after Continue
  error: '{"unit":{"t":85.09999999999944,"type":"spearman","militia":true,"hunt":false,"job":"wood","lock":true,"order":"move","demob":true,"x":-6.095843525281653,"z":52.87502241004813,"hp":48,"carry":0,"wood":0,"spears":0,"reason":"Recall: no reachable hearth or store — a crossing or clear route is needed"},"carriedWater":5,"waterDelivered":0}'
```

```text
# {"arrivedAt":45.60000000000038,"water":5,"spears":1,"wood":28,"woodAt":153.0999999999956}
ok 8 - a loaded hunter handles wildlife retreat with Auto after losing the home hall
ok 26 - the barracks cannot receive timber and a blocked carrier recovers when a new store opens
ok 27 - a stranded defender carries water to the reachable barracks and returns the same spear after Continue
1..43
# tests 43
# pass 43
# fail 0
```

## Next evidence

1. Compare the exact original cooking raid when its disposable Mac checkpoint is accessible. Preserve both-town deliveries and all-cause loss bounds.
2. Check a mixed load of drinking water and finished workshop goods with no ordinary cache. Water can follow its own route, while the finished goods and borrowed gear must remain accounted for until valid delivery. The existing timber-only regression and new water-only witness set the boundary.

C00 remains open, and acceptance stays at 37/98. Port 8126 refused the health probe. No Mac publish, browser test, new frame or simulation-throughput measurements, or active village access.

## An unfinished draw after a well changes hands

On `25a78bd90a451897a672b11fb405750b70d7338c`, the generated seed-42 fixture gives worker 3243 a real collection order at finished well 3544. The carrier physically reaches its bank and completes four seconds of filling. The fixture transfers that well alone to hostile team 1 using the community handover operation and runs strict Continue. The original build advanced the empty vessel from 4.0 to 4.1 seconds at the captured well on the first resumed tick. The same problem can occur without a reload because active and paused trips use the same source check.

The existing replan now checks well ownership as new collection orders do. The same worker keeps four seconds of progress, reroutes to owned well 3545, fills and deposits exactly 24 L at an owned drop. A second strict Continue shows no job cargo and no duplicate credit. In the filled control, the handover occurs with 24 L already in the vessel. That carrier still completes a single delivery after Continue. No saved fields, planner, resource rate, visual asset or control changes.

The existing borrowed-spear replay in `scripts/water-work-resume.test.mjs` failed both on untouched `25a78bd` and with the captured-well fix. It returned the spear and filled 24 L, but the water was still in transit after 300 simulated seconds. Rank that C00 delivery stall first. The next C09/V01 witness is an empty carrier when the captured well was the last known reachable source. Verify a pause through Continue and physical recovery once an alternate becomes available. The read-only C01 review found a separate gap between the equal-size first-hit tests, the 5v8 survival cases, and the 12v12 matrix. Compare four held spears against six riders approaching at equal starting radius, with the group bearing measured at impact. The priority C00 mature two-town checkpoint remains unavailable. No frozen gate closes.

## The long water trip after borrowed spear return

The previous failing check stopped after 300 simulated seconds. On `6c81b1fa48461f7cf7e70cb97257dfa72ed8b1eb`, the same generated seed-42 terrain showed the original resident actively walking home with 24 L at that cutoff, more than 160 metres from camp. Extending the native replay with the same game source produced a real delivery. This case was a test cutoff, rather than a reproduced in-game stall.

The replacement witness uses native game steps to walk a roughly 250-metre route over the ridge in each direction. Resident 2490 returns the one stock spear after strict Continue and picks up the original one second of filling progress. The resident fills 24 L at 210.6 simulation seconds, walks at least 20 metres with it, and passes strict Continue again. At 442.1 seconds, the same resident reaches the player camp entrance and deposits all 24 L. A final strict Continue preserves one spear in stock and the single 24 L credit. No gameplay, route, source or save-format changes.

Next isolate a paused empty carrier whose only well is captured. Restore ownership with the scoped handover and check that the ordinary low-stock review resumes the original worker and partial progress. This differs from the existing immediate-alternate and already-filled controls. The separate C01 unequal-force first-impact comparison stays queued. The owner’s mature two-town C00 checkpoint remains unavailable, and no frozen gate closes.

## An empty vessel waits for the village's only well

On `262c405a08453c77e234caf3e21f17ccdcc50451`, worker 3243 reaches finished well 3544 and earns four seconds of filling. The seed-42 fixture keeps generated terrain and isolates that dry well as the only draw candidate. A scoped community handover transfers the well to team 1. After strict Continue, the carrier pauses with zero litres at the saved bank. A second Continue and a normal low-stock review leave the carrier paused without any receipt while the rival still owns the well.

Returning the same well to the village preserves the paused assignment. The next low-stock review resumes the same worker, bank and progress. The carrier delivers 24 L once at 23.2 simulation seconds. A final strict Continue keeps that single credit and clears the water trip. The alternate-well and already-filled controls still establish the other two outcomes of a capture. This replay adds a regression on existing behavior.

The read-only specialist reviewed the adjacent paid kitchen case. Rank the destroyed destination hearth first under C00/C09: the same returning defender has raw meat already paid for and in hand, another compatible hearth is reachable, and the original hearth was destroyed during the alarm. Verify one spear return, one ingredients-and-fuel charge, and one physical meal delivery after Continue. If every hearth is gone, the raw load remains physical until spoilage. Existing tests cover interrupted output, intact kitchens and goods already left at a destroyed hearth. The separate C01 four-spear versus six-rider comparison stays queued for a live bearing check at impact. The owner's mature two-town checkpoint remains unavailable. Acceptance remains 37/98.
