/** Leaf: what may stand where there is no air, and what makes no sense where there is. */
import type {GameState} from '../../types';
/** Buildings that hold their own air, or need none. Everything that lives in the open stays at home: fields, herds, orchards, wells, boats, open fires. */
export const AIRTIGHT:ReadonlySet<string>=new Set(['townhall','warehouse','workshop','quarry','machineShop','dome','airWorks','iceWorks','growHouse','closedGarden','solarField','batteryHouse','substation','reactor','uraniumMine','enrichmentWorks','wasteVault','panelWorks','chipWorks','dataHall','cableHouse','robotWorks','radioStation','library','observatory','spaceport']);
export const AIRLESS_ONLY:ReadonlySet<string>=new Set(['dome','airWorks','iceWorks','growHouse']);
/** No tree grows there: what would be of timber at home is cut from stone and iron. */
export function noTimber<T extends {wood?:number;stone?:number;iron?:number}>(s:Pick<GameState,'away'>,cost:T):T{
 if(!s.away||!cost.wood)return cost;const w=cost.wood;return{...cost,wood:0,stone:(cost.stone??0)+Math.ceil(w*.35),iron:(cost.iron??0)+Math.ceil(w*.12)};
}
export const awayIssue=(s:Pick<GameState,'away'>,type:string):string|null=>s.away?(AIRTIGHT.has(type)?null:'Nothing of that kind can stand without air'):AIRLESS_ONLY.has(type)?'Only on a world without air':null;
