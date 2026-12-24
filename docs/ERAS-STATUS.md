# What each age really gives a player

**BLUF:** Iron, Classical and Medieval have many working buildings but hardly any troubles of their own: nothing in them causes the next age. Renaissance, Industrial and Electric are short chains of goods with few uses. Atomic, Information and Solar do not exist. No age had writing. This page says what works, what is thin and what is only a name. It is updated with every finished piece.

Read from the code at main 7e6b258fb, 2026-12-24. "Works" means a player can do it by hand in a normal New game, and it does something. Code tests show that; nobody has yet reached Classical or later in a natural game (`docs/NOW.md`).

## The table

| Age | Buildings that work | Goods and recipes | Units | Methods | Troubles the age itself causes | Only a name, or thin |
|---|---|---|---|---|---|---|
| Iron (2) | bloomery, smithy, saltworks, wheelwright, raised granary, moot hall, weaving hall, dye house (`ages/table.ts`), watermill, stone wall | ore to bloom to iron (`ironMetallurgyRules.ts`), nails, iron tools, swords, salt, lime, dressed stone, blue cloth | hoplite | 14 | Charcoal takes timber (8 logs for 2), but nobody is told and nothing follows from bare hills | Iron farm tools were only a little faster than copper. Swords only, no cheap spears. Tin kept its price. Coin buys goods, never people |
| Classical (3) | baths, theatre, fountain house, mint, schoolhouse, hospital, harbour light, mason's yard, temple, market, aqueduct, canal | lead, silver, leaded bronze, purple cloth, marble | pikeman | 13 | None | Dole is a policy with no memory. Coin cannot be cheapened |
| Medieval (4) | guild hall, fulling mill, monastery, inn, bell tower, great barn, blast forge, armoury, keep, moat, windmill | steel, pitch, rope, sailcloth, broadcloth, glass, books on parchment | cavalry | 13 | None | Mills have no owner or due. No plague, only everyday illness |
| Renaissance (5) | university, inkhouse, ironworks, brickworks | paper, books, ink, saltpetre, powder, coke, pig iron, bricks | arquebusier | 15 | None. Saltpetre takes straw and bone, not manure from the fields | No print. Ink has little use |
| Industrial (6) | colliery, power station; rail as a road surface (`ladder/rail.ts`), steam ships | coal, steam engines, rifles, field guns, wire, dynamos | rifleman, field gun | 10 | Coal is burnt by engines. No smoke, no idle hand workers | No factory. Rail is laid by the player only. Rivals make these goods as store work, without the buildings (`ladder/ladderE.ts`) |
| Electric (7) | machine shop, telegraph office | arc lamps, telegraph sets | none | 5 | Too little power slows everything on the wire (`ladder/power.ts`) | No motors in homes, no fertiliser, no radio |
| Atomic, Information, Solar | none | none | none | 0 | none | `finalAge` stops at 7 (`ladder/ladderE.ts`). These are names in the design only |

Cross-cutting:

- **Every people:** the Iron, Classical and Medieval buildings are built and worked by rivals and by Auto with one planner (`ages/runtime.ts`). Methods spread by practice, copying, captives and trade for all (`methods/`).
- **Writing:** none. Records were clay or knot samples of ten early crafts (`methodRecordRules.ts`) and bound books, which appear with paper or a monastery. A craft whose last master dies is forgotten in every age before that (`methods/lapse.ts`).
- **Always there, in any age:** hunger, crowding illness, fouled water, fire, storms, raids, unrest, daughter towns that break away (`breakaways.ts`, `settlements/`).

## Finished pieces

| Piece | What it solves | What it causes | Where |
|---|---|---|---|
