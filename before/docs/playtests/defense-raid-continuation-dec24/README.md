# Dec 24 · A hostile bystander at the weapon cache

## Reproduction

On `90827575`, a woodcutter borrowed the sole spear, fought an actual attacking raider on generated terrain, and began returning it once the raider was dead. A rival worker stayed next to the camp without attacking. After strict save and reload, the woodcutter stayed armed and idle through the entire 45-second return window. The original wood assignment was still locked and the spear was still out of stock. The [untouched executor failed both new checks](baseline.log). The direct cache check separately showed that an attacker could keep blocking the handoff even after dropping the attack.

The physical stand-down executor now distinguishes an ordinary unarmed worker from an attacker. Actual attacks, armed rivals, raider parties and explicit combat commitments still block return. The returning resident must still reach a valid store while out of danger and cannot duplicate their gear. This rule applies to any society through the existing executor. It requires no new save fields or player controls.

All [16 focused checks](focused.log) passed. In the controlled fight, resident 4862 returned the sole spear and delivered 28 newly gathered wood while retaining the locked job. The bystander stayed unarmed and alive. The direct check held the weapon while an unarmed hostile had an attack order and released it once that order ended. The other checks covered posted guards, paid early troops, escort duty, new orders, full caches and automatic hunting. Focused lint, [TypeScript, the development build and nine bundle checks](build.log) passed on the same source.

## Native campaign continuation

Seed −1173128550 resumed at second 2,040.20 and ran to 3,275.23 on `8f3f3f9f`, about 5.61× simulation advance over the 220-second headless sampling window. The earlier checkpoint passed its SHA-256 recheck. Population moved from 19 to 16 with three combat losses and two wildlife losses in this segment. The run ended with one working hall and nine recent local deliverers. At the end, there were 288 units of ready nourishment. Expansion still required 23 residents.

Raid report 4316 records an actual clash with society 4 from second 2,930.70. It closed as repelled at 3,065.63. Defender 2930 then delivered one wood near their hall at 3,069.90. The report and receipt link the same resident to combat and subsequent work. They cannot establish that this actor borrowed or returned a weapon. [Native trace](organic.log) · [Raid and receipt](raid-record.json)

After producing the [previous disposable checkpoint](../defense-growth-resume-dec24/README.md), continue it with a fresh output path.

```bash
node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$probe_dir/qualified.json" 220 3350 --resume "$probe_dir/second.json" --partial "$probe_dir/third.json"
```

## Remaining evidence

First, observe two naturally occupied towns through repeated actual attacks and link each defender's saved job, physical weapon return and fresh paid work by actor ID. Next, separate deliveries near the hall from receipts actually credited to that town's own food stock. The controlled reproduction proves one cause of post-raid idleness. The cause on the owner's save is still unverified. C00 remains open and acceptance stays at 37 of 98.
