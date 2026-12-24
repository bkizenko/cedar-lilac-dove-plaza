# What each age really gives a player

**BLUF:** Iron, Classical and Medieval have many working buildings but hardly any troubles of their own: nothing in them causes the next age. Renaissance, Industrial and Electric are short chains of goods with few uses. Atomic, Information and Solar do not exist. No age had writing until the pieces below. This page says what works, what is thin and what is only a name. It is updated with every finished piece.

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
- **Writing:** none before the pieces below. Records were clay or knot samples of ten early crafts (`methodRecordRules.ts`) and bound books, which appear with paper or a monastery. A craft whose last master dies is forgotten in every age before that (`methods/lapse.ts`).
- **Always there, in any age:** hunger, crowding illness, fouled water, fire, storms, raids, unrest, daughter towns that break away (`breakaways.ts`, `settlements/`).

## Finished pieces

| Piece | What it solves | What it causes | Where |
|---|---|---|---|
| Iron: the forest bill | Iron from ore found almost anywhere | Charcoal fells the woods round the furnaces; rain off the bare hill takes up to a fifth of the harvest below. Ways out: cut woods in turn (learned once the hills are bare; gives thinner poles), replant, build the next bloomery by standing trees, buy bars | `eras/iron/index.ts` |
| Iron: heavy soil | Iron shares get up to a fifth more from wet bottom land | Deeper cuts cost slopes some harvest | `eras/iron/index.ts` |
| Iron: the end of the tin road | Nobody needs tin from far away for a good edge | With each people that smelts iron, tin and bronze lose worth, down to two fifths. Those who lived by tin get poorer | `eras/iron/index.ts`, `tradeNeeds.ts` |
| Iron: riders | People who ride and work iron can fight from horseback, long before Medieval mounted shock | A rider ties up a horse, a stable and its grazing | `methods/defs-eras.ts` |
| Iron: arms for the many | Six spears from three irons at the smithy | Where every house is armed, guards calm nobody and far towns break away more easily | `eras/iron/index.ts` |
| Iron: hired fighters | Coin buys four trained spears at the moot hall, from a real neighbour with people to spare | They want pay every half year; without coin they eat your stores, without food they go home angry; they never fight their own people | `eras/iron/hired.ts` |
| Writing: seals, tallies, lists | Large stores, trade and several towns outgrow memory and goods go missing; each step stretches memory | Scribes leave the fields; dues that are never forgotten are resented | `eras/writing/index.ts`, `methods/defs-eras.ts` |
| Writing: letters, tablets, few signs | Two to three more towns can be held; bargains outlive rulers when both sides write; a craft on a tablet outlives its last master; small news from far towns is no longer late | When the few readers die the script dies, letters stop and the realm is overstretched at once. A script of few signs, borrowed from a neighbour, spreads to many | same |
| Steam before its age | A pump dries flooded pits and opens the ore below the water | Low pits fill with water once more than half dug (digging takes half as long again). The pump burns the coal seam beside it, and its smoke brings illness and anger. The spinning ball alone only amuses visitors | `eras/steam/index.ts` |

How rare is the pump? It needs a flooded low pit with coal within 120 m, nobody idle, 20 iron in store from their own smiths, and somebody skilled who already knows the steam ball. On six random maps, 0, 1, 2, 1, 0 and 5 ore places had coal that near. Nobody has yet been seen to reach it in a natural game.

## Shared seams for every age

- One folder an age: `src/game/eras/<age>/`, imported in `eras/index.ts`.
- `eras/hooks.ts`: `registerPeace`, `registerCardNote`, `registerIllness`. `eras/state.ts`: `setTerm`, `termOn` for anything that lasts a while (saved).
- `extensions.ts`: `registerRecipeIssue(recipe, why)`, and every recipe in `ages/recipes.ts` obeys a method gate `recipe:<id>` by itself.
- `methods/schema.ts`: `anyAge` for crafts that belong to no age, `alsoOpens` for a second way to a gate.
- A recipe with no goods (a service) now counts as work well done, so it teaches the person who does it. It used to count as a failure.

## Sources

- Tokens, envelopes, then marks on tablets, kept by city states to control dues: Denise Schmandt-Besserat, [From Accounting to Writing](https://sites.utexas.edu/dsb/tokens/from-accounting-to-writing/), University of Texas.
- The alphabet was made by Semitic speakers from Egyptian signs and carried by Phoenician merchants: [The Met](https://www.metmuseum.org/exhibitions/listings/2014/assyria-to-iberia/blog/posts/alphabet). That few signs let more people read is general knowledge [UNVERIFIED].
- Wood for a kilogram of iron: Jack, [HMS Journal](https://hmsjournal.org/index.php/home/article/download/682/677/822).
- A pump for flooded mines, 1712, where coal was plentiful: [National Museums Scotland](https://www.nms.ac.uk/discover-catalogue/the-newcomen-engine-and-its-role-in-britains-industrial-revolution).
- Heavy soils and iron shares, coppice, runoff from bare hills, hired soldiers and coin, armed villages: general knowledge [UNVERIFIED].

All amounts are game units, chosen for play.
