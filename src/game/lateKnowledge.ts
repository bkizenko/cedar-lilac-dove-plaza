import {matchesWorkplace} from './workplaceTypes';
import type {Game} from './sim';
import type {KnowledgeTopic,KnowledgeActionResult} from './knowledge';
import {productionIssue,beginProduction,type ProductionRecipe} from './production';
import {LATE_AGE_RULES as R} from './lateAgeRules';
import type {BldType} from './types';
import {NITRE_RULES} from './ladder/nitre';
import {NAVAL_RULES} from './ladder/navalStores';
import {DYE_RULES} from './ladder/dyeMarble';
import {MEDIEVAL_RULES} from './ladder/medieval';
import {INDUSTRY_RULES} from './ladder/industry';
import {ELECTRIC_RULES} from './ladder/electric';
import {gridOf} from './ladder/power';
/** Medieval steel and Renaissance paper: topics report only physical evidence (stock, delivered batches). Reading grants nothing. */
const sites=(g:Game,type:BldType)=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&matchesWorkplace(b.type,type)&&g.finished(b));
function proposal(g:Game,recipe:ProductionRecipe,type:BldType,missing:string){
 const list=sites(g,type),site=list.find(b=>!productionIssue(g,recipe,b.id));
 return{site,reason:site?null:list.length?productionIssue(g,recipe,list[0].id):missing};
}
const batches=(g:Game,recipe:string)=>g.tribe(0).productionPractice?.[recipe as 'smeltIron']?.batches||0;
export function lateKnowledgeTopics(g:Game):KnowledgeTopic[]{
 const t=g.tribe(0);if(!t)return[];const out:KnowledgeTopic[]=[],age=t.age;
 if(age>=R.steelMinAge){
  const bloom=t.items?.ironBloom||0,steel=t.items?.steel||0,done=batches(g,'carburizeSteel'),p=proposal(g,'carburizeSteel','forge','Finish a forge to carburize bloom');
  out.push({id:'late-steel',title:'Steel from bloom',need:'Iron edges and tools dull and bend; charcoal-soaked bloom can be made harder.',stage:done?'proven':steel||bloom?'observation':'need',
   observation:`${bloom} bloom home · ${t.items?.charcoal||0} charcoal · ${steel} steel held`,experiment:`${R.steelBloomPerBatch} bloom + ${R.steelCharcoalPerBatch} charcoal → ${R.steelPerBatch} steel · ${R.steelWorkSeconds}s at a forge.`,
   result:`${done} steel batches physically delivered`,adoption:`Steel-edged blades (${R.steelBladeSteel} steel + ${R.steelBladeCharcoal} charcoal → ${R.steelBladeCount}) are taken first when arming and hit about 12% harder; nothing appears without bloom, charcoal and a smith.`,
   metrics:{bloomAtCache:bloom,steel,charcoal:t.items?.charcoal||0,batches:done},actions:[{id:'late:steel',label:'Carburize bloom into steel',blockedReason:p.reason},{id:'late:blades',label:'Forge steel-edged blades',blockedReason:proposal(g,'forgeSteelBlades','forge','Finish a forge').reason},...(!sites(g,'forge').length?[{id:'place:forge',label:'Choose a forge site',blockedReason:null}]:[])],limitation:'Needs iron processing adopted first; steel farm tools are not made yet.'});
 }
 if(age>=R.paperMinAge){
  const cloth=t.items?.cloth||0,paper=t.items?.paper||0,done=batches(g,'pressPaper'),p=proposal(g,'pressPaper','fibreWorkshop','Finish a clothing shelter to press paper');
  out.push({id:'late-paper',title:'Paper from rags',need:'Records on clay and cordage are heavy and slow to copy; light sheets could carry methods.',stage:done?'proven':paper||cloth?'observation':'need',
   observation:`${cloth} woven cloth home · ${paper} paper held`,experiment:`${R.paperClothPerBatch} cloth + ${R.paperWaterLiters} L water → ${R.paperPerBatch} paper · ${R.paperWorkSeconds}s at a clothing shelter.`,
   result:`${done} paper batches physically delivered`,adoption:`Books (${R.bookPaper} paper + ${R.bookWood} log each) speed practised work by ${(R.bookBonus*100).toFixed(1)}% each up to ${(R.bookCap*100).toFixed(0)}%, doubled with a finished university.`,
   metrics:{cloth,paper,books:t.items?.book||0,batches:done},actions:[{id:'late:paper',label:'Press paper from cloth',blockedReason:p.reason},{id:'late:book',label:'Copy and bind a book',blockedReason:proposal(g,'bindBook','fibreWorkshop','Finish a clothing shelter').reason},...(!sites(g,'fibreWorkshop').length?[{id:'place:fibreWorkshop',label:'Choose a clothing shelter site',blockedReason:null}]:[])],limitation:'Books are held stock and can be lost or taken; method-record copying on paper is not modelled.'});
 }
 if(age>=R.paperMinAge){
  const real=g.state.ladderB===1,recipe:ProductionRecipe=real?'mixGunpowder':'grindGunpowder';
  const coal=t.items?.charcoal||0,straw=t.items?.straw||0,bone=t.items?.bone||0,powder=t.items?.gunpowder||0,petre=t.items?.saltpetre||0,sulphur=t.items?.sulphur||0,done=batches(g,recipe),p=proposal(g,recipe,'kiln','Finish a kiln to grind powder');
  if(real){
   const N=NITRE_RULES,beds=batches(g,'leachNitreBed'),bed=proposal(g,'leachNitreBed','pen','Finish a pen with penned animals to lay a nitre bed');
   out.push({id:'late-powder',title:'Gunpowder',need:'Walls and pikes meet a weapon that kills at a distance; it needs saltpetre from nitre beds and sulphur from a vent.',stage:done?'proven':powder||petre||sulphur?'observation':'need',
    observation:`${petre} saltpetre · ${sulphur} sulphur · ${coal} charcoal · ${powder} powder held`,experiment:`Nitre bed: ${N.bedStraw} straw + ${N.bedBone} bones + ${N.bedCharcoal} charcoal in a pen with ${N.minAnimals}+ animals → ${N.saltpetreOut} saltpetre · ${N.bedSeconds}s. Mix: ${N.powderSaltpetre} saltpetre + ${N.powderSulphur} sulphur + ${N.powderCharcoal} charcoal → ${N.powderOut} powder · ${N.powderSeconds}s at a kiln.`,
    result:`${beds} nitre beds and ${done} powder batches physically delivered`,adoption:`Arquebusiers train at the barracks for ${R.powderPerSoldier} powder each plus food, wood and iron. Sulphur is dug at vents; without it, trade for it.`,
    metrics:{saltpetre:petre,sulphur,charcoal:coal,gunpowder:powder,nitreBeds:beds,batches:done},actions:[{id:'late:nitre',label:'Lay a nitre bed in a pen',blockedReason:bed.reason},{id:'late:powder',label:'Mix gunpowder',blockedReason:p.reason}],limitation:'Cast bronze guns and magazine fires are not modelled yet; saltpetre depends on penned animals.'});
  }else out.push({id:'late-powder',title:'Gunpowder',need:'Walls and pikes meet a weapon that kills at a distance; it needs a stock of powder.',stage:done?'proven':powder||coal?'observation':'need',
   observation:`${coal} charcoal · ${straw} straw · ${bone} bones · ${powder} powder held`,experiment:`${R.powderCharcoal} charcoal + ${R.powderStraw} straw + ${R.powderBone} bones → ${R.powderPerBatch} powder · ${R.powderSeconds}s at a kiln (stand-in for saltpetre and sulphur; this older world has no sources).`,
   result:`${done} powder batches physically delivered`,adoption:`Arquebusiers train at the barracks for ${R.powderPerSoldier} powder each plus food, wood and iron.`,
   metrics:{charcoal:coal,straw,bone,gunpowder:powder,batches:done},actions:[{id:'late:powder',label:'Grind gunpowder',blockedReason:p.reason}],limitation:'Saltpetre and sulphur sources are not modelled in older worlds; the stand-in inputs are real stock.'});
 }
 if(age>=NAVAL_RULES.minimumAge&&g.state.ladderB===1){
  const knots=t.items?.pineKnots||0,pitch=t.items?.pitch||0,hemp=t.items?.hemp||0,rope=t.items?.heavyRope||0,cloth=t.items?.sailcloth||0,done=batches(g,'burnPitch')+batches(g,'twistHeavyRope')+batches(g,'weaveSailcloth');
  out.push({id:'late-naval',title:'Pitch and hemp',need:'Long hulls leak at the seams and big rigs need heavy rope; pine tar and hemp are the naval stores.',stage:done?'proven':pitch||rope||cloth||knots||hemp?'observation':'need',
   observation:`${knots} pine knots · ${pitch} pitch · ${hemp} hemp · ${rope} heavy rope · ${cloth} sailcloth held`,experiment:`Tar kiln: ${NAVAL_RULES.knotsPerBatch} pine knots → ${NAVAL_RULES.pitchOut} pitch + ${NAVAL_RULES.tarCharcoalOut} charcoal. Fibre workshop: ${NAVAL_RULES.ropeHemp} hemp → ${NAVAL_RULES.ropeOut} heavy rope, or ${NAVAL_RULES.clothHemp} hemp → ${NAVAL_RULES.clothOut} sailcloth.`,
   result:`${done} naval-store batches physically delivered`,adoption:'A sea cog or a great galley is laid down only with pitch, cable and canvas in store.',
   metrics:{pineKnots:knots,pitch,hemp,heavyRope:rope,sailcloth:cloth,batches:done},actions:[{id:'late:pitch',label:'Burn pitch',blockedReason:proposal(g,'burnPitch','kiln','Finish a kiln for a tar kiln').reason},{id:'late:rope',label:'Lay heavy rope',blockedReason:proposal(g,'twistHeavyRope','fibreWorkshop','Finish a clothing shelter').reason},{id:'late:sailcloth',label:'Weave sailcloth',blockedReason:proposal(g,'weaveSailcloth','fibreWorkshop','Finish a clothing shelter').reason}],limitation:'Hull rot and deep-keel caulking come with ship sections; pitch is spent at commissioning for now.'});
 }
 if(age>=DYE_RULES.woadAge&&g.state.ladderC===1){
  const D=DYE_RULES,it=(t.items||{}) as Record<string,number|undefined>,woad=it.woad||0,murex=it.murex||0,marble=it.marble||0,blue=it.blueCloth||0,purple=it.purpleCloth||0,slabs=it.marbleSlab||0;
  const done=batches(g,'dyeBlueCloth')+batches(g,'dyePurpleCloth')+batches(g,'dressMarble');
  out.push({id:'late-dyes',title:'Dyes and marble',need:'Plain cloth and rough stone sell cheaply; woad, shell purple and dressed marble are what neighbours pay for.',stage:done?'proven':woad||murex||marble||blue||purple||slabs?'observation':'need',
   observation:`${woad} woad · ${murex} murex · ${marble} marble · ${blue} blue cloth · ${purple} purple cloth · ${slabs} slabs held`,experiment:`Fibre workshop: ${D.blueWoad} woad + ${D.blueCloth} cloth → ${D.blueCloth} blue cloth (Iron); ${D.purpleMurex} murex + ${D.purpleCloth} cloth → ${D.purpleCloth} purple cloth (Classical). Quarry: ${D.marbleBlocks} marble → ${D.slabOut} slabs (Classical).`,
   result:`${done} dye and marble batches physically delivered`,adoption:'Blue and purple cloth and marble slabs are trade goods; nothing appears without delivered plants, shells, stone and cloth.',
   metrics:{woad,murex,marble,blueCloth:blue,purpleCloth:purple,marbleSlab:slabs,batches:done},actions:[{id:'late:dyeblue',label:'Dye cloth with woad',blockedReason:proposal(g,'dyeBlueCloth','fibreWorkshop','Finish a clothing shelter').reason},{id:'late:dyepurple',label:'Dye cloth with murex',blockedReason:proposal(g,'dyePurpleCloth','fibreWorkshop','Finish a clothing shelter').reason},{id:'late:marble',label:'Dress marble slabs',blockedReason:proposal(g,'dressMarble','quarry','Finish a quarry').reason}],limitation:'Marble slabs face temples, town halls, universities and finished wonders; dyed cloth hangs in the hall, robes the ruler and goes out as gifts or trade (adorn command). Each adds a fixed prestige row.'});
 }
 if(age>=MEDIEVAL_RULES.medievalAge&&g.state.ladderD===1){
  const M=MEDIEVAL_RULES,it=(t.items||{}) as Record<string,number|undefined>,alum=it.alum||0,sand=it.glassSand||0,gall=it.oakGall||0,broad=it.broadcloth||0,panes=it.glassPane||0,ink=it.ink||0;
  const done=batches(g,'fixBroadcloth')+batches(g,'blowGlass')+batches(g,'brewInk');
  out.push({id:'late-glass-ink',title:'Broadcloth, glass and ink',need:'Rough wool, sand and gall nuts sell cheaply; fast-dyed broadcloth, window glass and ink are what halls, churches and scribes pay for.',stage:done?'proven':alum||sand||gall||broad||panes||ink?'observation':'need',
   observation:`${alum} alum · ${sand} glass sand · ${gall} oak galls · ${broad} broadcloth · ${panes} panes · ${ink} ink held`,experiment:`Fibre workshop: ${M.broadAlum} alum + ${M.broadWool} wool cloth → ${M.broadOut} broadcloth (Medieval); ${M.inkGall} oak galls + ${M.inkIron} iron → ${M.inkOut} ink (Renaissance). Kiln: ${M.glassSand} glass sand + ${M.glassCharcoal} charcoal → ${M.glassOut} panes (Medieval).`,
   result:`${done} broadcloth, glass and ink batches physically delivered`,adoption:'Broadcloth, window panes and ink are trade goods; panes glaze halls and temples, broadcloth hangs as tapestry and ink with paper seals a charter (adorn command). Nothing appears without delivered stock.',
   metrics:{alum,glassSand:sand,oakGall:gall,broadcloth:broad,glassPane:panes,ink,batches:done},actions:[{id:'late:broadcloth',label:'Fix broadcloth with alum',blockedReason:proposal(g,'fixBroadcloth','fibreWorkshop','Finish a clothing shelter').reason},{id:'late:glass',label:'Fire window glass',blockedReason:proposal(g,'blowGlass','kiln','Finish a kiln').reason},{id:'late:ink',label:'Brew iron-gall ink',blockedReason:proposal(g,'brewInk','fibreWorkshop','Finish a clothing shelter').reason}],limitation:'Glass is panes only: no lenses, mirrors or stained glass. Ink is not yet consumed by the book recipe.'});
 }
 if(age>=INDUSTRY_RULES.cokeAge&&g.state.ladderE===1){
  const I=INDUSTRY_RULES,it=(t.items||{}) as Record<string,number|undefined>,coal=it.coal||0,coke=it.coke||0,pig=it.pigIron||0,engines=it.steamEngine||0,rifles=it.rifle||0;
  const done=batches(g,'cokeCoal')+batches(g,'smeltPigIron')+batches(g,'castSteamEngine')+batches(g,'boreRifles'),industrial=age>=I.industrialAge;
  out.push({id:'late-industry',title:'Coal, coke and iron',need:'Charcoal eats the woods and the bloomery makes iron a lump at a time; coal from the hill seams, baked to coke, keeps a blast furnace running and pours iron by the ton.',stage:done?'proven':coal||coke||pig?'observation':'need',
   observation:`${coal} coal · ${coke} coke · ${pig} pig iron · ${engines} steam engines · ${rifles} rifles held`,experiment:`Kiln: ${I.cokeCoal} coal → ${I.cokeOut} coke. Ironworks: ${I.pigOre} iron ore + ${I.pigCoke} coke → ${I.pigOut} pig iron (Renaissance). Industrial Age: ${I.engineIron} pig iron + ${I.engineSteel} steel + ${I.engineBronze} bronze + ${I.engineCoke} coke → 1 steam engine; ${I.rifleSteel} steel + ${I.rifleCoke} coke → ${I.rifleOut} rifles.`,
   result:`${done} coke, iron, engine and rifle batches physically delivered`,adoption:industrial?'Steam engines send steam packets to sea (coal every voyage, any wind); rifles and powder arm riflemen at the barracks. Nothing appears without delivered stock.':`The Industrial Age opens when an ironworks stands and ${I.advanceCoke} coke and ${I.advancePigIron} pig iron are held in store (kept, not spent).`,
   metrics:{coal,coke,pigIron:pig,steamEngine:engines,rifle:rifles,batches:done},actions:[{id:'late:coke',label:'Bake coke',blockedReason:proposal(g,'cokeCoal','kiln','Finish a kiln').reason},{id:'late:pigiron',label:'Smelt pig iron',blockedReason:proposal(g,'smeltPigIron','ironworks','Finish an ironworks').reason},{id:'late:engine',label:'Cast a steam engine',blockedReason:proposal(g,'castSteamEngine','ironworks','Finish an ironworks').reason},{id:'late:rifles',label:'Bore rifles',blockedReason:proposal(g,'boreRifles','ironworks','Finish an ironworks').reason}],limitation:'No railways, factories or steam mills yet: engines drive ships only. Smoke and coal dust are not modelled.'});
 }
 if(age>=ELECTRIC_RULES.powerAge&&g.state.ladderF===1){
  const E=ELECTRIC_RULES,it=(t.items||{}) as Record<string,number|undefined>,wire=it.copperWire||0,dyn=it.dynamo||0,lamps=it.arcLamp||0,sets=it.telegraphSet||0,grid=gridOf(g,0);
  const done=batches(g,'drawCopperWire')+batches(g,'castDynamo')+batches(g,'makeArcLamp')+batches(g,'makeTelegraphSet'),electric=age>=E.electricAge;
  out.push({id:'late-electric',title:'Wire, dynamos and current',need:'Steam and water turn shafts, and a shaft reaches only as far as its belts; current carried on copper wire lights a street at night and sends a message down the line faster than a rider.',stage:done?'proven':wire||dyn?'observation':'need',
   observation:`${wire} wire · ${dyn} dynamos · ${lamps} arc lamps · ${sets} telegraph sets held · grid ${grid.supply.toFixed(1)} kW supplied, ${grid.demand.toFixed(1)} kW drawn`,experiment:`Workshop: ${E.wireCopper} copper → ${E.wireOut} wire. Ironworks: ${E.dynamoWire} wire + ${E.dynamoPigIron} pig iron + ${E.dynamoSteel} steel → 1 dynamo. Electric Age, machine shop: ${E.lampWire} wire + ${E.lampCharcoal} charcoal + ${E.lampSteel} steel → ${E.lampOut} arc lamps; ${E.telegraphWire} wire + ${E.telegraphSteel} steel → 1 telegraph set.`,
   result:`${done} wire, dynamo, lamp and telegraph batches physically delivered`,adoption:electric?`A power station with a dynamo held makes ${E.steamKw} kW from a steam engine and coal, or the kW a river wheel gives there. Wired machine shops, telegraph offices and arc lamps share it; when draw exceeds supply machines slow together and lamps dim. Nothing appears without delivered stock.`:`The Electric Age opens when a power station stands and ${E.advanceWire} copper wire and ${E.advanceDynamo} dynamo are held in store (kept, not spent).`,
   metrics:{copperWire:wire,dynamo:dyn,arcLamp:lamps,telegraphSet:sets,batches:done},actions:[{id:'late:wire',label:'Draw copper wire',blockedReason:proposal(g,'drawCopperWire','workshop','Finish a workshop').reason},{id:'late:dynamo',label:'Wind a dynamo',blockedReason:proposal(g,'castDynamo','ironworks','Finish an ironworks').reason},{id:'late:lamp',label:'Make arc lamps',blockedReason:proposal(g,'makeArcLamp','machineShop','Finish a machine shop').reason},{id:'late:telegraph',label:'Wind a telegraph set',blockedReason:proposal(g,'makeTelegraphSet','machineShop','Finish a machine shop').reason}],limitation:'Grid is one network per society within wire reach of a station; no substations, batteries, or line losses. Lamps light posts only at night work and guard sight.'});
 }
 return out;
}
export function runLateKnowledgeAction(g:Game,id:string):KnowledgeActionResult{
 const [recipe,type,why]:[ProductionRecipe,BldType,string]|[undefined,undefined,undefined]=id==='late:steel'?['carburizeSteel','forge','Finish a forge']:id==='late:blades'?['forgeSteelBlades','forge','Finish a forge']:id==='late:powder'?[g.state.ladderB===1?'mixGunpowder':'grindGunpowder','kiln','Finish a kiln']:id==='late:nitre'?['leachNitreBed','pen','Finish a pen']:id==='late:dyeblue'?['dyeBlueCloth','fibreWorkshop','Finish a clothing shelter']:id==='late:broadcloth'?['fixBroadcloth','fibreWorkshop','Finish a clothing shelter']:id==='late:coke'?['cokeCoal','kiln','Finish a kiln']:id==='late:pigiron'?['smeltPigIron','ironworks','Finish an ironworks']:id==='late:engine'?['castSteamEngine','ironworks','Finish an ironworks']:id==='late:rifles'?['boreRifles','ironworks','Finish an ironworks']:id==='late:wire'?['drawCopperWire','workshop','Finish a workshop']:id==='late:dynamo'?['castDynamo','ironworks','Finish an ironworks']:id==='late:lamp'?['makeArcLamp','machineShop','Finish a machine shop']:id==='late:telegraph'?['makeTelegraphSet','machineShop','Finish a machine shop']:id==='late:glass'?['blowGlass','kiln','Finish a kiln']:id==='late:ink'?['brewInk','fibreWorkshop','Finish a clothing shelter']:id==='late:dyepurple'?['dyePurpleCloth','fibreWorkshop','Finish a clothing shelter']:id==='late:marble'?['dressMarble','quarry','Finish a quarry']:id==='late:pitch'?['burnPitch','kiln','Finish a kiln']:id==='late:rope'?['twistHeavyRope','fibreWorkshop','Finish a clothing shelter']:id==='late:sailcloth'?['weaveSailcloth','fibreWorkshop','Finish a clothing shelter']:id==='late:book'?['bindBook','fibreWorkshop','Finish a clothing shelter']:id==='late:paper'?['pressPaper','fibreWorkshop','Finish a clothing shelter']:[undefined,undefined,undefined];
 if(!recipe)return{accepted:false,reason:'Unknown late-age action'};
 const p=proposal(g,recipe,type,why);if(!p.site||p.reason)return{accepted:false,reason:p.reason||'No available maker'};
 const accepted=beginProduction(g,recipe,p.site.id);
 return{accepted,reason:accepted?'Inputs paid; an adult carries the batch and returns its actual output.':'This paid batch is no longer available'};
}
