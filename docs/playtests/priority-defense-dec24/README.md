# C00 · Changing the village priority during combat

On c1a868c0, selecting Food first during an alarm erased an individual woodcutting order. The worker survived, returned the borrowed spear, then [stood idle without a job](lost.txt) at 16.5 seconds in manual mode. The same village priority respected the assignment when no alarm was active.

In f6d48c1b the priority command checks the job the defender actually left behind. An individual assignment survives. An unlocked defender can still change priorities, and the player can replace the saved assignment with a new job or release it to Auto during the fight. No weapon is handed back early.

## What happened in the replay

In [two controlled games](pair.txt) the same worker faced a real raiding actor and had to land a hit before the attacker withdrew or died. With a direct order the woodcutter physically returned the spear, resumed the locked job at 16.5 seconds and delivered 28 wood by 98.1 seconds. With an explicit switch to Auto and Food first, the defender returned the one spear and delivered about 40 berries by 137.6 seconds. No wood was delivered in that branch.

## Earlier failures

Three of [six older failures](../coast24-dec24/prior.log) still reproduced [before this change](base.txt). Paused crafting, alarm visibility and both finite camp raids already passed. Two remaining checks required killing a wounded opponent, including one within a second. The cases now exercise actual sea raid orders and require fresh damage plus death or empty-handed retreat. In the loaded case the worker starts at a real store entrance, borrows exactly one spear, retains five timber during the fight and deposits exactly five afterward. Auto remains off so another assignment cannot obscure the tally.

The remaining priority test and [a separate older check](locks.txt) assumed Food first clears direct jobs even at peace. That conflicts with the current lock check in labor.ts. The individual assignment now stays until deliberately released via Auto in both tests. The timber switch lets part of the workforce finish current trips, checks node capacity and requires real timber delivery. The distant forest test still requires a two and two split on the initial wood assignment.

[77 checks](suite.txt) passed, including all 13 in priority-defense, plus [the individual hunter check](hunter.txt). Only the matching case from game.test.mjs ran.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{priority-defense,post-defense-work,post-defense-towns,post-defense-reload,post-defense-construction,post-defense-production,frontier-defense,food-guard-starvation,autonomy-orders}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 --test-name-pattern='village priorities' scripts/game.test.mjs
```

[Typecheck and builds](gates.txt) passed. The [hosted build](production.txt) loaded 13 chunks and the [local build](local.txt) loaded seven. [Isolated Chrome at 1280 by 720](browser.txt) opened a fresh hosted build, saved and continued with matching seed, population and production periods and zero page or simulation errors. Combat was exercised in simulation tests.

## Design and limits

This change applies to the existing player village priority command. The player can see a returning defender continue the individually assigned job. Other societies do not receive player village priorities. No new planner, art, material, panel, button, setting or save field. Auto stays off by default in New game. No acceptance credit pending Boris’s review. The pinned Mac release, campaign and Lab were left alone.

Next, check the [two-town witness](../defense-raid-continuation-dec24/README.md) for which store actually receives each delivery. Repeated raids in two naturally grown towns remain open.
