# What ends an alarm in two Iron Age towns

The [first-winter checks](../first-winter-defense-dec24/recheck.txt) left six failures and two world-clock warnings. This pass changed tests only, on base 1f2a0ed8. The retreat fix from cdd6fb96 is unchanged.

## Why the old scenarios stalled

The [old trace](before.txt) shows attacker 2831 surviving a blow with 2.51 health. At 65 seconds he was still alive, away from the town and idle. The test had created a spearman without a raid objective or a landing to retreat to, then waited for a death. Wounded fighters can survive. In the game an actual sea raid records a retreat and living survivors can travel home while the defenders return to work.

The two-town test now starts fit attackers with real raid orders. The lone worker scenarios use injured attackers who are still above the retreat threshold. The first clash in the renewed-order tests starts farther out so the worker has an actual walk back before reaching the store. Each attacker must take a fresh hit and die or withdraw under the game's own rules. The two-town check also requires the campaign to close. A separate check keeps the alarm active while any invader is still attacking, even if their band has begun to withdraw.

The [construction case](construction-before.txt) had given the village an unarmed, idle civilian as its target. A spearman now attacks the builder. The test checks targeting permission, damage, raid completion, a real spear loan, unchanged progress while returning and completion of the original paid hut without another payment.

Both gate cases now retain the actual clock fields while setting the afternoon period. They reject simulation errors as well as checking position and maximum step size.

## Controlled runs

The towns are constructed for this test. They contain 24 adults and start with 12 spears. Both the manual and Auto runs include two attacks, with a return to work between them. The second wave includes an advance horn. No player stand-down or civilian reassignment is issued in either town. Food receipts count only after a former defender starts a fresh gathering trip and delivers to stores. The actor's original home hall identifies the town.

[All 60 checks passed](final.txt) on f2c73e57. There were no skipped checks or world-clock errors. Both modes recorded the same outcomes.

| Wave | Alarm ended | Everyone stood down | Time to stand down | Food deposited by former defenders |
| --- | ---: | ---: | ---: | ---: |
| First | 2.4 s | 14.0 s | 11.6 s | 40 per town |
| Second | 85.2 s | 96.3 s | 11.1 s | 40 per town |

The raiders took damage and withdrew alive in both waves. All twelve spears returned to stores each time. These times describe the controlled starts. They do not set a deadline for campaigns with longer journeys or renewed danger.

Next, trace the two outstanding land scout supply checks for consumption and loss, then revisit the intermittent dock builder case.

## Reproduction

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{post-defense-towns,post-defense-work,gate-routing,defense-retreat,first-winter-defense,post-defense-construction,post-defense-production,post-defense-reload,raid-balance,raid-fight}.test.mjs
```

No changes to game defaults, autonomous decisions, difficulty, player orders, other societies, controls, materials, visuals or save formats. A player should see the same defended towns resume work as in the previous source. This pass adds evidence for that behavior. No campaign, Lab or browser session was opened. No build was published. The local release remained pinned to 73021bda. Owner review and a naturally grown two-town campaign are still outstanding.
