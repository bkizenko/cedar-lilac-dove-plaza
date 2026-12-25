# Trade, newcomers, small islands and slopes

**In short:** a trade happens when it saves both sides work after the walk is paid. New peoples come because life got hard somewhere else. Every new map has smaller islands. Hills slow people as they do in life.

## Trade (`src/game/commerce/`)
- **Worth** (`worth.ts`) is counted in seconds of one person's work. One unit of worth is 12 seconds, about what gathering cost in 32 test worlds (study-20261224-2019: food 12, timber 16, stone 24 seconds a unit).
- A good is worth what it would cost us to get it ourselves: more if the ground is far, the shop is missing or we are short; little if it lies in heaps.
- From the gain come off the carriers' time there and back over the real hills, the guards, the talk and the risk. If too little is left for either side, there is no offer.
- Food for the next weeks and a quarter of needed material are never sold.
- **Ties** (`ties.ts`): kept bargains shorten the trip and the talk and allow more carriers, so both sides gain more. After about three of the same kind the route becomes a standing agreement. Years without trade wear it away; war ends it.
- The player on Auto, the player by hand (`offers.ts`, quick deals) and every rival use the same reckoning.
- Limits: at most 12 carriers in one land trip; by boat at most 200 food. One trip for each bargain.

## Peoples (`src/game/civs/`)
- `abroad.ts`: four countries beyond the map have people, land and stores. Bad harvests, crowding and lost wars make some leave. Those who leave are gone from there.
- `room.ts`: how many peoples a map holds, counted in the living: 7 on the standard map, at most 20.
- The last few of a starving people walk to a neighbour with food. A people that once broke away takes up the name of a fallen parent.

## Islands (`src/game/mapgen/outerIsles.ts`)
New worlds only (`outerIslesVersion`). One or two are big enough for a village and hold fresh water; each has ore, stone, fish or wild food. Older saves keep their map.

## Slopes (`src/game/slopeTiers.ts`)
- Walking speed follows Tobler's hiking function, 6 km/h x exp(-3.5 x |slope + 0.05|), measured against its own speed on level ground. Source: W. Tobler, NCGIA Technical Report 93-1 (1993), as given in arXiv:2303.16065.
- The energy cost of walking agrees on the shape: lowest at about one in ten downhill, about five times the level cost at two in ten uphill. Source: Minetti et al., J Appl Physiol 93:1039 (2002).
- [UNVERIFIED] The extra loss with a load, the small downhill gain for wheels and the differences between animals are design values.
