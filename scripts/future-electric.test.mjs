// The Electric Age played from both sides: one wire and what stops with it, oil in few hands and the tap, bread or powder from air, worn fields, planes, tanks, stores that blow up.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved,atStores} from './helpers/future.mjs';
import {gridOf,powerAt} from '../src/game/ladder/power.ts';
import {serviceOn} from '../src/game/ages/serving.ts';
import {serviceLine,planAgeBuilding,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {eraIllness} from '../src/game/eras/hooks.ts';
import {agePeace} from '../src/game/ages/runtime.ts';
import {farmYieldFactor,notifyFarmWork,notifyCropYear} from '../src/game/extensions.ts';
import {seamAt,isFed,wornOf,shutTap,reviewTap,thirst,ELECTRIC} from '../src/game/eras/electric/index.ts';
import {shutOff} from '../src/game/eras/electric/tap.ts';
import {planAir} from '../src/game/eras/electric/air.ts';
import {sendPlanes,sortieIssue,inAir,FLIGHTS} from '../src/game/eras/flights.ts';
import {outOfReach} from '../src/game/eras/work.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {proposeTradeOffer,tradeNeed} from '../src/game/tradeNeeds.ts';
import {societyRelation,declareSocietyHostility} from '../src/game/societyRelations.ts';
import {invasionModifiers} from '../src/game/invasionModifiers.ts';
import {wreck,burstStore} from '../src/game/eras/strikes.ts';
import {productionIssue} from '../src/game/production.ts';
import {HANDS} from '../src/game/eras/industrial/hands.ts';
import {UNITS} from '../src/game/constants.ts';
const appetite=(g,a,b)=>invasionModifiers.reduce((n,m)=>n+m(g,a,b),0);
for(const team of [0,1]){const who=team?'a rival':'the player';
test(`${who}: pumps, sewers, radio and cold store live on one wire, and stop with it`,()=>{
 const f=town(team,7),{g,t}=f;f.power(2);const cold=f.add('coldStore');f.add('waterworks');f.add('sewageWorks');f.add('radioStation');t.survival.waterLiters=300;t.items.fertiliser=12;const sick=eraIllness(g,team),loss=foodSpoilage(g,team);
 work(f,'runPumps');work(f,'cleanSewage');work(f,'broadcast');assert.ok(eraIllness(g,team)<sick*.4);assert.ok(agePeace(g,team).why.some(w=>/radio/.test(w)));
 const litres=t.survival.waterLiters;run(g,40,()=>t.survival.waterLiters>litres+40);assert.match(serviceLine(g,cold),/Cold\./);
 for(const b of g.state.buildings)if(b.type==='powerStation')wreck(g,b,1e6,'bombed');g.state.time+=1;
 assert.equal(gridOf(g,team).supply,0);assert.equal(serviceOn(g,team,'runPumps'),false);assert.ok(Math.abs(eraIllness(g,team)-(sick-2*HANDS.smoke))<1e-9,'foul water is back; two bombed stations no longer smoke');assert.ok(foodSpoilage(g,team)>loss,'it thaws');assert.match(serviceLine(g,cold),/Thawing/);
 // the way out: engines of one's own, the most needed first, while the fuel lasts
 Object.assign(t.items,{engineSet:1,motorFuel:1});g.state.time+=1;assert.equal(gridOf(g,team).own.size,1);assert.equal(serviceOn(g,team,'runPumps'),true);assert.equal(powerAt(g,cold),0);
 run(g,120,()=>t.items.motorFuel<1);assert.ok(g.state.future.burnt>0);t.items.motorFuel=0;g.state.time+=1;assert.equal(serviceOn(g,team,'runPumps'),false);
});
test(`${who}: a switch house carries the wire past its reach, and everything behind it hangs on it`,()=>{
 const f=town(team,7),{g}=f;f.power();const far=f.at('waterworks',24+130,20);assert.equal(powerAt(g,far),0);assert.equal(outOfReach(g,team)?.id,far.id);
 const hub=f.at('substation',24+70,20);g.state.time+=1;assert.equal(powerAt(g,far),1);assert.equal(outOfReach(g,team),undefined);wreck(g,hub,1e6,'bombed');g.state.time+=1;assert.equal(powerAt(g,far),0);
});
test(`${who}: a well empties its seep; fuel from it, or dearly from coal`,()=>{
 const f=town(team,7),{g,t}=f;f.power();const well=f.at('oilWell',60,60),n=f.seam('oil',66,60,20);f.add('refinery');
 work(f,'pumpOil');assert.equal(t.items.crudeOil,12);assert.equal(n.amount,8);work(f,'refineFuel');assert.equal(t.items.motorFuel,6);assert.equal(t.items.crudeOil,4);
 n.amount=0;assert.equal(seamAt(g,well),undefined);assert.match(productionIssue(g,'pumpOil',well.id,f.people[2].id),/run dry/);const used=()=>g.state.production.metrics.consumed.coal??0,coal=used(),fuel=t.items.motorFuel;work(f,'fuelFromCoal');
 // The books of the works, not the heap: a rival's people also dig and burn coal while the batch runs.
 assert.ok(used()-coal>=14);assert.ok(t.items.motorFuel>=fuel+4);assert.ok(t.productionPractice.fuelFromCoal.batches>=1);
});
test(`${who}: bread from air: fed fields give half as much again, wear out, and foul the water; the same works makes powder`,()=>{
 const f=town(team,7),{g,t}=f;f.power();f.add('nitrogenWorks');const farm=f.at('farm',-40,70),before=farmYieldFactor(g,farm,'grain'),ill=eraIllness(g,team);
 work(f,'fixNitrogen');assert.equal(t.items.fertiliser,8);notifyFarmWork(g,f.people[0],farm,0,1,true);assert.ok(isFed(g,farm));assert.ok(t.items.fertiliser<8);
 assert.ok(farmYieldFactor(g,farm,'grain')>=before*1.49);assert.ok(eraIllness(g,team)>ill);
 for(let y=0;y<6;y++){notifyCropYear(g,farm,{year:y,planted:1,remaining:0,ripened:true});assert.equal(isFed(g,farm),false);t.items.fertiliser=8;notifyFarmWork(g,f.people[0],farm,0,1,true);}
 assert.ok(wornOf(g,farm)>.5);assert.ok(farmYieldFactor(g,farm,'grain')<before*1.2,'worn soil eats the gain');const back=saved(g);assert.ok(wornOf(back,back.state.buildings.find(b=>b.id===farm.id))>.5);
 t.items.fertiliser=0;for(let y=0;y<4;y++)notifyCropYear(g,farm,{year:9+y,planted:1,remaining:0,ripened:true});assert.ok(wornOf(g,farm)<.5,'rest mends it');
 t.items.charcoal=2;t.items.gunpowder=0;work(f,'fixPowder');assert.equal(t.items.gunpowder,8);
});
test(`${who}: planes find the power station and one blow darkens the town; waiting planes and warning change it`,()=>{
 const f=town(team,7),{g,t}=f,foe=team?0:1;f.power();const base=f.add('airfield'),o=f.other(foe,260,40);f.meet(team,foe);const ps=o.at('powerStation',20,20),lamp=o.at('waterworks',34,20);Object.assign(o.t.items,{dynamo:1,steamEngine:1,coal:50,copperWire:9});g.vision.fill(1);
 declareSocietyHostility(g,team,foe);assert.match(sortieIssue(g,base,'bomb',ps,3),/planes/);Object.assign(t.items,{aeroplane:5,motorFuel:20,shell:12});g.state.time+=1;assert.equal(powerAt(g,lamp),1);
 assert.ok(sendPlanes(g,base,'bomb',foe,ps,4));assert.equal(t.items.aeroplane,1);assert.equal(t.items.shell,4);assert.equal(inAir(g,team).length,1);const back=saved(g);assert.equal(inAir(back,team).length,1,'a save keeps them in the air');
 run(g,60,()=>inAir(g,team).length===0);assert.ok(ps.hp<=0||ps.hp<ps.maxHp*.6);assert.equal(t.items.aeroplane,5,'nobody met them');if(ps.hp<=0)assert.equal(powerAt(g,lamp),0);assert.ok(societyRelation(g,foe,team).grievance>0);
 // now they are met
 o.at('airfield',-30,30);o.at('powerStation',-30,50);Object.assign(o.t.items,{aeroplane:8,motorFuel:20,dynamo:2});g.state.time+=1;t.items.shell=12;assert.ok(sendPlanes(g,base,'bomb',foe,lamp,4));run(g,60,()=>inAir(g,team).length===0);assert.ok(t.items.aeroplane<5,'some did not come back');
});
test(`${who}: a tank is steel, an engine and fuel; without fuel it stands still`,()=>{
 const f=town(team,7),{g,t}=f;f.power(2);f.add('armourWorks');Object.assign(t.items,{steel:10,engineSet:1});work(f,'buildTank');assert.equal(t.items.tank,1);
 const u=g.spawnUnit('tank',0,70,team);t.items.motorFuel=3;run(g,12,()=>u.speed===UNITS.tank.speed);t.items.motorFuel=0;run(g,12,()=>u.speed<1);
});
test(`${who}: an arsenal that burns takes its neighbours`,()=>{
 const f=town(team,7),{g,t}=f,a=f.at('arsenal',80,80),near=f.at('hut',90,80),far=f.at('hut',150,80);t.items.shell=30;const hp=near.maxHp;burstStore(g,a);assert.ok(near.hp<hp*.6);assert.equal(far.hp,far.maxHp);assert.ok(t.items.shell<15);
});
}
test('the tap: whoever holds oil can shut it; the buyer runs dry, holds a grudge, and looks at the well',()=>{
 const f=town(1,7),{g,t}=f;f.power();const o=f.other(2,240,40);f.meet(1,2);o.at('refinery',20,20);Object.assign(o.t.items,{motorFuel:60});o.at('oilWell',40,20);f.seam('oil',285,60,300);
 f.add('airfield');Object.assign(t.items,{aeroplane:3,engineSet:2,silver:12,coins:200,motorFuel:0});assert.ok(tradeNeed(g,1,'motorFuel')>0);assert.ok(thirst(g,1)>.9);
 for(const[a,b]of[[1,2],[2,1]])Object.assign((g.state.societyRelations??=[],g.state.societyRelations.find(r=>r.from===a&&r.to===b)??g.state.societyRelations[g.state.societyRelations.push({from:a,to:b,known:true,trust:.5,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:1})-1]),{known:true});
 const calm=appetite(g,1,2);assert.ok(shutTap(g,2,1,true));assert.equal(shutOff(g,2,1,'motorFuel'),true);assert.equal(shutOff(g,2,1,'wood'),false);assert.equal(proposeTradeOffer(g,1,2,'silver','motorFuel').reason,'embargo');
 assert.ok(appetite(g,1,2)>calm+.2,'dry tanks make war look better');assert.ok(societyRelation(g,1,2).grievance>=.1);
 // a ruler shuts it over a grudge and opens it when that fades
 shutTap(g,2,1,false);const r=g.state.societyRelations.find(r=>r.from===2&&r.to===1);r.grievance=.6;reviewTap(g,2);assert.equal(shutOff(g,2,1,'crudeOil'),true);r.grievance=.1;reviewTap(g,2);assert.equal(shutOff(g,2,1,'crudeOil'),false);
 assert.equal(shutOff(saved(g),2,1,'motorFuel'),false);
});
test('the player decides on the building itself: the tap on the refinery, planes at the base; a stale answer does nothing',()=>{
 const f=town(0,7),{g,t}=f;f.power();const ref=f.add('refinery'),base=f.add('airfield');f.other(1,240,40);f.meet(0,1);(g.state.societyRelations??=[]).push({from:0,to:1,known:true,trust:.5,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:1});
 const shut=choicesFor(g,ref).find(c=>/Sell no oil/.test(c.label));assert.ok(shut);assert.equal(answerEraChoice(g,shut.id).ok,true);assert.equal(shutOff(g,0,1,'motorFuel'),true);assert.ok(choicesFor(g,ref).some(c=>/again/.test(c.label)));assert.equal(answerEraChoice(g,shut.id).ok,false);
 const look=choicesFor(g,base).find(c=>/look/.test(c.label));assert.match(look.blocked,/plane/);Object.assign(t.items,{aeroplane:1,motorFuel:4});assert.equal(answerEraChoice(g,look.id).ok,true);assert.equal(inAir(g,0).length,1);
 run(g,60,()=>inAir(g,0).length===0);assert.ok(g.state.structureReports.some(r=>r.observer===0&&r.site.team===1),'they told what they saw');assert.equal(answerEraChoice(g,'era:nothing:0:x'),undefined);
});
test('a rival with the need builds and works these places itself, and sends its planes at an enemy',()=>{
 const f=town(1,7,46),{g,t}=f;f.power(3);f.seam('oil',70,90,300);const o=f.other(0,260,40);f.meet(1,0);
 const built=[];for(let i=0;i<14;i++){Object.assign(t,{wood:900,stone:900,iron:200,copper:200});Object.assign(t.items,{steel:40,coal:300,copperWire:60,book:6,paper:6,gunpowder:20,crudeOil:20});const k=planAgeBuilding(g,1);if(!k)break;const b=g.state.buildings.at(-1);b.build=1;b.hp=b.maxHp;g.rebuildWalk();g.state.time+=1;built.push(k);}
 for(const k of ['oilWell','refinery','waterworks'])assert.ok(built.includes(k),`${k} in ${built}`);
 const works=new Set();run(g,60,()=>{atStores(f);workAgeBuildings(g,1);for(const p of g.state.production?.projects??[])if(p.team===1)works.add(p.recipe);return works.size>=2;});
 f.add('airfield');declareSocietyHostility(g,0,1);o.at('powerStation',20,20);Object.assign(t.items,{aeroplane:4,motorFuel:20,shell:12});g.state.time+=1;assert.equal(planAir(g,1),true,'first a look');run(g,60,()=>inAir(g,1).length===0);
 g.state.time+=200;assert.equal(planAir(g,1),true);assert.equal(inAir(g,1)[0].kind,'bomb');assert.equal(planAir(g,1),false,'one flight at a time');
});
