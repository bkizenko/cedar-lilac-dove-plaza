# One world, not a list of features

**BLUF:** The game replays well only if a player has to read each new place and think, instead of repeating a build order. That needs one shared model: places differ, no place has everything, every good is worth what it does better than the next best thing, and peoples come to depend on each other. Rulers, traders, settlers, wars and collapses then follow from the same facts. Nothing below is a special case for one biome, one good or one people.

## Why past work fell short

Boris gave examples: deserts, copper, fishing shores. Each became its own rule. An example is a symptom. The question to ask is what is missing from the world that would have made it happen by itself.

## The model

**1. A place is a set of gifts and lacks.** Water through the year, soil, heat and cold, wood, stone, clay, ore, salt, fish, game, fibre and dye plants, how easily boats and carts reach it, how easily it is defended. A biome is only a common mix of these. Names are for the player; the simulation reads the mix.

**2. Every need has several answers.** Shelter, warmth, food through winter, cutting, carrying, storing, fighting, standing. Each can be met with whatever the place offers, at different cost and with different results. A wall of dried mud suits a hot dry land and melts in a wet one. This is what makes a people in one place live unlike a people in another, with no rule that says so.

**3. A thing is worth what it does better.** Value is time saved or trouble avoided compared with the best thing already at hand, over how long it lasts, less what it costs to make and carry. If nobody wants copper tools, either the tools are too weak or the ruler is right. Never push them to want it.

**4. No place has everything.** The best things need parts from far apart. Bronze is the clearest case: copper is common, tin is rare, so a bronze people needs friends, ships or conquest.

**5. Dependence is power and danger.** Buying from one far source makes a people rich and exposed. A ruler can diversify, stockpile, guard the road, marry into the source, conquer it or do without. When several shocks land together on a tightly tied world, it can fall like the Late Bronze Age did.

**6. Chance deals the hand. Skill plays it.** The land, neighbours, first ruler, weather, sickness, finds and births vary. Outcomes should come mostly from choices. Every shock should be visible in time to answer it.

## Biomes by what they force a people to solve

| Country | Rich in | Short of | The problem to solve | Ways a people might go |
|---|---|---|---|---|
| River desert | Soil by water, clay, salt, sun | Wood, stone, rain | Share water, live through a bad flood | Canals and granaries, one strong ruler, buying timber |
| Open desert, oasis | Salt, roads between others | Food, water | Live on what passes through | Caravans, tolls, raiding |
| Grassland, steppe | Pasture, horses, distance | Wood, walls, grain | Keep herds fed, move with them | Riders, trade or tribute from farmers |
| Broadleaf forest | Wood, game, wild food | Open fields | Clear land without ruining it | Slash and burn, timber trade, hidden villages |
| Cold forest | Wood, furs, fish | Growing season | Store enough for a long winter | Furs for grain, sledges, small bands |
| Tundra and ice | Sea mammals, fish, ivory | Wood, grain, metal | Heat and light | Hides, bone, few people over wide ground |
| Mountain | Ore, stone, safety | Flat soil, easy roads | Feed miners | Terraces, tolls at passes, metal for food |
| Hills and dry scrub | Olive, vine, goats | Deep soil, summer rain | Turn poor soil into something others want | Oil and wine for grain, colonies |
| Wetland and delta | Fish, birds, reeds, rich mud | Dry ground, stone | Floods and fever | Mounds, boats, drainage |
| Rainforest | Food all year, dyes, spices | Storage, lasting soil | Rot, disease, travel | Gardens, river trade, rare goods |
| Coast and islands | Fish, harbours, salt | Land, metal, timber | Room and storms | Ships, trade, raiding, colonies |
| Volcanic land | Deep soil, sharp stone | Safety | Stay or go when it stirs | Dense farms, obsidian trade |

These are starting points to check against sources before building, not finished facts.

## What the player feels

- The opening minutes ask a different question each game: what does this place not have?
- The same plan does not win twice, because the lack is different and so are the neighbours.
- Rivals look and act differently because they live differently.
- A neighbour is interesting because of what it has, fears and needs.

## The test for any new thing

1. Which gift, lack or need does it touch?
2. What did people use before, and how much better is this, in time or trouble?
3. Who has it, who lacks it, and what happens between them?
4. What does it wear out, use up or make people depend on?
5. What happens when it is cut off?
6. How does it play out in every country in the table above, for a band of ten and a city of thousands, for the player and for rivals?
7. Can the player see it without reading?
8. Does it make two games less alike?

## Order of building

1. Places: measure gifts and lacks for every spot the same way, and let settlers, traders and armies read it. Started in `src/game/strategy/land.ts`.
2. Needs and answers: shelter first, since it is seen most. Local materials decide what a house is, costs and does.
3. Worth: one calculation of how much better a thing is, used by makers, traders and rulers alike.
4. Ties: who depends on whom for what, shown to rulers and the player.
5. Shocks: drought, sickness, lost trade, invasion, dead ruler, arriving together or apart.
6. Proof: the same ruler in six countries must live six different ways, and six rulers in one country must not all live the same way.
