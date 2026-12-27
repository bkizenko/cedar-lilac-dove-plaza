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

## Home defense while the animal is far from the threat

On `1e31430f`, both the native horn and automatic alarm diverted the resident leading the cow toward an intruder 58.1 m away. The shared duty check now recognizes the living animal and its reciprocal custody. On the same disposable Continue, the home guard engaged and the rustler advanced 3.46 m toward home in both cases. The cow retained 60 HP and its original owner, and no spear came back into stock during the alarm. The 2.5 m and 12 m controls still let the rustler engage a nearby threat.

The existing distant-duty rule applies to all societies through shared automatic defense. No new controls, visuals or saved fields are needed. At home, the guard answers the alarm while the resident farther away keeps leading the animal.

## Civilian work after completed raid cargo and equipment return

On `16bc383a`, Call to Arms recorded a worker's locked wood assignment. The march erased it. Following Continue with 60 meat in hand, the worker delivered the meat and returned one borrowed spear at the hall, then lost the job. The raid now carries the existing saved assignment through its march. After automatic return, the worker delivers 28 timber under the same lock with Auto off. A nearby permanent guard stays posted. A paid early-age spear recruit in a separate run delivers 60 meat and remains enlisted. A newer Guard or Patrol still replaces the raid and discards the old return assignment.

No new controls, visuals or saved fields are used. Shared campaign completion restores the job of a returning borrower without restarting voluntary pauses in paid projects. The player can leave the same resident to finish the raid and return to assigned work.

## A renewed horn while the raider still carries meat

On `a33b5e31`, a new intruder 2.5 m away drew a loaded raider into defense before the first stand-down turn. The hall horn and locked wood job survived strict Continue. After contact and the fixture ending the threat, alarm expiry turned the spear into personal reserve equipment. It now recognizes the existing campaign return and sends the finite loan to the cache. The resident keeps all 60 meat and the spear during contact, then delivers the meat, returns the spear once and delivers 29 timber with Auto off in the native replay. The ordinary quiet return and paid recruit remain covered.

The existing alarm, active-duty exclusions and saved return flags apply across societies. A returning borrower can fight when needed and the village recovers the same weapon once it is safe. This changes no control, visual asset or save field.

## Finite raids after the standing-order integration

On `29d29480`, the new standing order erased the flag that keeps a borrowed spear due back at the cache. The quiet and renewed-horn returns both failed. Town Raid and explicit loot now use their finite return path. An ordinary Attack on a building still stays active through Continue and yields to a newer Move. In a load with the affected Town Raid marker, the original actor delivers 60 meat, returns one spear and delivers 28 timber under the saved lock. The repair reads the existing goal marker. A saved generic Attack and an old loot order without a distinct goal are left on their saved assignment.

No new control, asset or save field is used. The finite physical return remains shared. At the hall, the player sees a villager put the equipment back and get to work after bringing the load home.

## A newer civilian job on the first loaded return turn

On `328c5bb8`, the first strict Continue after picking up 60 meat restored a pending campaign return. Stone refused the loaded villager. Hunt was accepted but cleared the order to return the borrowed spear. The civilian order now begins the existing stand-down path before storing the new job. Wood, Stone and Hunt keep the same meat delivery and weapon return. The Wood case also produces a new timber delivery with Auto off. Hunt keeps its hunt-only assignment after the handoff.

The eligibility check uses the existing mission, custody and standing-service rules. It requires an actual homeward load and does not replace ongoing campaigns or explicit standing attacks. It uses current controls, art and save fields. The player can give the next job while the villager is bringing the goods home.

The original `.play/return25/continued.json` remains the first C00 witness when available. The read-only specialist identified two C01 and C00 controls for the new long spears. Check why trained early-age recruits are skipped while borrowers get the reach bonus, and verify reach returns to normal immediately after a borrower returns the weapon. Under V01/M3-04, verify the stale plunder tag on a later civilian delivery after releasing or penning a live cow. The scalar store-raid withdrawal remains a separate Claude issue. Paid fish and tuber recovery and mature Mac play remain open. Acceptance stays 37/98.
