# C00 · When villagers can work or leave after defense

Two people in a fresh Normal campaign borrowed spears at the camp and held them for **1,119 game seconds**. Both eventually returned them automatically. The town failed before it could expand. This leaves two open questions. What delayed the first returns, and why did ready food run out?

## What happened

The [full campaign](study.jsonl) ran on 79542429 with the new step observer. The simulation used Normal, Full Auto, Expansion, speed 128 and the same generation seed as the [earlier study](../expansion-diagnosis-dec24/README.md). No intervention after setup. All times below are game seconds.

- At 545.6 Drereld and Varurond each took one spear. Both were marked as returning in all 11 samples from 618 through 1,643. Each returned one spear at hall 3450 at 1,664.7. Drereld retained the wood job lock and delivered the interrupted batch of four cooked fish at 1,665.3. The loan duration includes combat. These samples cannot establish whether the route, store access or danger delayed handoff.
- All 13 loans had matching returns. Seven were followed by a new local gathering delivery (three wood, two stone, two food). Another call cut off six observations before that evidence arrived. The interrupted fish batch counts separately. The five loans at wave counter 3 all produced new local deliveries.
- At 5,021 the hall had 20 residents, 28 beds and zero free volunteers. It needed 23 residents. At 5,124 it had two free adults, but 33 beds lifted the target to 27. Neither sample showed a land wait. No observed public step reached the population target.
- The village peaked at 20 in periodic samples. The last 15 recorded deaths were from hunger. The campaign ended at 6,288. This observation alone cannot attribute the food shortage to the earlier weapon loans or to the construction queues below.

## What kept people busy

On f3a441cb the periodic reports also identify one primary reason per resident below the threshold. The free list comes from the game's actual volunteer selection. One person may have several commitments. A queue excludes a volunteer even while they are gathering. It does not imply continuous construction or an invalid assignment.

| Run and time | Residents / target | Build order | Other queued builders | Free |
| --- | ---: | ---: | ---: | ---: |
| [Second fresh game](early.jsonl), 1,438 | 16 / 23 | 0 | 9 | 0 |
| Second game, 1,745 | 17 / 23 | 4 | 7 | 0 |
| Second game, 2,052 | 17 / 23 | 0 | 7 | 2 |
| [Dec 24 checkpoint](resume.jsonl), 7,155 | 21 / 27 | 6 | 11 | 0 |
| Checkpoint, 7,258 | 21 / 27 | 0 | 13 | 2 |
| Checkpoint, 7,633 | 21 / 27 | 0 | 12 | 5 |

The second game returned all nine weapons. Eight loans led to a fresh local delivery. Varurond returned a camp spear in 4.3 seconds this time. The original delay did not recur. The resumed game retains pre-fix history and timers. It is useful for observing commitments, with no claim about new petition timing. At load the five queued sites were a watchtower, two farms and two palisades.

## Measurement and repeat

The observer compares eligibility after each public step above the housing threshold and records changes in resident IDs, reasons, pending land requests, cost issues and waits. It records when a hall drops below target. Shorter changes inside a step can be missed. The roughly 100-second summaries now include the same crew breakdown even below target. The first study predates that extra periodic field. [26 checks passed](checks.txt), including brief eligibility, independent halls, exile timing, paid and paused work, and unchanged game state. The JSON lines contain synthetic simulation events and summaries only. Every recorded crew partition was checked against its hall count.

Run with Node 22.15 in the repository. Use a new temporary directory. Fresh games can diverge. The last command uses the original disposable Dec 24 checkpoint when available locally. Each study returned exit 2 because it missed the two-town target.

```sh
export NODE_OPTIONS=--experimental-strip-types
G=$(mktemp -d)
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-grow,expansion-focus,settlements-volunteers,defense-work-trace}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$G/qualified.json" 390 9000 --partial "$G/first.json"
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$G/second-qualified.json" 115 2150 --partial "$G/second.json"
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$G/older-qualified.json" 65 7630 --resume .play/expand25/segment.json
```

## Review and next work

The study observes the player's ordinary settlements. It explicitly enables automation in a disposable world. A plain new game, rival behavior, resource costs, visuals, controls and save format are unchanged. There is no new panel or layout change at 1280×720. Boris will see the same game on 8126. No release, browser interaction or live save access was needed.

Next, capture store reach, cargo and nearby danger during slow returns, alongside food-worker availability and deliveries as reserves fall. Check whether unfinished building assignments persist through the shortage. Protect player orders and paid work. Keep C00 open until a fresh game has at least 24 people and two occupied halls, each with two local adults and a resident delivery in the last 180 seconds, then verify their defense and recovery.
