# Dec 26 Explicit Retreat and front-line membership

Six matched starts used four spears on Hold against four frontal riders at age 4 and skill 1. In each controlled run, one original spear received the ordinary Fall back command at 1 second. The harness waited for the native march home and sampled the remaining line and the returning fighter. The [natural wound and rout traces](frontage-loss.md) used the same starts and orders through the initial Hold, with no Retreat.

[Raw matched runs](retreat-frontage-pairs.json) record state, positions and damage before and after the change. The six baseline runs on `c80525d9` all lost their physical slots by 1.20 seconds after the ordered departure. The healthy spear walked roughly 42 meters and reached the home post at 6.15–6.70 seconds. In every run, that spear regained a slot in the old formation within 0.15 seconds of arrival, with the nearest rider 42.70–44.08 meters away. One second after arrival, the three front-line spears had new slot targets 6.68–11.80 meters behind them along the line of approach. The withdrawn spear held at home until local contact.

The regression fails on both `c80525d9` and unchanged `bc63bcc8` with “a spear at home cannot refill the line.” The game now removes an ordered fighter from the old formation when the fighter reaches the home post. A surviving company keeps its remaining members. Judged fallback can still rejoin battle, and the existing order tests cover rally and a fresh Attack after arrival.


| Across six ordered withdrawals | Before | After |
| --- | ---: | ---: |
| Spear reclaimed a front-line slot from home | 6 | 0 |
| Four physical slots one second after arrival | 6 | 0 |
| Regular rider blows after the slot collapse | 223 | 193 |
| Braced regular rider blows after collapse | 0 | 11 |
| Direct tramples after collapse | 5 | 1 |
| Spear wins / rider wins / unresolved at 120s | 0 / 5 / 1 | 0 / 4 / 2 |

The first damaging rider swings occurred at the same 5.40–5.80 seconds in both sets. All six fixed runs later recorded a regular braced hit with zero physical slots, using 2.20 seconds of rider recovery instead of 1.10. The fix keeps the rank and strike checks distinct. These six starts include duplicate seeds 2 and 4, and the finish times varied. Treat the hit totals as observations of this case. The natural wound and rout runs still matched the previous recorded rows exactly.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-frontage-loss.mjs --withdraw-control --out=/tmp/hearthwild-withdraw-frontage.json
```

## Focused verification

Node 22.15.0 passed 26 of 27 checks across the retreat, field notices, battle, spacing and formation gating suites. The posted-fighter test failed after answering a blow. A seeded replay reproduced the same failure on unchanged `bc63bcc8` and the fix: after trials with seeds 1 and 2 in that order, the spear was idle 10.37 meters from the post with “Alarm — defending the tribe.” The separate field suite also reproduced the pre-fight night movement assertion on unchanged main. Its unseeded 12-on-12 completion assertion failed on one run. A seeded sequence of fights 1–5 reproduced the same final unresolved fight on both versions at 170 seconds.

## Next checks

1. C00 keeps first priority when the original two-town cooking checkpoint `.play/return25/continued.json` is accessible. The Mac checkout and port 8126 were unavailable from this runner.
2. C01 next compares paid, equipped armor with the same item left in storage, then verifies both outcomes after strict reload. The specialist identified a paid tailoring fixture and a native strike for this comparison. Existing counter evidence creates equipped armor directly.
3. C02 still needs to show the whole home-post response. The native ordered samples can identify local retaliation. The remaining proof is that the fighter returns to the post again after the threat passes.
