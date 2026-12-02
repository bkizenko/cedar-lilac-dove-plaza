/**
 * Ladder E (LATE1) method rows: the Industrial Age crafts are learned by practice in a methods game, like every other method. The gates are
 * the real recipe, building, unit and trade hull gates ('recipe:cokeCoal', 'building:ironworks', 'unit:rifleman', 'shipClass:steamer'), read
 * only when state.methods exists. eraHint equals the age each needs without methods (coking and the blast furnace 5, the rest 6).
 * Rows are offered, counted toward an age advance and learned by rivals only in ladder E worlds (LADDER_E_METHOD_IDS; methods/legacy.ts, rivals.ts).
 */
import type {MethodDef} from './schema';

const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const ev=(counter:string,amount:number)=>({counter,amount});
export const INDUSTRY_METHOD_DEFS:readonly MethodDef[]=[
 {id:'kiln.coking',family:'kiln',name:'Coking coal',parents:['kiln.charcoalClamp'],skill:'smithing',minMastery:.4,evidence:[ev('practice:makeCharcoal',8),ev('stock:coal',8)],needs:{items:['coal'],site:'kiln'},incentives:ALL,trial:{recipe:'cokeCoal'},effect:{kind:'openRecipe',recipes:['cokeCoal']},scarce:['coke','charcoal'],eraHint:5},
 {id:'build.ironworks',family:'build',name:'Blast furnace and casting shop',parents:['kiln.coking','metal.ironSmelting'],skill:'building',minMastery:.45,evidence:[ev('practice:cokeCoal',2),ev('built:forge',1)],needs:{},incentives:ALL,trial:{prototype:{wood:30,stone:40,items:{coke:4},seconds:160,site:'forge'}},effect:{kind:'openBuilding',types:['ironworks']},eraHint:5},
 {id:'metal.blastFurnace',family:'metal',name:'Blast furnace smelting',parents:['build.ironworks'],skill:'smithing',minMastery:.45,evidence:[ev('built:ironworks',1),ev('practice:smeltIron',4)],needs:{items:['ironOre','coke'],site:'ironworks'},incentives:ALL,trial:{recipe:'smeltPigIron'},effect:{kind:'openRecipe',recipes:['smeltPigIron']},scarce:['pigIron','ironMetal'],eraHint:5},
 {id:'power.steamEngine',family:'power',name:'Steam engine',parents:['metal.blastFurnace','metal.alloying'],skill:'toolmaking',minMastery:.55,evidence:[ev('practice:smeltPigIron',4),ev('stock:steel',2)],needs:{items:['pigIron','steel','bronze','coke'],site:'ironworks'},incentives:ALL,trial:{recipe:'castSteamEngine'},effect:{kind:'openRecipe',recipes:['castSteamEngine']},scarce:['steamEngine'],eraHint:6},
 {id:'arms.rifling',family:'arms',name:'Rifled barrels',parents:['metal.blastFurnace','metal.carburising'],skill:'smithing',minMastery:.5,evidence:[ev('practice:smeltPigIron',2),ev('stock:steel',4)],needs:{items:['steel','coke'],site:'ironworks'},incentives:ALL,trial:{recipe:'boreRifles'},effect:{kind:'openRecipe',recipes:['boreRifles']},scarce:['rifle'],eraHint:6},
 {id:'arms.riflemanDrill',family:'arms',name:'Rifle drill',parents:['arms.rifling'],skill:'fighting',minMastery:.5,evidence:[ev('practice:boreRifles',1)],needs:{items:['rifle','gunpowder']},incentives:ALL,trial:{prototype:{items:{rifle:1,gunpowder:2},seconds:90,site:'barracks'}},effect:{kind:'openUnit',types:['rifleman']},eraHint:6},
 {id:'hull.steamPacket',family:'hull',name:'Steam packet',parents:['power.steamEngine','hull.galleon'],skill:'shipwright',minMastery:.5,evidence:[ev('stock:steamEngine',1)],needs:{site:'dock'},incentives:ALL,trial:{prototype:{wood:50,items:{steamEngine:1,coal:6},seconds:180,site:'dock'}},effect:{kind:'openGate',gates:['shipClass:steamer']},eraHint:6},
];
export const LADDER_E_METHOD_IDS:ReadonlySet<string>=new Set(INDUSTRY_METHOD_DEFS.map(d=>d.id));
