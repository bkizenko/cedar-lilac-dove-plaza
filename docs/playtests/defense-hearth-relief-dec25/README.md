# December 25 · A paid hearth batch through two alarms

Base `0d24bc160a84d00cf3829e9f83caf9b7de7eab7d`. The interrupted-while-working native case previously lost hearth 4472 and its paid cordage project. The original diagnostic runs used a disposable generated world and the production engine's normal updates.

| Observation | Game second | Result |
| --- | ---: | --- |
| Strict save and immediate reload | 23.3 | Hearth 4472 still owned, complete, 180/180 HP. Raider 4474 alive and routed at 0.751/92 HP. |
| First hit on the hearth | 56.0 | The same raider returned to attack. The hearth lost 11.760 HP. |
| Sixteenth hit on the hearth | 72.5 | The hearth reached zero HP and the paid batch correctly became lost. |
| Calamity tick | 196.2 | The tick came after the loss. |

The old test accepted a temporary rout as the end of combat. Its injected spearman had no camp or withdrawal assignment. The trace was sent to Claude's war lane for review of real raiders in that state. [War-lane handoff](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8073175799)

The fixture now gives the attacker a reachable withdrawal destination, requires combat damage and waits for genuine withdrawal or death. It sets the intended calamity delay on the field the simulation actually reads. The regression still demands the same worker, paid batch, output, and one spear. The added case checks a second live alarm during return of the same paid meal, with a strict save and reload during that alarm.

## Renewed alarm and physical custody

The second-alarm test reproduced a separate gameplay issue. After strict Continue and the second raider's withdrawal, the worker held a personal spearman reserve at second 50.4. The cache still held zero spears, and the paid meal had yet to arrive.

The alarm expiry now recognizes an in-progress weapon return as a loan that must still reach the cache. It applies the existing civilian-return eligibility check, which excludes guards, permanent standing service, prisoners and committed missions. A saved alarm can retain its original flags because the pending return is already saved. The fix uses the existing save fields. In the corrected replay, resident 4191 returned the spear to stock and physically delivered all four cooked meat from batch 4473 at second 52.3. The batch paid four raw meat and one log exactly once. The second raider withdrew and the resident gained no reserve gear.

## Verification

All 30 focused tests passed on Node 22.15.0. Coverage includes guards, permanent troops, newer work orders, renewed attacks, destroyed and captured caches, and actual timber, food and cooked-meat deliveries.

```sh
NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs \
  --test --test-concurrency=1 \
  scripts/{post-defense-production,post-defense-work,post-defense-reload,local-update-guard}.test.mjs
```

The original Mac checkout and copied cooking fixture were unavailable. Port 8126 refused connection. See the [task bridge](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8073131148) for isolated release and browser results.

## Remaining evidence

1. Reproduce the original mature two-town cooking report on the disposable Mac fixture. Compare actual ready-food receipts after repeated raids and a naturally changing threat radius.
2. For the war lane, reproduce the no-home rally with a generated land raid or a lost camp. Verify whether a gravely wounded survivor can retarget and whether a fresh alarm protects the workplace. The injected no-home case here establishes the behavior only for that setup.

C00 remains open and the frozen gates remain at 37/98. A read-only specialist checked the attack source and actual retreat path. The lead ran verification sequentially. The usage meter was unavailable.
