/**
 * Method table for the current ages (Stone through Renaissance). DESIGN-discovery-and-empire-abstraction.md 2.3, 2.8, 2.9.
 *
 * Every legacy age gate on a recipe, building, unit, extraction, coinage, pressing, facing or trade hull class maps to one
 * method here (methods/legacy.ts derives the gate keys from `effect`). `eraHint` equals the old minimum age: it orders
 * the panel and maps old saves, and is never a gate.
 *
 * Root methods (no parents) are ancestral Stone Age craft: every society works them from the start, they hold no saved
 * state and never lapse. Everything else must be learned from a working parent through real practice, watching,
 * lessons, captives or records, and proven by a paid trial.
 */
import type {MethodDef,MethodFamily,IncentiveId,MethodPrototype} from './schema';
import type {SkillId} from '../skills';
import type {ProductionRecipe} from '../production';
import type {BldType} from '../types';
import {BRIDGE_METHOD_DEFS} from './defs-bridges';
import {LADDER_METHOD_DEFS} from './defs-ladder';
import {SHIP_METHOD_DEFS} from './defs-ships';
import {FARM_METHOD_DEFS} from './defs-farming';
import {SIEGE_METHOD_DEFS} from './defs-siege';
import {INDUSTRY_METHOD_DEFS} from './defs-industrial';
import {ELECTRIC_METHOD_DEFS} from './defs-electric';
import {MODERN_METHOD_DEFS} from './defs-modern';
import {ERAS_METHOD_DEFS} from './defs-eras';
import {FUTURE_METHOD_DEFS} from './defs-future';

const ALL:IncentiveId[]=['scarcity','loss','rivalry','market','patronage','problem','slack'];
const root=(id:string,family:MethodFamily,name:string,skill:SkillId):MethodDef=>({id,family,name,parents:[],skill,minMastery:0,evidence:[],needs:{},incentives:[],trial:{prototype:{seconds:0}},effect:{kind:'openGate',gates:[]},eraHint:0});
type Row=Omit<MethodDef,'incentives'|'evidence'|'needs'>&Partial<Pick<MethodDef,'incentives'|'evidence'|'needs'>>;
const m=(r:Row):MethodDef=>({incentives:ALL,evidence:[],needs:{},...r});
const proto=(p:MethodPrototype)=>({prototype:p});
const recipe=(r:ProductionRecipe)=>({recipe:r});
const bld=(...types:BldType[])=>({kind:'openBuilding' as const,types});
const unit=(...types:string[])=>({kind:'openUnit' as const,types});
const rec=(...recipes:ProductionRecipe[])=>({kind:'openRecipe' as const,recipes});
const gate=(...gates:string[])=>({kind:'openGate' as const,gates});
const ev=(counter:string,amount:number)=>({counter,amount});

export const METHOD_DEFS:readonly MethodDef[]=[
 // ---- Stone (ancestral roots) ----
 root('field.seedSelection','field','Seed selection','farming'),
 root('herd.penning','herd','Penning and herding','herding'),
 root('metal.nativeCopper','metal','Native copper working','smithing'),
 root('fibre.handTwist','fibre','Hand twisting and weaving','weaving'),
 root('kiln.pitFiring','kiln','Pit and kiln firing','pottery'),
 root('kiln.charcoalClamp','kiln','Charcoal clamps','smithing'),
 root('build.postAndThatch','build','Post and thatch','building'),
 root('build.dryStone','build','Dry stone','building'),
 root('tool.grinding','tool','Grinding stones','toolmaking'),
 root('food.smoking','food','Smoking and drying','cooking'),
 root('arms.spearLine','arms','Spear line','fighting'),
 root('navigate.coastPiloting','navigate','Coast piloting','sailing'),
 root('hull.dugout','hull','Dugouts and rafts','shipwright'),
 // ---- Bronze (eraHint 1) ----
 m({id:'metal.oreSmelting',family:'metal',name:'Ore smelting',parents:['metal.nativeCopper','kiln.pitFiring'],skill:'smithing',minMastery:.15,evidence:[ev('practice:fireClay',4),ev('practice:makeCharcoal',2)],needs:{site:'kiln'},trial:proto({wood:4,stone:2,seconds:60,site:'kiln'}),effect:gate('mine:copper'),scarce:['copper'],eraHint:1}),
 m({id:'metal.forgeHearth',family:'metal',name:'Forge hearth',parents:['metal.oreSmelting','kiln.charcoalClamp'],skill:'smithing',minMastery:.15,evidence:[ev('practice:smeltCopper',2)],orElse:{unless:'metal.oreSmelting',evidence:[ev('practice:makeCharcoal',8)]},trial:proto({wood:6,stone:8,seconds:90,site:'workshop'}),effect:bld('forge'),eraHint:1}),
 m({id:'metal.tinSmelting',family:'metal',name:'Tin smelting',parents:['metal.oreSmelting'],skill:'smithing',minMastery:.2,evidence:[ev('practice:smeltCopper',3)],needs:{items:['tinOre'],site:'kiln'},trial:recipe('smeltTin'),effect:rec('smeltTin'),eraHint:1}),
 m({id:'metal.alloying',family:'metal',name:'Bronze alloying',parents:['metal.tinSmelting'],skill:'smithing',minMastery:.25,evidence:[ev('practice:smeltTin',2)],needs:{items:['tin'],site:'forge'},trial:recipe('castBronze'),effect:rec('castBronze'),refine:{uses:12,mastery:.5,tune:{kind:'tune',recipe:'castBronze',param:'fuel',factor:.85}},eraHint:1}),
 m({id:'metal.bronzeCasting',family:'metal',name:'Bronze blade casting',parents:['metal.alloying'],skill:'smithing',minMastery:.25,evidence:[ev('practice:castBronze',2)],needs:{items:['bronze'],site:'forge'},trial:recipe('castBronzeBlades'),effect:rec('castBronzeBlades'),eraHint:1}),
 m({id:'record.coinStriking',family:'record',name:'Coin striking',parents:['metal.oreSmelting'],skill:'smithing',minMastery:.15,evidence:[ev('practice:smeltCopper',4)],needs:{site:'townhall'},trial:proto({copper:1,seconds:40,site:'townhall'}),effect:gate('coinage'),eraHint:1}),
 m({id:'field.orchard',family:'field',name:'Vines and olive groves',parents:['field.seedSelection'],skill:'farming',minMastery:.15,evidence:[ev('built:farm',2)],trial:proto({wood:8,seconds:60}),effect:bld('vineyard'),eraHint:1}),
 m({id:'food.pressing',family:'food',name:'Pressing oil and wine',parents:['field.orchard'],skill:'cooking',minMastery:.15,evidence:[ev('built:vineyard',1)],trial:proto({wood:3,seconds:45,site:'vineyard'}),effect:gate('press:oliveOil','press:wine','building:press'),eraHint:1}),
 m({id:'build.lookout',family:'build',name:'Watchtower',parents:['build.postAndThatch'],skill:'building',minMastery:.15,evidence:[ev('built:palisade',1)],trial:proto({wood:10,stone:2,seconds:60}),effect:bld('watchtower'),eraHint:1}),
 m({id:'herd.horseKeeping',family:'herd',name:'Horse keeping',parents:['herd.penning'],skill:'herding',minMastery:.2,evidence:[ev('built:pen',1)],trial:proto({wood:10,seconds:60,site:'pen'}),effect:bld('stables'),eraHint:1}),
 m({id:'build.linedCistern',family:'build',name:'Lined cistern',parents:['build.dryStone'],skill:'building',minMastery:.15,evidence:[ev('built:cistern',1)],trial:proto({wood:2,stone:12,seconds:70}),effect:bld('greatCistern'),eraHint:1}),
 m({id:'arms.spearDrill',family:'arms',name:'Spear drill',parents:['arms.spearLine'],skill:'fighting',minMastery:.15,trial:proto({wood:4,seconds:40}),effect:unit('spearman'),eraHint:1}),
 m({id:'arms.archery',family:'arms',name:'War archery',parents:['arms.spearLine'],skill:'fighting',minMastery:.15,trial:proto({wood:4,items:{cordage:1},seconds:40}),effect:unit('archer'),eraHint:1}),
 m({id:'arms.swordplay',family:'arms',name:'Swordplay',parents:['metal.bronzeCasting'],skill:'fighting',minMastery:.2,evidence:[ev('practice:castBronzeBlades',1)],needs:{items:['bronzeBlade']},trial:proto({items:{bronzeBlade:1},seconds:50}),effect:unit('swordsman'),eraHint:1}),
 m({id:'rig.sail',family:'rig',name:'Sail rig',parents:['hull.dugout','navigate.coastPiloting'],skill:'sailing',minMastery:.15,trial:proto({wood:6,items:{cloth:2,cordage:2},seconds:60,site:'dock'}),effect:gate('shipClass:sailboat'),eraHint:1}),
 // ---- Iron (eraHint 2) ----
 m({id:'metal.ironSmelting',family:'metal',name:'Iron bloomery',parents:['metal.oreSmelting','metal.forgeHearth'],skill:'smithing',minMastery:.25,evidence:[ev('practice:smeltCopper',6)],orElse:{unless:'metal.oreSmelting',evidence:[ev('practice:makeCharcoal',14),ev('practice:fireClay',4)]},needs:{site:'forge'},trial:proto({wood:6,items:{charcoal:2},seconds:80,site:'forge'}),effect:gate('mine:iron'),scarce:['tin','tinOre','bronze'],eraHint:2}),
 m({id:'build.limeBurning',family:'build',name:'Lime burning',parents:['kiln.pitFiring','build.dryStone'],skill:'building',minMastery:.2,evidence:[ev('practice:fireClay',6)],needs:{site:'kiln'},trial:recipe('burnLime'),effect:rec('burnLime'),refine:{uses:10,mastery:.5,tune:{kind:'tune',recipe:'burnLime',param:'workSeconds',factor:.85}},eraHint:2}),
 m({id:'build.stoneDressing',family:'build',name:'Stone dressing',parents:['build.dryStone'],skill:'building',minMastery:.2,needs:{site:'quarry'},trial:recipe('dressStone'),effect:gate('recipe:dressStone','facing'),eraHint:2}),
 m({id:'fort.stoneWall',family:'fort',name:'Stone curtain wall',parents:['build.stoneDressing'],skill:'building',minMastery:.25,evidence:[ev('practice:dressStone',2)],trial:proto({stone:12,seconds:80}),effect:bld('stonewall'),eraHint:2}),
 m({id:'arms.phalanx',family:'arms',name:'Phalanx',parents:['arms.spearDrill'],skill:'fighting',minMastery:.25,evidence:[ev('units:spearman',4)],trial:proto({wood:6,seconds:60}),effect:unit('hoplite'),eraHint:2}),
 m({id:'hull.plankedHull',family:'hull',name:'Planked hull',parents:['rig.sail'],skill:'shipwright',minMastery:.2,trial:proto({wood:20,items:{cordage:4},seconds:90,site:'dock'}),effect:gate('shipClass:trader'),eraHint:2}),
 m({id:'power.waterWheel',family:'power',name:'Water wheel',parents:['tool.grinding'],skill:'building',minMastery:.3,evidence:[ev('practice:grindGrainStation',6)],trial:proto({wood:20,stone:6,seconds:100}),effect:bld('watermill'),scarce:['flour'],eraHint:2}),
 // ---- Classical (eraHint 3) ----
 m({id:'build.colonnade',family:'build',name:'Columns and lintels',parents:['build.stoneDressing'],skill:'building',minMastery:.3,evidence:[ev('practice:dressStone',4)],trial:proto({stone:16,items:{dressedStone:4},seconds:100}),effect:bld('temple'),eraHint:3}),
 m({id:'record.marketplace',family:'record',name:'Marketplace and weights',parents:['record.coinStriking'],skill:'trading',minMastery:.2,evidence:[ev('stock:coins',12)],trial:proto({wood:12,stone:6,seconds:80}),effect:bld('market'),eraHint:3}),
 m({id:'arms.pikeBlock',family:'arms',name:'Pike block',parents:['arms.phalanx'],skill:'fighting',minMastery:.3,evidence:[ev('units:hoplite',4)],trial:proto({wood:8,seconds:60}),effect:unit('pikeman'),eraHint:3}),
 m({id:'hull.merchantHull',family:'hull',name:'Decked merchant hull',parents:['hull.plankedHull'],skill:'shipwright',minMastery:.3,trial:proto({wood:30,items:{cloth:4,cordage:6},seconds:120,site:'dock'}),effect:gate('shipClass:merchantman'),eraHint:3}),
 // ---- Medieval (eraHint 4) ----
 m({id:'metal.carburising',family:'metal',name:'Carburising steel',parents:['metal.ironSmelting'],skill:'smithing',minMastery:.4,evidence:[ev('practice:consolidateIron',4)],needs:{items:['ironBloom','charcoal'],site:'forge'},trial:recipe('carburizeSteel'),effect:rec('carburizeSteel'),scarce:['bronze','tin'],refine:{uses:10,mastery:.6,tune:{kind:'tune',recipe:'carburizeSteel',param:'failure',factor:.8}},eraHint:4}),
 m({id:'metal.steelForging',family:'metal',name:'Steel blade forging',parents:['metal.carburising'],skill:'smithing',minMastery:.4,evidence:[ev('practice:carburizeSteel',2)],needs:{items:['steel'],site:'forge'},trial:recipe('forgeSteelBlades'),effect:rec('forgeSteelBlades'),eraHint:4}),
 m({id:'fort.keep',family:'fort',name:'Stone keep',parents:['fort.stoneWall'],skill:'building',minMastery:.4,evidence:[ev('built:stonewall',4)],trial:proto({stone:24,items:{dressedStone:6,lime:2},seconds:140}),effect:bld('keep'),eraHint:4}),
 m({id:'fort.moat',family:'fort',name:'Flooded moat',parents:['fort.stoneWall'],skill:'building',minMastery:.35,evidence:[ev('built:trench',2)],trial:proto({wood:4,stone:4,seconds:80}),effect:bld('moat'),eraHint:4}),
 m({id:'power.windmill',family:'power',name:'Windmill',parents:['power.waterWheel'],skill:'building',minMastery:.4,evidence:[ev('practice:grindGrainStation',12)],trial:proto({wood:24,items:{cloth:4},seconds:120}),effect:bld('windmill'),scarce:['flour'],eraHint:4}),
 m({id:'arms.mountedShock',family:'arms',name:'Mounted shock',parents:['herd.horseKeeping'],skill:'fighting',minMastery:.35,evidence:[ev('built:stables',1)],trial:proto({wood:4,items:{leather:2},seconds:80,site:'stables'}),effect:unit('cavalry'),eraHint:4}),
 m({id:'hull.cog',family:'hull',name:'Cog hull',parents:['hull.merchantHull'],skill:'shipwright',minMastery:.4,trial:proto({wood:40,items:{cloth:6,cordage:8},seconds:150,site:'dock'}),effect:gate('shipClass:cog'),eraHint:4}),
 // ---- Renaissance (eraHint 5) ----
 m({id:'build.inkhouse',family:'build',name:'Dedicated ink benches',parents:['fibre.gallInk'],skill:'building',minMastery:.4,evidence:[ev('practice:brewInk',2)],trial:proto({wood:8,stone:4,seconds:70,site:'fibreWorkshop'}),effect:bld('inkhouse'),eraHint:5}),
 m({id:'record.papermaking',family:'record',name:'Papermaking',parents:['fibre.handTwist'],skill:'toolmaking',minMastery:.45,evidence:[ev('practice:weaveCloth',8)],needs:{items:['cloth'],site:'fibreWorkshop'},trial:recipe('pressPaper'),effect:rec('pressPaper'),eraHint:5}),
 m({id:'record.bookbinding',family:'record',name:'Bookbinding',parents:['record.papermaking'],skill:'toolmaking',minMastery:.45,evidence:[ev('practice:pressPaper',2)],needs:{items:['paper'],site:'fibreWorkshop'},trial:recipe('bindBook'),effect:rec('bindBook'),eraHint:5}),
 m({id:'record.academy',family:'record',name:'Academy',parents:['record.bookbinding'],skill:'toolmaking',minMastery:.5,evidence:[ev('stock:book',2)],trial:proto({wood:20,stone:20,items:{book:2},seconds:150}),effect:bld('university'),eraHint:5}),
 m({id:'arms.powder',family:'arms',name:'Gunpowder',parents:['kiln.charcoalClamp'],skill:'smithing',minMastery:.45,evidence:[ev('practice:makeCharcoal',10)],needs:{items:['charcoal','straw','bone'],site:'kiln'},trial:recipe('grindGunpowder'),effect:rec('grindGunpowder'),eraHint:5}),
 m({id:'arms.firearmsDrill',family:'arms',name:'Firearms drill',parents:['arms.powder','arms.mixPowder'],skill:'fighting',minMastery:.45,evidence:[ev('practice:grindGunpowder',2)],trial:proto({items:{gunpowder:2},seconds:80}),effect:unit('arquebusier'),eraHint:5}),
 m({id:'hull.galleon',family:'hull',name:'Galleon hull',parents:['hull.cog'],skill:'shipwright',minMastery:.5,trial:proto({wood:60,items:{cloth:10,cordage:10},seconds:180,site:'dock'}),effect:gate('shipClass:galleon'),eraHint:5}),
 ...MODERN_METHOD_DEFS, // printing, steam mills, blown steel, drains (defs-modern.ts)
 ...ERAS_METHOD_DEFS, // writing, cut woods, early steam (defs-eras.ts): crafts that belong to no age
 ...LADDER_METHOD_DEFS, // ladder A/B recipes (defs-ladder.ts)
 ...BRIDGE_METHOD_DEFS, // F1 bridge ladder (defs-bridges.ts); gates read only with the forces layer
 ...SIEGE_METHOD_DEFS, // SIEGE1 riding and siege gates (defs-siege.ts); read only with state.siege
 ...FARM_METHOD_DEFS, // FARM1 farming practices (defs-farming.ts); read only with state.farmDepth
 ...SHIP_METHOD_DEFS, // SHP1 sectional ship sections (defs-ships.ts); read only with state.ships
 ...ELECTRIC_METHOD_DEFS, // ELEC1 Electric Age rows (defs-electric.ts); adjacent, counted and learned only with state.ladderF
 ...FUTURE_METHOD_DEFS, // the ages after steam (defs-future.ts); adjacent, counted and learned only with state.ladderG
 ...INDUSTRY_METHOD_DEFS, // LATE1 Industrial Age rows (defs-industrial.ts); adjacent, counted and learned only with state.ladderE
];
export const METHOD_BY_ID:ReadonlyMap<string,MethodDef>=new Map(METHOD_DEFS.map(d=>[d.id,d]));
export const methodDef=(id:string)=>METHOD_BY_ID.get(id);
export const isRootMethod=(d:MethodDef)=>d.parents.length===0;
/** Non-root methods: the ones that are learned and saved. */
export const LEARNED_METHODS:readonly MethodDef[]=METHOD_DEFS.filter(d=>!isRootMethod(d));
/** Children index: parent id -> defs that list it. */
export const METHOD_CHILDREN:ReadonlyMap<string,readonly MethodDef[]>=(()=>{const out=new Map<string,MethodDef[]>();for(const d of METHOD_DEFS)for(const p of d.parents){let a=out.get(p);if(!a)out.set(p,a=[]);a.push(d);}return out;})();

/** Table checks for tests: unknown parents, cycles, bounded tunes. Returns problems (empty = sound). */
export function methodTableProblems():string[]{
 const out:string[]=[];
 for(const d of METHOD_DEFS){
  for(const p of d.parents)if(!METHOD_BY_ID.has(p))out.push(`${d.id}: unknown parent ${p}`);
  const t=d.refine?.tune;if(t&&Math.abs(t.factor-1)>.25)out.push(`${d.id}: tune beyond 0.25`);
  if(d.effect.kind==='tune'&&Math.abs(d.effect.factor-1)>.25)out.push(`${d.id}: tune beyond 0.25`);
 }
 const seen=new Map<string,0|1|2>();
 const visit=(id:string,path:string[]):void=>{const s=seen.get(id);if(s===2)return;if(s===1){out.push(`cycle: ${[...path,id].join(' > ')}`);return;}seen.set(id,1);for(const p of METHOD_BY_ID.get(id)?.parents??[])visit(p,[...path,id]);seen.set(id,2);};
 for(const d of METHOD_DEFS)visit(d.id,[]);
 return out;
}
