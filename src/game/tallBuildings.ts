/** Which buildings make sense with floors above them, how high walls of each kind stand, and what a floor is worth.
 *  Height comes from what the walls are made of and who can build them, never from the calendar:
 *  - Light posts, wattle and mud: two, a loft under the thatch.
 *  - Timber frame: three floors. Town houses of framed oak commonly stood two or three; a rich guild might manage more, but those are single showpieces.
 *  - Rubble stone: four. Brick or dressed stone: six for ordinary houses. Rome had to forbid fronts of 70 feet and more because blocks that high burned and fell
 *    (Strabo, Geography 5.3.7); mud-brick houses in Shibam stand up to seven floors behind a town wall (UNESCO World Heritage list 192).
 *  - Tower houses: rare, stone, inside a crowded walled town. San Gimignano had about 72, some of 50 m (UNESCO list 550); Florence cut its towers to 50 braccia in
 *    1250; the Asinelli tower in Bologna reaches 97 m on walls three metres thick at the foot (Carpinteri et al., Politecnico di Torino).
 *  Pure data and arithmetic. */
import type {Building} from './types';
export const TALL_TYPES=['house','watchtower','keep','warehouse','workshop','tailor','fibreWorkshop','market','barracks','townhall','university',
 'weavingHall','dyeHouse','raisedGranary','titheBarn','inn','guildHall','hospital','schoolhouse','monastery','armoury'] as const;
export const TALL=Object.freeze({houseFloors:6,towerFloors:10,/** wall pieces that make a walled town, homes that make it crowded, homes for each tower house */towerWalls:12,towerHomes:8,homesPerTower:8,
 /** goods and people go up by stairs: work done per hand falls this much for each floor */stairs:.04,/** beds on a tower floor against an ordinary one: thick walls, small rooms */towerBeds:.5,/** extra stone for each floor past the sixth, thicker walls all the way down */towerStone:30});
const WORK=new Set<string>(['workshop','tailor','fibreWorkshop','barracks','weavingHall','dyeHouse','armoury','inn','guildHall','hospital','schoolhouse','monastery']);
type Tall=Pick<Building,'type'>&{storeys?:number};
export const addedFloors=(b:Tall)=>Math.max(0,Math.min(TALL.towerFloors,b.storeys??1)-1);
/** A floor of a workshop holds one more work place under the same roof. */
export const floorSlots=(b:Tall)=>WORK.has(b.type)?addedFloors(b):0;
export const stairFactor=(b:Tall)=>WORK.has(b.type)?Math.max(.7,1-TALL.stairs*addedFloors(b)):1;
