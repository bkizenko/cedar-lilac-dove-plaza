# Dec 26 Two causes for matched spear and rider timeouts

The production Battle Field reproduced the original matched seeds 1 and 10 byte-for-byte for their existing row fields on `9d805679`. The new trace measures the living rosters, HP, movement, current orders, nearest enemy, target and retreat destination. Each trial ran in its own seeded process with twelve fighters per side.

| Seed | Baseline observation | After the fix |
| --- | --- | --- |
| 1 | Last hit at 23.10s. Two rallied riders and eight spears held about 73 m apart with no targets. | The same 180s unresolved outcome and identical trace. |
| 10 | Last hit at 43.60s. Eight riders remained. One rival at about 1% HP stopped 2.56 m from his rout waypoint and stayed there from the 75s sample through the cap. | Native player verdict at 69.45s. The rival counted as fled alive. Both sides kept the same hits, deaths and captures. |

At 90s on the unchanged base, a deliberate new player Attack-Move resumed damage in both seeds. Seed 1 added 26 hit events and still timed out with nine fighters. Seed 10 added 23 and still timed out with nine fighters. A fresh order can restart contact, while the badly wounded repeat rout needs its own completion rule.

On an open field, when a badly wounded rival who already rallied reaches his second rout refuge with no close enemy, the field counts that retreat through the existing fled ledger. Healthy fighters and explicit withdrawals keep their existing verdict eligibility. The isolated fixture checks living HP and prisoner state as well as the verdict. Campaign routing, pursuit distance, controls and damage use the existing rules.

[Selected raw trace samples](matched-stalls-trace.json) contain unchanged-base and fixed observations plus the two renewed-command controls. The harness can emit every 15-second sample and the verdict tick. For example, replay seed 10 from the repository root.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --trial '["spearman","cavalry",10,"rival","both-assault",null,false,null,null,true,"observe"]'
```

## Next checks

1. C00 remains first when the original mature two-town checkpoint is accessible.
2. After a rally like seed 1, measure whether a deliberate new Attack gives each eligible original rider a target promptly, then compare its time and any second retreat. C02's own before/after browser evidence remains separate.
3. Verify discipline in a matched campaign replay. Battle Field uses a distinct fear scale, and the latest campaign rout cap needs a native campaign witness.
