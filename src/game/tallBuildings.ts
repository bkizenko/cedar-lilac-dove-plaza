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
export const TALL=Object.freeze({houseFloors:6,towerFloors:10,/** steel frames and lifts: from this age on faced buildings of every kind may go as high as towers */steelAge:7,/** wall pieces that make a walled town, homes that make it crowded, homes for each tower house */towerWalls:12,towerHomes:8,homesPerTower:8,
 /** goods and people go up by stairs: work done per hand falls this much for each floor */stairs:.04,/** beds on a tower floor against an ordinary one: thick walls, small rooms */towerBeds:.5});
const WORK=new Set<string>(['workshop','tailor','fibreWorkshop','barracks','weavingHall','dyeHouse','armoury','inn','guildHall','hospital','schoolhouse','monastery']);
type Tall=Pick<Building,'type'>&{storeys?:number;lodging?:number};
/** Beds on one floor over a shop: a family and an apprentice. */
export const LODGING_BEDS=3;
export const addedFloors=(b:Tall)=>Math.max(0,Math.min(TALL.towerFloors,b.storeys??1)-1);
/** A floor of a workshop holds one more work place under the same roof. */
export const canLodge=(b:Tall)=>WORK.has(b.type)&&b.type!=='hospital'&&addedFloors(b)>0;
/** Upper floors of this workplace that are homes. */
export const lodgings=(b:Tall)=>canLodge(b)?Math.max(0,Math.min(addedFloors(b),b.lodging??0)):0;
export const floorSlots=(b:Tall)=>WORK.has(b.type)?addedFloors(b)-lodgings(b):0;
export const stairFactor=(b:Tall)=>WORK.has(b.type)?Math.max(.7,1-TALL.stairs*(addedFloors(b)-lodgings(b))):1;
/** What a floor costs against the same room in a new building. The second and third need no new foundation and no new roof, only joists, boards and walls.
 *  From the fourth on the walls below must be thickened, scaffolding stands and every load goes up by rope, so each floor is dearer than the last. */
export const FLOOR_PRICE=Object.freeze({low:.6,fourth:.85,step:.3,/** stone footings are a new building's; an upper floor of timber takes a little for the hearth and pegs */timberStone:.25,/** a stone wall instead of a framed one */wallStone:.7,wallWood:.6,/** a floor is at least this much of a building's price */leastShare:.5});
export const floorFactor=(floor:number)=>floor<=3?FLOOR_PRICE.low:FLOOR_PRICE.fourth+FLOOR_PRICE.step*(floor-4);
/** `made`: a new building with the same ground; `share`: how much of its room one floor adds. */
export function floorPrice(floor:number,made:{wood:number;stone:number;work:number},share:number,stoneWalls:boolean){
 const P=FLOOR_PRICE,k=floorFactor(floor)*share;
 return{wood:Math.max(3,Math.ceil(made.wood*k*(stoneWalls?P.wallWood:1)-1e-9)),stone:Math.ceil((stoneWalls?Math.max(made.stone,made.wood*P.wallStone):made.stone*P.timberStone)*k-1e-9),work:Math.max(20,Math.round(made.work*k*(stoneWalls?1.25:1)))};
}
export const floorWhy=(floor:number)=>floor<=3?'no new foundation or roof':'thicker walls below, carrying it all up';
