# Wounded hunters under overlapping charges · December 25

The [cooking replay](../defense-cargo-dec25/README.md) found a wounded militia hunter taking another swing before dying. The exact disposable Mac checkpoint is still unavailable in this environment. A read-only specialist identified a separate, reproducible risk in the same mechanic. When a neighbour's charge was processed first, a 4-HP automatic hunter joined that fight before deciding to flee its own charge. On `3bd4a9b` the first mammoth fell from 44 to 42.5 HP during an update in which the hunter also got a retreat order.

The wildlife update now resolves reachable escapes before allowing nearby people to fight back. The regression runs both charge orders after a strict reload. With a route available, the 4-HP hunter can leave without striking either mammoth. The hunter keeps five food, the locked food job and the spear debited from real stock. A hunter with a deliberately blocked connectivity query still strikes back in place. A separately tested explicit prisoner escort keeps the assigned guard and destination after Continue and can defend itself. These controlled checks do not establish the outcome of the original cooking replay.

| Check | Evidence |
| --- | --- |
| Societies and defaults | The same response order applies to all societies in worlds with the existing wildlife rules. |
| Goal and inputs | Leave a reachable fight while injured. Self-defense remains available when no retreat is found. |
| Materials, controls and saves | Existing weapon, cargo and work rules apply. The change adds no materials, appearance, controls or save data. |

## Verification

Node 22.15.0, sequential runs. The baseline targeted the three new tests. The full focused run also covered two alarms during a weapon return, a patrol remaining armed, and civilians resuming deliveries of fresh food and wood.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{fauna,defense-retreat,post-defense-work,defense-cargo,captive-card-native}.test.mjs
```

```text
not ok 1 - a wounded militia hunter escapes before being enlisted as a neighbour in either charge order
  error: |-
    no strikes en route to safety, neighbour first: true
  expected:
    0: 44
    1: 44
  actual:
    0: 42.5
    1: 44
```

```text
ok 24 - a wounded militia hunter escapes before being enlisted as a neighbour in either charge order
ok 25 - a wounded hunter with no connected escape defends itself without losing its load or borrowed spear
ok 26 - a wounded militia member keeps an explicit prisoner escort through Continue and a wildlife attack
ok 34 - a second attack during weapon return keeps one spear in use and the original timber job in Auto
1..40
# tests 40
# pass 40
# fail 0
# skipped 0
# duration_ms 110857.313558
```

The Mac checkout and its local release were unavailable from this run. No browser run or new rendering and simulation timings. No active save was opened.

Next in C00, compare the original cooking sequence from the identical Mac fixture, retaining the all-cause loss, loan and local receipt checks. If the checkpoint remains inaccessible, test a crossing where the first charging animal gives a clear escape direction but a second animal is on that path. The current route choice is based on a single charge. C00 remains open and the owner acceptance count stays at 37/98.
