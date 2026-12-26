# Dec 26 Explicit Battle Field retreat

On `797530f5`, an original rider received Attack, then explicit Retreat before contact. He travelled to his assigned home slot and arrived at 3.2 game seconds with 225 HP. The engine immediately replaced the completed order with `attackmove` and “Back into the fight.” In a second controlled fixture, the native rout and rally helpers ran while the rider had an explicit Retreat and an ally still had an active Attack. Rally replaced the intended homeward movement with the ally’s Attack.

The fix preserves an explicit withdrawal through rally. On arrival, an explicit Retreat now leaves a healthy player fighter on Hold, waiting for commands. The same simulated ride home still allows a judged tactical fallback to rejoin the fight. The test also issues a fresh Attack to the fighter who has finished an explicit Retreat.

The native seed-5 lone rider at 60 game seconds is a separate control. With no new order or with explicit Hold he stays at his post, and the verdict stays unresolved. A fresh Attack order led to actual damage at 62.1 game seconds. In an initial lone-rider Retreat trial the rider arrived in the “Leaving the field” state. The healthy early-retreat case isolates the requested-order failure.

Reproduce using Node 22.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/battle-field-retreat.test.mjs
```

Two of the six new cases failed on the base. All six passed with the fix. The additional Battle Field, notices, company-breaking and defense-retreat tests passed 24/25. The previously reproduced nighttime setup check was the single failure.

## Next checks

1. C00 remains first when the original mature two-town cooking checkpoint `.play/return25/continued.json` and the Mac release on port 8126 are accessible.
2. For C01, compare spear line on Hold with a centered Attack and record regular braced contact and direct trample separately. Age, count and starting aim should match the earlier line trials.
3. For C02, test a fighter who reaches home with a pursuer close enough to trigger local self-defense. Verify return to the post after the threat clears and measure command response with the existing 10v10 and 40v40 browser controls.
