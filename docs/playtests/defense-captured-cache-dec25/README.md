# December 25 · A warehouse changes hands during stand-down

Base `45d4a758235e6d75156893742f798f8a9f3497b2`. This controlled C00 case starts a real paid batch of four cordage, calls the maker to fight a live raider, waits for the immediate threat and alarm to clear, and returns five litres of water and a single borrowed spear. It uses the scoped ownership transaction behind surrender to change only the warehouse, with no people or goods transferred. The authored bank isolates supply access. Strict Continue checks the game save and reapplies that bank in the test.

## Before and after

On the base, the warehouse that received the spear changed hands after stand-down and before the workshop batch unloaded. With zero reachable friendly caches, the reload still credited four cordage by the 17-second observation at game second 129.1. The barracks comparison kept its returning batch with the maker through a capture, as intended.

With the fix, the maker still held the paid batch at second 129.1. At the new friendly warehouse, resident 4191 delivered batch 4473 once at second 131.7. The barracks comparison delivered at 131.3. Both kept one spear, five litres delivered, four fibre spent once, zero cordage for the new warehouse owner, and exactly four cordage for the original village after another strict reload.

The change applies the existing physical-delivery requirement when a defender brings finished workshop goods to any weapon return site. If that site becomes unavailable before the batch is delivered, the actual maker retains it. The same rule serves any society using stand-down. No additional payment, inventory, save field, or control is needed. The ordinary no-cache workshop policy still applies to batches that never went through weapon return.

## Focused verification

Node 22.15.0 ran the following suites on the original base with the patch, then again on integrated parent `7b9ad65f1d9334d11f89a31907e7020ba85facd1`. Both runs produced the same result. Fourteen of sixteen passed, including both captures, both ordinary no-cache controls, the post-raid Auto timber delivery, the standing troop and guard check, and the safe local-update checks.

```sh
NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs \
  --test --test-concurrency=1 \
  scripts/{post-defense-production,production-no-cache,post-defense-reload,local-update-guard}.test.mjs
```

Both existing failures were reproduced with the same state on untouched `45d4a758` using `--test-name-pattern='interrupted while working|new job selected'`. The first reported the same lost workplace and 17.728 seconds of paid work at game second 206.2. The second preserved the food job, lock and one spear but had no qualifying receipt by second 234.7. Neither assertion was changed.

## Release scope

The Mac checkout and disposable cooking checkpoint were unavailable. The 8126 health connection refused from this environment. Build and browser results from the isolated Linux release are recorded in the [task bridge](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8070919849).

## Next C00 cases

1. Trace where the reassigned worker's food trip stalls after strict Continue. This directly affects the owner's requirement for actual civilian output. Use the existing cargo trace from spear return. Compare the raw-meat and sheaf inventory changes with the ordinary delivery journal. If the worker stays loaded at the frontage, compare route arrival with the production unload check before changing the deadline.
2. Separately trace why the interrupted-while-working test loses its hearth by second 206.2. Distinguish actual site loss from a stale workplace link. Both observations above already reproduce without this change.
3. Once the original two-town cooking checkpoint is available, trace a second horn while a disarmed maker still holds a ready meal waiting for friendly supply access. The controlled cordage run proves custody for durable goods.

C00 remains open at 37/98. One read-only specialist checked the scoped handover and update order. A second identified where to trace the food receipt and the two arrival checks. The lead ran verification sequentially. No usage meter was available.
