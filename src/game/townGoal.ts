/** What a war party was sent to do. Imports nothing, so every rule may read it. */
export const TOWN_GOALS=['raid','prisoners','conquer','burn'] as const;
export type TownGoal=typeof TOWN_GOALS[number];
export const isTownGoal=(v:unknown):v is TownGoal=>typeof v==='string'&&(TOWN_GOALS as readonly string[]).includes(v);
const WALLS=['palisade','stonewall','gate','watchtower','keep'],STORES=['warehouse','lumber','forge','market','dock','quarry','pen'];
/** Which buildings a party with this goal may strike: keepers break only the walls in their way, raiders the stores too, burners all. */
export const goalMayStrike=(goal:TownGoal|undefined,type:string)=>goal===undefined||goal==='burn'||WALLS.includes(type)||goal==='raid'&&STORES.includes(type);
