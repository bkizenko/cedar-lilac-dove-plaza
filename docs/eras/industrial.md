# Industrial: heat turned into work, and who pays for it

**BLUF:** The age had goods and no life around them. It now has five more working buildings and six linked troubles for every people. Steam pays first at a flooded coal pit. Steam cloth needs cotton from warm country and takes the hand weavers' work. Hands strike. Towns foul their own water until they lay drains. Bird dung feeds fields or guns and runs out for good.

Amounts are game units. Anything without a source is marked [UNVERIFIED].

## What was there before (main c5bc5c3a8)

| Thing | Where | Real or a name |
|---|---|---|
| Coal seams, coke, pig iron, engines, rifles, field guns, bricks | `ladder/industry.ts` | Real goods. Rivals make them as store work, without the buildings |
| Colliery | `ladder/industry.ts` | Real. Burns coal, gives more. Never floods |
| Rail | `ladder/rail.ts` | Real, but only the player laid it |
| Steam ship | `ladder/ladderE.ts` | Real trade hull |
| Mills, cotton, strikes, idle weavers, drains, cholera, bird dung, steel in bulk | none | Did not exist |

## The troubles, and the ways out

| Trouble | What it inherits | Ways out, and what each costs |
|---|---|---|
| **The flooded pit.** Coal below water. Bad air burns now and then | Woods gone, coal at hand | Bail by hand. Pump with steam, which burns coal where coal is cheapest. Buy coal |
| **Cotton from far away.** A steam mill weaves for a whole town and starves without cotton, which only grows on warm or dry ground | Too little cloth | Grow it if the land allows. Trade, and depend. Take a warm town. Mill wool: less cloth, more coal. If nothing comes, the town stands idle and angry |
| **Weavers without work.** Every load of steam cloth takes work from those who weave by hand, until they break the machines | The best craftsmen of the last age | Shorter hours at the mill. Pull down the hand looms' halls and move people on. Let them break it and mend it |
| **Strikes.** Engines and pits wear people out. At the end they stop | One owner, many hands | Raise pay. Shorter hours (slower work). Armed men (hurt people, a year of hatred). Wait until hunger ends it |
| **Drains.** Past a certain size a town fouls its own wells. Cholera follows | Growth from all the other gains | Lay brick drains, again and again as the town grows. Found a second town. Bring water from afar |
| **Bird dung.** Dry shores hold old dung that feeds tired fields or makes powder. The ground keeps account: once dug it is gone | Worn fields, and powder that ate the dung | Dig it, buy it, take the shore, or go back to the herd |

**Also:** steel in bulk by blowing pig iron (needs an engine and steady hands), coal smoke that makes people ill, and rail laid by rivals and Auto where a surfaced road, an engine, iron, bricks and timber are there. No people surfaces roads on its own yet, so rivals rarely have a road to lay it on.

**How they tie together.** The pump gives coal, coal drives mills, mills want cotton and take the weavers' work, wages draw people into one town, the town fouls its water, drains want bricks, bricks want coal. More people want more bread, bread wants dung, and so do the guns.

**A land without it.** No seam: buy coal, or stay with water, wind and charcoal. No warm ground: mill wool. No dry shore: herds and resting fields. No engine: hand looms go on, and are the reason nobody breaks anything.

**Early steam.** `eras/steam.ts` asks one question for the whole age: can this people build a steam pump or engine? Finding it early belongs to claude/team-eras (craft `power.steamPump`, which any people can find early at a flooded ore pit). A people with that craft pumps its coal pits too, without an engine from an ironworks.

**Into the next age.** Smoke, one engine to one building, and towns too big to walk ask for power that travels by wire. Bird dung that runs out asks for bread from air.

## What the sources say

- Newcomen built his engine in 1712 because [water limited what could be dug](https://www.nms.ac.uk/discover-catalogue/the-newcomen-engine-and-its-role-in-britains-industrial-revolution). At a colliery with plenty of coal, efficiency mattered less.
- A blockade in America [closed mills in Lancashire](https://explore.library.leeds.ac.uk/special-collections-explore/6650).
- Peru and Chile fought over [ground that fed other countries' fields](https://www.sciencehistory.org/distillations/magazine/dirty-business).
- London's waste ended in the Thames, which people also drank. The answer took [318 million bricks and 82 miles of main sewers](https://londonmuseum.org.uk/collections/london-stories/how-bazalgette-built-londons-first-super-sewer/).
- Machine breaking by hand workers, strikes, steel by air blast, mine fires, smoke and illness: [UNVERIFIED - general knowledge].

## Where it lives

`src/game/eras/industrial/`: `table.ts`, `needs.ts`, `pit.ts`, `hands.ts`, `drains.ts`, `guano.ts`, `rails.ts`. Four crafts are learned, copied and lost like any other: printing, steam mills, blown steel, brick drains (`methods/defs-modern.ts`). Tests: `scripts/powder-industrial.test.mjs`.

## Not done

- No new great work of this age.
- The old colliery does not flood. Only the new coal pit does.
- Rivals still make engines, rifles and coke as store work, without standing buildings.
