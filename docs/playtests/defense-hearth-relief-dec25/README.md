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

## The destination hearth is destroyed before cooking

On `7b04a2a6960dd9edb9b971836d3de34b02c30c3d`, a controlled raid on generated seed 345 destroys damaged hearth 4483 through native combat damage. Resident 4191 has already accepted and paid for batch 4484 and has not reached that hearth. The raider takes a real hit and the alarm clears. After strict Continue and the physical spear return, the original game parks the inputs at camp. At 94.1 simulation seconds they are still parked, with zero work and no meal, although finished hearth 4486 is owned and reachable.

The normal paid-work recovery now redirects unworked hearth meals when the original hearth is unavailable. Only a reachable, finished, owned hearth with a free slot can take the same project. A cooked meal must reach an actual drop before credit. In the replay, worker 4191 reaches hearth 4486, finishes the original meal, and deposits four ready meat once at 51.2 seconds. One spear returns to stock, four raw meat and one log are charged once, and strict Continue preserves the final receipt. Without any alternate hearth, the parked load remains physical until its four raw meat spoil. A manual Pause persists until a new explicit Resume. Food already cooking or curing at a lost site still follows the loss rules. The common production executor applies to every society that resumes paid work.

The read-only harvest audit ranked Manual Staff under C00/C09 ahead of the queued uneven C01 strike. A ripe field assigned while Auto is off may lose its node through the alarm and stop after the first delivery. Compare the same Farming resident with and without a real raid and require a second physical field receipt after Continue. Include newer Move or Release and a lost or fallow field. The independent C01 comparison remains four held spears against six riders at the same starting radius with the live bearing measured at impact. The owner's original two-town checkpoint remains unavailable. Acceptance stays 37/98.

### Focused checks on the integrated base

The 18-test comparison passed 14 checks. Four older failures reproduced on untouched `7b04a2a`: the hot-meal fixture never records its second emergency, the unarmed-neighbour fixture observes `move` instead of `hold`, the winter cooks fixture never observes its local alarm, and the rival kitchen fixture observes 72 instead of 36 ready food. None reaches the lost-hearth recovery branch. Keep their assertions and trace the alarm fixtures against current raid admission before treating the failures as either confirmed gameplay bugs or setup drift.

## Renewed horn outside the village radius

The old second-alarm assertion still failed on `0e9cecb8a00c4ec46c8405a89b9904de1a43e477`. At 47.5 seconds on generated seed 345, cook 4191 was walking back with one borrowed spear and already cooked batch 4484. The cook was 71.50 m from camp. A second active raider was visible, connected by land and targeting the cook from 13 m away. Both were outside the ordinary 70 m horn radius, so the local horn said “No enemy in sight” and the cook did not enter a renewed emergency.

The same horn now admits the direct attack for its own village’s returning temporary borrower within the existing outer horn distance. The standard fog, route, protected duty and explicit order rules still apply. The already-paid cook answered attacker 4488 and retained the original spear and meal through strict combat Continue. The raider withdrew after taking damage. At 74.8 seconds the original cook delivered four cooked meat, with one spear back in stock and exactly four raw meat and one log charged. Controls replay the same setup with the attacker hidden or without a direct attack on the borrower. Both leave the cook’s return underway. This change uses the existing player horn with the same automatic defense rules and no new controls or saved fields.

The read-only audit ranks automatic recovery of a farmer’s dropped pulse basket next under C00/C09. The cargo recovery executor may clear the field just restored by stand-down. Replay one automatic two-pulse pickup and physical deposit through Continue, then demand actual delivery of the 38 still standing. The other independent witness remains the unequal C01 charge of six riders against four held spears with live bearing measured at contact. The mature two-town owner checkpoint and Claude-owned market work remain open. Acceptance stays 37/98.
