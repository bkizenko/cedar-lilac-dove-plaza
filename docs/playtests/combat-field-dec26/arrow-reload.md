# Dec 26 Mid-flight arrow reload

A disposable village on generated seed-42 terrain supplied the same nine-meter shot lane in three cases. An archer used the native aimed release. The test spent one arrow, advanced the projectile one tick, then took a strict save with the arrow still in the air. Both the uninterrupted and reloaded branches used the production projectile step.

On unchanged `9676d581`, the clear lane matched. A stone wall stopped the uninterrupted arrow while a reload let it pass through and cost the protected spear 78.32 HP. An aimed shot that hit a friendly for 64.20 HP in uninterrupted play passed that friendly after reload and cost the intended target 97.90 HP.

The saved projectile now includes the IDs of the buildings that could block it at release. A shot that can hit a friendly records its release origin and the minimum friendly-hit distance when that rule supplies one. Reload resolves surviving blocker IDs against the restored buildings. The metadata is optional for older saves. Strict decoding rejects malformed metadata.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/arrow-reload.test.mjs scripts/archery-drill.test.mjs scripts/combat-paid-armor.test.mjs
```

## After the fix

The reloaded shot matched the uninterrupted shot's collision point, elapsed ticks, target HP, friendly HP and quiver in every lane. The wall stopped both shots in one tick after the checkpoint and the friendly intercepted both in three ticks. The clear lane remained a 78.32 HP hit in seven ticks. Legacy-form saves without collision metadata still load, and the decoder rejects an invalid blocker ID.

## Next checks

1. C00 still needs the original mature two-town checkpoint.
2. For C01, check two shots intercepted by a different enemy. Swap the exact paid piece between the intended and actual target. The read-only audit identified the collision-time multiplier in `updateProjectiles` and the later armor absorption in `applyCombatDamage`. Keep both target positions, the launched arrow and the shooter's weapon fixed. Observe the actual collision input, HP loss and wear of the interceptor.
3. Save after launch and then remove the shooter or change the shooter's weapon before interception. The collision branch currently looks up the live shooter to classify an unintended enemy target. Establish the observed behavior before deciding on any change. C02's return-to-post reproduction remains open.
