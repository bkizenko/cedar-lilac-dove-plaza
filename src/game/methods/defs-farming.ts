/**
 * FARM1 farming practice rows (src/game/farmDepth.ts). Learned by practice: evidence reads the 'farm:<key>' counters of real
 * harvests, rest years, ard work behind a trained draft animal, pens and storehouses. They open the effect gates 'farm:<id>',
 * which farmDepth reads only when state.farmDepth exists; with methods off the same counters are the unlock (FARM_UNLOCKS).
 */
import type {MethodDef} from './schema';
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const row=(id:string,name:string,parents:string[],evidence:[string,number][],seconds:number,eraHint:number,minMastery=.15,needs:MethodDef['needs']={}):MethodDef=>
 ({id,family:'field',name,parents,skill:'farming',minMastery,evidence:evidence.map(([counter,amount])=>({counter,amount})),needs,incentives:ALL,
  trial:{prototype:{wood:2,seconds}},effect:{kind:'openGate',gates:['farm:'+id]},eraHint});
export const FARM_METHOD_DEFS:readonly MethodDef[]=[
 row('field.rotation','Rotating crops',['field.seedSelection'],[['farm:harvests',4],['farm:kinds',2]],40,1),
 row('field.fallowing','Resting fields',['field.seedSelection'],[['farm:fallow',2]],30,1),
 row('field.manuring','Spreading manure and compost',['field.seedSelection'],[['farm:harvests',3],['built:pen',1]],40,1),
 row('field.ploughing','Ploughing deep',['field.seedSelection'],[['farm:ploughed',120]],50,1,.2),
 row('field.seedSaving','Saving the best seed',['field.seedSelection'],[['farm:harvests',5]],30,1),
 row('food.granaryCare','Dry granary care',['field.seedSelection'],[['farm:harvests',6],['built:warehouse',1]],40,1),
 {...row('field.heavyPlough','Heavy ploughs',['field.manuring','field.ploughing'],[['farm:harvests',10],['built:wheelwright',1]],60,4,.25),trial:{prototype:{wood:10,items:{ironMetal:4},seconds:60}},effect:{kind:'openRecipe',recipes:['buildPlough']},scarce:['food']},
];
