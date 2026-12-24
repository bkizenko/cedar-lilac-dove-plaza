/**
 * Ladder A and B method rows (P5). Every ladder recipe is learned by practice in a methods game: the effect opens the real
 * recipe gate ('recipe:<id>', read by ladderAgeIssue and lateRecipeIssue only when state.methods exists), the trial runs the real
 * recipe, and evidence reads counters of the real chain (stock of the raw good, batches of the recipe before it).
 * eraHint equals the age each recipe needed before (ladderA.ts LADDER_RECIPE_AGE).
 * Real gunpowder is its own row ('arms.mixPowder'): in a ladder B world the stand-in is disabled, so it cannot be the parent.
 */
import type {MethodDef} from './schema';

const rec=(...recipes:string[])=>({kind:'openRecipe' as const,recipes:recipes as never});
const ev=(counter:string,amount:number)=>({counter,amount});
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const row=(r:Omit<MethodDef,'incentives'|'trial'|'effect'|'needs'>&{recipe:string;needs?:MethodDef['needs']}):MethodDef=>{
 const{recipe,needs,...rest}=r;return{incentives:ALL,needs:needs??{},trial:{recipe:recipe as never},effect:recipe==='brewInk'?rec(recipe,'brewInkAtInkhouse'):recipe==='saltCureMeat'?rec(recipe,'saltCureFish','saltCheese'):rec(recipe),...rest};
};

export const LADDER_METHOD_DEFS:readonly MethodDef[]=[
 row({id:'food.brineBoiling',family:'food',name:'Boiling brine into salt',parents:['kiln.pitFiring'],skill:'cooking',minMastery:.15,evidence:[ev('stock:brine',8),ev('practice:makeCharcoal',2)],needs:{items:['brine','charcoal'],site:'kiln'},recipe:'boilBrine',scarce:['saltLoaf'],eraHint:2}),
 row({id:'food.saltCuring',family:'food',name:'Salt curing',parents:['food.brineBoiling','food.smoking'],skill:'cooking',minMastery:.15,evidence:[ev('practice:boilBrine',1)],/* those who buy their salt learn it from the loaf */orElse:{unless:'food.brineBoiling',evidence:[ev('stock:saltLoaf',2)]},needs:{items:['saltLoaf','rawMeat'],site:'hearth'},recipe:'saltCureMeat',eraHint:2}),
 row({id:'metal.leadSmelting',family:'metal',name:'Smelting lead',parents:['metal.oreSmelting'],skill:'smithing',minMastery:.25,evidence:[ev('practice:smeltCopper',3),ev('stock:silverLeadOre',8)],needs:{items:['silverLeadOre','charcoal'],site:'forge'},recipe:'smeltLead',scarce:['lead'],eraHint:3}),
 row({id:'metal.cupellation',family:'metal',name:'Cupelling silver',parents:['metal.leadSmelting'],skill:'smithing',minMastery:.3,evidence:[ev('practice:smeltLead',2)],needs:{items:['lead','charcoal'],site:'forge'},recipe:'cupelSilver',scarce:['silver'],eraHint:3}),
 row({id:'metal.leadedBronze',family:'metal',name:'Leaded bronze',parents:['metal.alloying'],skill:'smithing',minMastery:.3,evidence:[ev('practice:castBronze',2),ev('practice:smeltLead',1)],needs:{items:['tin','lead','charcoal'],site:'forge'},recipe:'castLeadedBronze',scarce:['tin'],eraHint:3}),
 row({id:'kiln.tarKiln',family:'kiln',name:'Tar kiln (pitch)',parents:['kiln.charcoalClamp'],skill:'pottery',minMastery:.3,evidence:[ev('practice:makeCharcoal',4),ev('stock:pineKnots',10)],needs:{items:['pineKnots'],site:'kiln'},recipe:'burnPitch',scarce:['pitch'],eraHint:4}),
 row({id:'fibre.heavyRope',family:'fibre',name:'Heavy rope laying',parents:['fibre.handTwist'],skill:'weaving',minMastery:.3,evidence:[ev('stock:hemp',6),ev('stock:cordage',8)],needs:{items:['hemp'],site:'fibreWorkshop'},recipe:'twistHeavyRope',scarce:['heavyRope'],eraHint:4}),
 row({id:'fibre.sailcloth',family:'fibre',name:'Sailcloth weaving',parents:['fibre.handTwist'],skill:'weaving',minMastery:.3,evidence:[ev('stock:hemp',6),ev('practice:weaveCloth',4)],needs:{items:['hemp'],site:'fibreWorkshop'},recipe:'weaveSailcloth',scarce:['sailcloth'],eraHint:4}),
 row({id:'food.nitreBed',family:'food',name:'Nitre beds (saltpetre)',parents:['herd.penning','kiln.charcoalClamp'],skill:'herding',minMastery:.35,evidence:[ev('built:pen',1),ev('practice:makeCharcoal',6)],needs:{items:['straw','bone','charcoal'],site:'pen'},recipe:'leachNitreBed',scarce:['saltpetre'],eraHint:5}),
 row({id:'arms.mixPowder',family:'arms',name:'Mixing real gunpowder',parents:['food.nitreBed','kiln.charcoalClamp'],skill:'smithing',minMastery:.45,evidence:[ev('practice:leachNitreBed',2),ev('stock:sulphur',1)],needs:{items:['saltpetre','sulphur','charcoal'],site:'kiln'},recipe:'mixGunpowder',scarce:['gunpowder'],eraHint:5}),
 row({id:'fibre.woadDyeing',family:'fibre',name:'Woad dyeing (blue)',parents:['fibre.handTwist'],skill:'weaving',minMastery:.2,evidence:[ev('stock:woad',6),ev('practice:weaveCloth',3)],needs:{items:['woad','cloth'],site:'fibreWorkshop'},recipe:'dyeBlueCloth',scarce:['blueCloth'],eraHint:2}),
 row({id:'fibre.murexPurple',family:'fibre',name:'Murex purple dyeing',parents:['fibre.woadDyeing'],skill:'weaving',minMastery:.35,evidence:[ev('practice:dyeBlueCloth',2),ev('stock:murex',12)],needs:{items:['murex','cloth'],site:'fibreWorkshop'},recipe:'dyePurpleCloth',scarce:['purpleCloth'],eraHint:3}),
 row({id:'build.marbleSawing',family:'build',name:'Marble sawing and dressing',parents:['build.stoneDressing'],skill:'building',minMastery:.3,evidence:[ev('practice:dressStone',3),ev('stock:marble',6)],needs:{items:['marble'],site:'quarry'},recipe:'dressMarble',scarce:['marbleSlab'],eraHint:3}),
 row({id:'fibre.alumFixing',family:'fibre',name:'Alum fixing (broadcloth)',parents:['fibre.handTwist'],skill:'weaving',minMastery:.3,evidence:[ev('stock:alum',4),ev('practice:weaveWool',3)],needs:{items:['alum','woolCloth'],site:'fibreWorkshop'},recipe:'fixBroadcloth',scarce:['broadcloth'],eraHint:4}),
 row({id:'kiln.windowGlass',family:'kiln',name:'Window glass firing',parents:['kiln.charcoalClamp'],skill:'pottery',minMastery:.35,evidence:[ev('practice:makeCharcoal',4),ev('stock:glassSand',8)],needs:{items:['glassSand','charcoal'],site:'kiln'},recipe:'blowGlass',scarce:['glassPane'],eraHint:4}),
 row({id:'fibre.gallInk',family:'fibre',name:'Iron-gall ink',parents:['fibre.alumFixing'],skill:'weaving',minMastery:.4,evidence:[ev('practice:fixBroadcloth',2),ev('stock:oakGall',6)],needs:{items:['oakGall','ironMetal'],site:'fibreWorkshop'},recipe:'brewInk',scarce:['ink'],eraHint:5}),
];
