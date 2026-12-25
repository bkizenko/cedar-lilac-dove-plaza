# Water, weapon and workshop custody after a raid · December 25

The [water-only recovery](../defense-water-cache-dec25/README.md) showed that a barracks can accept drinking water and a borrowed weapon when the normal store is cut off. This replay starts with a real paid cordage batch and a raid. It restores the same maker with five litres of water, the borrowed spear and the completed workshop batch. An authored channel is reapplied after Continue to keep the usual supply cache disconnected.

On `9cdf8ec` the barracks accepted the water and spear. After Continue, the workshop batch completed using the legacy no-cache grace. Four cordage entered stock or a workshop buffer while the maker still had no route to a proper store. The test allowed 17 game seconds to expose this in native simulation.

Now a finished batch whose carrier physically returns a weapon at a barracks stays with that maker until they reach a supply cache. The requirement is saved on the batch and applies across societies. The separate legacy no-cache tests still cover ordinary production and a captured workshop. This introduces no new cost, resource, planner decision, visual asset or control.

The maker deposited five litres and one spear at game second 114.4. After a second Continue and 17 seconds with the warehouse inaccessible, no cordage had entered stock. The same maker delivered all four units at second 133.3 after a reachable warehouse was opened. The recipe used the original four fibre once.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{post-defense-production,production-no-cache,post-defense-work,post-defense-reload,demobilization-full-cache}.test.mjs
```

```text
not ok 1 - a barracks receives water and a borrowed spear but the same maker still carries the paid output to a real store
    {"phase":"complete","time":131.49999999999682,"reason":"Processed batch delivered; ready for village work"}
    4 !== 0
```

```text
# {"standDownAt":114.39999999999777,"heldUntil":131.39999999999776,"deliveredAt":133.29999999999671,"water":5,"spears":1,"cordage":4,"actorId":4191}
ok 15 - a barracks receives water and a borrowed spear but the same maker still carries the paid output to a real store
ok 35 - a carrier with no reachable cache sets finished goods down after a grace period instead of standing forever
ok 36 - after a site-only handover, the returning maker keeps the goods when no cache is reachable
1..36
# tests 36
# pass 36
# fail 0
```

## Next evidence

1. Run the original cooking-raid replay when its disposable Mac snapshot is available. Both-town receipts and all-cause loss remain open.
2. Check a barred parcel after a later occupation captures its planned warehouse. Verify the original payment and maker survive a store change. Tests for ordinary captured workshop outputs already exist. The untested case combines that capture with the stricter barracks handoff and a full or unreachable replacement store.

C00 remains open, acceptance is 37/98. No Mac release, browser check, frame or throughput sample, or live village access.
