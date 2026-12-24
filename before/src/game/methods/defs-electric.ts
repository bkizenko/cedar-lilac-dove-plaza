/**
 * Ladder F (ELEC1) method rows: the Electric Age crafts are learned by practice, copying, incentives and trade in a methods game, like every other method
 * (no research yield). The gates are the real recipe and building keys ('recipe:drawCopperWire', 'building:powerStation', ...), read only when
 * state.methods exists. eraHint equals the age each needs without methods (wire and dynamos 6, the rest 7). Rows are adjacent, offered, counted
 * toward an age advance and learned by rivals only in ladder F worlds (LADDER_F_METHOD_IDS; methods/state.ts methodInWorld).
 */
import type {MethodDef} from './schema';

const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const ev=(counter:string,amount:number)=>({counter,amount});
export const ELECTRIC_METHOD_DEFS:readonly MethodDef[]=[
 {id:'metal.wireDrawing',family:'metal',name:'Wire drawing',parents:['metal.blastFurnace','metal.alloying'],skill:'smithing',minMastery:.45,evidence:[ev('practice:smeltPigIron',2),ev('stock:copperMetal',2)],needs:{site:'workshop'},incentives:ALL,trial:{recipe:'drawCopperWire'},effect:{kind:'openRecipe',recipes:['drawCopperWire']},scarce:['copperWire'],eraHint:6},
 {id:'power.dynamo',family:'power',name:'Dynamo',parents:['metal.wireDrawing','power.steamEngine'],skill:'toolmaking',minMastery:.55,evidence:[ev('practice:drawCopperWire',2),ev('stock:copperWire',6)],needs:{items:['copperWire','pigIron','steel'],site:'ironworks'},incentives:ALL,trial:{recipe:'castDynamo'},effect:{kind:'openRecipe',recipes:['castDynamo']},scarce:['dynamo'],eraHint:6},
 {id:'build.powerStation',family:'build',name:'Power station',parents:['power.dynamo'],skill:'building',minMastery:.5,evidence:[ev('practice:castDynamo',1),ev('stock:dynamo',1)],needs:{items:['dynamo']},incentives:ALL,trial:{prototype:{wood:30,stone:40,items:{dynamo:1},seconds:160,site:'ironworks'}},effect:{kind:'openBuilding',types:['powerStation']},eraHint:7},
 {id:'build.machineShop',family:'build',name:'Machine shop',parents:['power.dynamo'],skill:'building',minMastery:.5,evidence:[ev('built:powerStation',1),ev('stock:copperWire',4)],needs:{items:['copperWire']},incentives:ALL,trial:{prototype:{wood:30,stone:30,items:{copperWire:4},seconds:140,site:'workshop'}},effect:{kind:'openBuilding',types:['machineShop']},eraHint:7},
 {id:'power.arcLamp',family:'power',name:'Arc lamps',parents:['build.machineShop'],skill:'toolmaking',minMastery:.5,evidence:[ev('built:machineShop',1)],needs:{items:['copperWire','charcoal','steel'],site:'machineShop'},incentives:ALL,trial:{recipe:'makeArcLamp'},effect:{kind:'openRecipe',recipes:['makeArcLamp']},scarce:['arcLamp'],eraHint:7},
 {id:'record.telegraph',family:'record',name:'Telegraph',parents:['build.machineShop'],skill:'toolmaking',minMastery:.5,evidence:[ev('built:machineShop',1),ev('stock:copperWire',5)],needs:{items:['copperWire','steel'],site:'machineShop'},incentives:ALL,trial:{recipe:'makeTelegraphSet'},effect:{kind:'openRecipe',recipes:['makeTelegraphSet']},scarce:['telegraphSet'],eraHint:7},
 {id:'build.telegraphOffice',family:'build',name:'Telegraph office',parents:['record.telegraph'],skill:'building',minMastery:.4,evidence:[ev('practice:makeTelegraphSet',1)],needs:{items:['telegraphSet']},incentives:ALL,trial:{prototype:{wood:20,stone:20,items:{telegraphSet:1},seconds:100,site:'workshop'}},effect:{kind:'openBuilding',types:['telegraphOffice']},eraHint:7},
];
export const LADDER_F_METHOD_IDS:ReadonlySet<string>=new Set(ELECTRIC_METHOD_DEFS.map(d=>d.id));
