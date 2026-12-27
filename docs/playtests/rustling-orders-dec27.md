# New orders replace a livestock raid

The controlled campaign on `536f572c` starts an actual pen raid using the native town order and physical store-loot approach. A resident borrows a single spear from village stock, approaches the rival pen and leads its living animal. The linked resident and animal survive strict Continue. At this point there are no immediate hostile fighters.

On the base, a newer physical Stand Down, Guard order or Patrol order left the old animal route active on the following native turn. The route took control back from the new order. The same base considered an active cattle raider eligible for routine post-alarm stand-down. These failures are separate from the original owner-reported mature two-town incident.

The existing mission interruption and accepted guard assignment now release only the livestock linked to that resident's cattle raid. The animal is released where it stands, with its original owner and pen. An otherwise active livestock raid is protected during automatic alarm review. Stand Down can still supersede it. The ordinary livestock escort used for herding keeps its separate custody.

The controlled borrower resumes the assigned wood job through Continue, returns the single spear at the hall and makes a new physical timber delivery. The other resident remains on their guard post. Matching guard and patrol controls preserve the weapon, duty and living released animal through Continue.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/rustling-orders.test.mjs
```

One read-only specialist traced the order-precedence and separate ordinary escort paths. The lead reproduced the failures and ran checks sequentially. The same rules apply to all societies on their existing orders and use no new controls or save fields.

## A renewed alarm while leading the animal

On `47ecdb05`, a real hall horn and a strict Continue kept the rustler's attack and the original cow tether together at 2.5 m. Emergency combat consumed the turn before the cattle route could check its 4 m release rule. The same check now runs before emergency combat. At 2.5 m the rustler fights and the living cow stays with its original owner and pen. At 12 m the alarm leaves the rope intact. Both checks preserve the borrowed spear in hand. The lead ran native turns and strict saves. A read-only specialist isolated the ordering and identified the distant response case below.

The contact rule applies to every society by default. It uses the existing proximity to an armed enemy, makes no change to controls or visuals and retains the same save fields. A player sees a threatened fighter drop the rope where they stand before responding.

The next C00 check, after the original owner replay, is whether a horn more than 35 m from a committed rustler should divert that actor while other defenders respond. The existing distant-duty filter omits rustling, so the 12 m control here does not settle that longer response. Next under V01/M3-04, coordinate the store raid's scalar pantry withdrawal and ownership provenance through issue #4. Paid fish and tuber recovery remains open. The original `.play/return25/continued.json` and mature Mac are unavailable. Acceptance stays 37/98.
