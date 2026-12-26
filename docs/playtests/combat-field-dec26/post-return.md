# Dec 26 Armed residents return to an ordered post after a raid

On `56eb7d16`, a posted spearman answered a native sea raid and left a saved Hold in the alarm record. After strict Continue and the raider's withdrawal, the same resident returned the spear to stock and finished 4.03 metres from the post as a civilian. A separate full `Game.step` replay of the arena witness also lost the post, ending 112.04 metres away after the resident resumed civilian activity.

Alarm expiry now respects the saved Hold or Move of someone who was already armed and posted. Sea-raid completion lets that alarm finish restoring the post. Weapons borrowed during an alarm still go through physical stand-down. The change uses the existing saved alarm record.

On generated terrain, the same player-armed resident landed hits in two consecutive raids and walked back to Hold within 0.04 and 0.45 metres of the original post. The first wave included strict Continue with the alarm active. The only spear stayed on the resident, and both raids withdrew. The native-order controls cover automatic hand-in for a responder without a post and a newer explicit order during a raid.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/defense-native-orders.test.mjs scripts/defense-orders-live.test.mjs scripts/defense-horn.test.mjs scripts/defense-retreat.test.mjs
```

Node 22 reported 27 passes, one skipped private-save case and one distant-horn test failure. The same immediate null horn target at 13.2 seconds reproduced on untouched `56eb7d16`. The separate repeat-alarm cooking control passed: resident 4191 returned one spear and delivered four cooked meat from batch 4473 at 52.30 seconds. TypeScript passed. ESLint reported five existing unused imports and no errors in the changed source.

## Remaining checks

1. C00 stays first when the owner's original mature two-town checkpoint is accessible. This raid is a generated test of an armed post.
2. C02 still needs the post response outside a village alarm. A read-only review found that contact-only self-defense uses the normal Attack-Move return and may acquire a passive enemy. Compare that return to a renewed direct hit before changing pursuit rules.
3. The next C01 control is a defender turning or dismounting while an arrow is in flight. The existing cover evidence changes the shooter instead.
