# The returning trader and the second alarm · December 25

The same [disposable two-town village](../defense-native-dec25/README.md) and [connected retreats](../defense-gate-dec25/README.md) reproduced a fight at the receiving hall. The trader was carrying 24 food home. At 4,975.10 the two sides became hostile. At 4,975.35 the trader targeted resident 3871 and four residents targeted the trader. The first recorded damage between the two sides came at 4,975.85, over 300 metres away. Worker 3302 struck stone carrier 3464. The cause of the initial change in relations remains unconfirmed.

## What changed

Automatic alarms and local threat checks now respect the destination of an active trading visit in every phase. A direct attack on the visitor still permits self-defense, and a third party can still draw the visitor into combat. The rule applies to all societies in ordinary games. Older visits without a destination default to the player. No equipment, materials, artwork, controls or save fields changed. Players should see a trader continue home when a distant dispute breaks out, leaving local workers free to finish their orders.

## Same starting state, same attacks

| Observation | [Before](before.jsonl) | [After](after.jsonl) |
| --- | ---: | ---: |
| Hits by trader 3873 against the host | 6 | 0 |
| Hits by the host against 3873 | 19 | 0 |
| Trader health at 4,989.60 | 1.37 | 48 |
| Delivery of clothing project 5608 by 3539 | 5,019.35 | 5,007.85 |
| Weapons returned across both waves | 6 of 6 | 6 of 6 |

The visitor still defended against raider 5668 at 4,937.35. Both runs retained the distant fight. In the original run a fresh alarm closed the second work observation before the clothing delivery. A separate observer followed the paid order across alarms without crediting it to a closed observation. On the changed build the maker finished 11.5 game seconds sooner and both halls and both waves had a work receipt.

**The recovery check still fails.** No qualifying fresh local load arrived even with 180 additional seconds. The measured batches produced flour and clothing. Neither produced ready food. The replay stops at the fresh-load assertion before reaching its ready-food assertion. See [outcomes](outcomes.txt), [focused checks](checks.txt) and [isolated build and Chrome](build.txt). The four original visitor regressions failed before the change. The follow-up alarm test also covers another resident being attacked.

Next trace 5529 from the carried-material handoff through the next food job and 5631 from reassignment through the next call. Keep existing cargo, newly gathered loads and actual food production separate. C00 remains open for recovery and owner review. No change to live 8126 or the owner's village.

## Repeat

Use a disposable copy of the linked village and Node 22. The optional observer follows the visitor and paid order in that specific scenario. The prior comparison used the same observer on d58b92d1. The evidence files contain selected simulation events.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work --interruption
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-interruption,defense-civilian-alarm,defense-horn,defense-native-orders,post-defense-work,post-defense-towns,defense-work-trace,demobilization-full-cache,raid-exit-gate}.test.mjs
```
