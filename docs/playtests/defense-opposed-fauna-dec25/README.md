# Escape from opposing wildlife charges · December 25

The [previous defense batch](../defense-hunt-orders-dec25/README.md) let injured automatic militia hunters retreat before joining nearby fights. On `cc9c28f`, a 4-HP hunter between two charging mammoths still ran directly through the second mammoth. The selected endpoint was connected, but the leg passed through the animal's position, within its 5.848 m attack reach. A second controlled case limited the crossing to a narrow corridor. Both exits crossed an animal and the hunter still tried to run.

When several animals charge the same wounded automatic hunter, the escape checks their reach along the whole first leg and checks that the unit can walk that leg. If a hunter starts within reach, a sideways step can still get them clear. If all short legs are covered, the hunter can defend in place. The regression tests use a disposable generated world, strict reload, both actual charge orders, and finite spear stock. An accompanying correction uses numeric creature IDs to reverse the older neighbour-counterattack regression. Reversing insertion alone gave JavaScript the same key order.

The change applies across societies using the existing wildlife rules. It uses active charges, reach, walkable space and the existing injury decision. It adds no controls, equipment, visual assets or saved fields. Player-issued orders and the single-animal escape use their established rules.

## Verification

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{fauna,defense-retreat,post-defense-work,defense-cargo,captive-card-native}.test.mjs
```

```text
not ok 2 - a wounded hunter takes a connected flank clear of both opposing charges after Continue
  error: 'crosses a charging mammoth: clearance 0, reach 5.847999999999999, left first true'
not ok 3 - a connected crossing still has no safe retreat when both exits cross charging animals
    'move' !== 'gather'
```

```text
# {"leftFirst":true,"clearance":[9,8.67]}
# {"leftFirst":false,"clearance":[8.67,9]}
ok 25 - a wounded hunter takes a connected flank clear of both opposing charges after Continue
ok 26 - a wounded hunter already within reach of both animals can slip sideways on open ground
ok 27 - a connected crossing still has no safe retreat when both exits cross charging animals
1..43
# tests 43
# pass 43
# fail 0
# skipped 0
```

## Next evidence

1. Replay the original cooking raid on its disposable Mac checkpoint. The all-cause loss check and both towns' weapon and local meal receipts still need the original bytes.
2. If that checkpoint is still unavailable, follow the same loaded person beyond the first safe leg: verify physical arrival at the store, food delivery, any weapon return and a fresh civilian job after the herd disperses. Repeat with a renewed alarm during the return. The crossing regression stops at the retreat decision.

C00 remains open. The 98-gate audit stays at 37/98. No Mac publish, browser run, new frame or simulation timing, or active-save interaction took place in this batch.
