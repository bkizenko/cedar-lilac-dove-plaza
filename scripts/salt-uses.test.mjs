// Uses of salt (docs/DESIGN-SALT.md): each one for the player and for a rival, with real goods, real workers and the real game loop.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {foodInventory,foodSpoilage,consumeAndSpoilFood} from '../src/game/pantry.ts';
import {beginProduction,tickProduction,productionIssue,PRODUCTION_RULES} from '../src/game/production.ts';
import {tickHusbandry} from '../src/game/husbandry.ts';
import {foodDemand} from '../src/game/settlement.ts';
import {reviewRivalFoodProcessing} from '../src/game/rivalFoodProcessing.ts';
import {reviewLocalCraft} from '../src/game/settlements/localWork.ts';
import {tradeNeed,tradeStock,tradeSurplus,tradeReserve,chooseTradeOffer,proposeTradeOffer} from '../src/game/tradeNeeds.ts';
import {sheetOf,forgetSheet} from '../src/game/commerce/worth.ts';
import {loadScoutProvisions} from '../src/game/scoutProvisions.ts';
import {loadExpeditionProvisions} from '../src/game/expeditionProvisions.ts';
import {enableWildCraft,tickWildCraft,wildStock} from '../src/game/wildCraft.ts';
import {addShorePans} from '../src/game/wildStores.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import {SALT_USE,saltHeld,saltNeed,saltNeeds,saltHands,spendSalt,herdSalted,fieldFed} from '../src/game/ladder/saltUses.ts';
/** One real batch by someone standing at the store, from loading to delivery. */
function batch(f,recipe){const {g,team}=f,b=g.state.buildings.find(b=>b.team===team&&b.type==='hearth');for(const u of f.people)u.order='idle';
 const u=f.people[0],at=g.interactionSpot(u,f.hall);Object.assign(u,{x:at.x,z:at.z});assert.equal(productionIssue(g,recipe,b.id,u.id),null);assert.equal(beginProduction(g,recipe,b.id,u.id),true);const p=g.state.production.projects.at(-1);assert.equal(p.recipe,recipe);run(g,300,()=>p.phase==='complete');}
const BOTH=[0,1],near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} is not ${b}`);
const food=(f,lots)=>{f.t.foodLots={...lots};f.t.food=Object.values(lots).reduce((a,b)=>a+b,0);};
const look=(g,s=SALT_USE.every)=>{runExtensionTicks(g,.1);g.state.time+=s;runExtensionTicks(g,s);};
const projects=(f,r)=>(f.g.state.production?.projects??[]).filter(p=>p.team===f.team&&p.recipe===r);

test('fish salted in a crock in the rain keeps many times longer than fresh fish, for player and rival',()=>{
 for(const team of BOTH){const f=ageFixture(team,2),{g,t}=f;f.add('hearth');food(f,{provisions:2000,fish:8});t.items={saltLoaf:1};g.state.weather='rain';
  batch(f,'saltCureFish');const lots=foodInventory(t);assert.equal(t.items.saltLoaf,0);assert.ok(lots.driedFish>7.9&&lots.driedFish<=8);assert.ok(lots.fish<.01);
  food(f,{driedFish:100});const kept=foodSpoilage(g,team);food(f,{fish:100});assert.ok(foodSpoilage(g,team)>kept*8);
  const b=g.state.buildings.find(b=>b.team===team&&b.type==='hearth');assert.match(productionIssue(g,'saltCureFish',b.id),/salt loaves/,'no salt, no salting');}
});
test('milk becomes a salted cheese that keeps when the milk would have turned',()=>{
 for(const team of BOTH){const f=ageFixture(team,2),{g,t}=f;f.add('hearth');food(f,{provisions:2000,milk:9});t.items={saltLoaf:1};
  batch(f,'saltCheese');assert.ok(foodInventory(t).cheese>2.9);assert.equal(t.items.saltLoaf,0);
  food(f,{cheese:100});const kept=foodSpoilage(g,team);food(f,{milk:100});assert.ok(foodSpoilage(g,team)>kept*10);}
});
test('Auto, a rival and a town of the player all reach for salt by themselves when food is safe, and cook at once when it is not',()=>{
 for(const hungry of [false,true]){
  const f=ageFixture(0,2),{g,t}=f;f.add('hearth');food(f,hungry?{fish:40}:{provisions:2900,fish:40});t.items={saltLoaf:3};g.state.autoWorkEnabled=true;for(const u of f.people)u.order='idle';
  run(g,90,()=>(g.state.production?.projects??[]).some(p=>p.team===0&&/Fish/.test(p.recipe)));
  assert.equal(projects(f,'saltCureFish').length>0,!hungry,hungry?'hungry people cook':'fed people salt');
  const r=ageFixture(1,2);r.add('hearth');food(r,hungry?{fish:40}:{provisions:2900,fish:40});r.t.items={saltLoaf:3};r.t.animalProcessingVersion=1;for(const u of r.people)u.order='idle';
  run(r.g,90,()=>{reviewRivalFoodProcessing(r.g,1);return (r.g.state.production?.projects??[]).some(p=>p.team===1);});
  assert.equal(projects(r,'saltCureFish').length>0,!hungry);
 }
 const c=ageFixture(1,2);c.add('hearth');food(c,{provisions:2900,milk:20});c.t.items={saltLoaf:1};c.t.animalProcessingVersion=1;for(const u of c.people)u.order='idle';
 run(c.g,90,()=>{reviewRivalFoodProcessing(c.g,1);return projects(c,'saltCheese').length>0;});
 const d=ageFixture(0,2);d.add('hearth');food(d,{provisions:2900,milk:20});d.t.items={saltLoaf:1};
 run(d.g,60,()=>{reviewLocalCraft(d.g,d.hall,d.g.state.buildings.filter(b=>b.team===0),d.people.slice(0,4));return projects(d,'saltCheese').length>0;});
});
test('raw and cleaned hides wait for the tanner as long as there is salt, and rot on the old day without it',()=>{
 for(const team of BOTH)for(const kind of ['rawHide','cleanHide']){const life=kind==='rawHide'?PRODUCTION_RULES.rawHideLifetimeSeconds:PRODUCTION_RULES.cleanHideLifetimeSeconds;
  const f=ageFixture(team,1),{g,t}=f;t.animalProcessingVersion=1;t.items={[kind]:6,saltLoaf:2};t.itemFreshness={[kind]:g.state.time};
  g.state.time+=life-1;tickProduction(g,0);assert.equal(t.items.saltLoaf,2,'nothing is spent early');
  g.state.time+=1;tickProduction(g,0);assert.equal(t.items[kind],6);assert.equal(t.items.saltLoaf,0,'one salt to four hides');
  g.state.time+=life;tickProduction(g,0);assert.equal(t.items[kind],0,'out of salt they rot');
  const n=ageFixture(team,1);n.t.animalProcessingVersion=1;n.t.items={[kind]:6};n.t.itemFreshness={[kind]:n.g.state.time};n.g.state.time+=life-1;tickProduction(n.g,0);assert.equal(n.t.items[kind],6);n.g.state.time+=1;tickProduction(n.g,0);assert.equal(n.t.items[kind],0);}
});
const goat=(g,pen,team,i)=>({id:g.id(),species:'goat',team,pen:pen.id,x:pen.x+i*.6-.5,y:pen.y,z:pen.z,facing:0,vx:0,vz:0,wanderT:100,fly:0,sex:i%2?'female':'male',born:g.state.time-5000,tamedAt:g.state.time,milk:0,pregnancy:0,lactatingUntil:g.state.time+900,hp:20,maxHp:20,hunger:5,thirstSeconds:0,foodConsumed:0,waterConsumedLiters:0,adultScale:1,scale:1});
test('a herd with a salt lick gives more milk and carries young faster; a herd without is as it was',()=>{
 for(const team of BOTH){const yieldOf=salt=>{const f=ageFixture(team,1),{g,t}=f;const pen=f.add('pen');pen.pasture={condition:1,feed:50,care:1};pen.penWater={liters:500};g.state.livestock=[0,1].map(i=>goat(g,pen,team,i));t.items=salt?{saltLoaf:salt}:{};g.state.survivalVersion=undefined;
   look(g);const on=herdSalted(g,team);for(let i=0;i<40;i++){g.state.time+=.5;tickHusbandry(g,.5);}const dam=g.state.livestock.find(a=>a.sex==='female');return{on,left:saltHeld(g,team),milk:dam.milk,young:dam.pregnancy,hp:dam.hp};};
  const bare=yieldOf(0),fed=yieldOf(6),little=yieldOf(3);assert.ok(bare.milk>0&&bare.young>0);near(fed.milk/bare.milk,SALT_USE.herd,.01);near(fed.young/bare.young,SALT_USE.herd,.01);
  assert.equal(fed.left,5);assert.equal(bare.hp,20,'no salt does no harm');assert.equal(little.left,3,'the last batch is kept for fish and hides');assert.equal(little.milk,bare.milk);}
});
test('people who live on bread enjoy it more with salt; meat and fish eaters do not spend any',()=>{
 for(const team of BOTH){const joy=(lots,salt)=>{const f=ageFixture(team,1);food(f,lots);f.t.items=salt?{saltLoaf:20}:{};delete f.t.foodExperience;look(f.g);consumeAndSpoilFood(f.g,team,1,10);return{h:f.t.foodExperience.hedons/f.t.foodExperience.nourishmentEaten,left:f.t.items.saltLoaf};};
  near(joy({bread:900},true).h/joy({bread:900},false).h,SALT_USE.table,1e-6);assert.ok(joy({bread:900},true).left<20);
  const meat=joy({driedMeat:900},true);assert.equal(meat.left,20);near(meat.h,joy({driedMeat:900},false).h);}
});
test('fighters who leave for a far place pack kept food, eat it instead of the larder at home, and bring back the rest',()=>{
 for(const team of BOTH){const f=ageFixture(team,2),{g,t}=f,u=f.people[0];food(f,{provisions:2900,driedFish:30});Object.assign(u,{militia:true,x:0,z:75,tx:0,tz:200,order:'attackmove'});
  const all=foodDemand(g,team);look(g);assert.deepEqual(u.ration,{kind:'driedFish',units:12});near(foodInventory(t).driedFish,18);assert.ok(foodDemand(g,team)<all,'home feeds one mouth less');
  const back=saved(g);assert.deepEqual(back.state.units.find(x=>x.id===u.id).ration,u.ration);
  const before=u.ration.units;look(g,5);assert.ok(u.ration.units<before);const left=u.ration.units;
  Object.assign(u,{x:0,z:44,tx:0,tz:44,order:'idle'});const store=foodInventory(t).driedFish;look(g,.0+SALT_USE.every);assert.equal(fieldFed(u),false);const got=foodInventory(t).driedFish-store;assert.ok(got>0&&got<left&&left-got<.5,'only what was eaten is gone');
  const w=ageFixture(team,2),v=w.people[0];food(w,{provisions:2900});Object.assign(v,{militia:true,x:0,z:75,tx:0,tz:200,order:'attackmove'});look(w.g);assert.equal(v.ration,undefined,'without kept food all is as before');}
});
test('scouts and explorers carry a quarter more when the pack is salted or dried food',()=>{
 for(const team of BOTH){const pack=lots=>{const f=ageFixture(team,1),u=f.people[0],d=f.hall;food(f,lots);const s=f.g.interactionSpot(u,d);Object.assign(u,{x:s.x,z:s.z});assert.equal(loadScoutProvisions(f.g,u),true);return{food:u.scoutProvisions.food,f};};
  const plain=pack({provisions:3000}),kept=pack({provisions:3000,driedFish:200});near(kept.food/plain.food,SALT_USE.pack,1e-6);near(foodInventory(kept.f.t).driedFish,200-kept.food,1e-6);near(kept.f.t.food,3200-kept.food,1e-6);if(team!==0)validateGameSave(encodeGame(kept.f.g));/* only other peoples send scouts with packs */
  const go=lots=>{const f=ageFixture(team,1),u=f.people[0];food(f,lots);const s=f.g.interactionSpot(u,f.hall);Object.assign(u,{x:s.x,z:s.z});assert.equal(loadExpeditionProvisions(f.g,u),true);near(f.t.food+u.expedition.food,Object.values(lots).reduce((a,b)=>a+b,0),1e-6);return u.expedition.food;};
  near(go({provisions:3000,driedMeat:200})/go({provisions:3000}),SALT_USE.pack,1e-6);}
});
test('salt wanted in trade rises with fish, hides, beasts and bread, and a people with none of these wants none',()=>{
 const want=(lots,items={},goats=0)=>{const f=ageFixture(1,2);food(f,lots);f.t.items=items;if(goats){const pen=f.add('pen');f.g.state.livestock=Array.from({length:goats},(_,i)=>goat(f.g,pen,1,i));}return tradeNeed(f.g,1,'saltLoaf');};
 const none=want({smokedMeat:900});assert.equal(none,0);const bread=want({bread:900}),fish=want({smokedMeat:900,fish:60}),herd=want({smokedMeat:900},{},14),hides=want({smokedMeat:900},{rawHide:12});
 assert.ok(bread>=1&&fish===5&&herd===3&&hides===3,JSON.stringify({bread,fish,herd,hides}));assert.equal(want({bread:900,fish:60},{rawHide:12},14),bread+fish+herd+hides-0);
 assert.equal(want({bread:900,fish:60},{saltLoaf:4}),bread+fish-4,'what is in store counts');assert.ok(want({fish:9000})<=SALT_USE.most);
});
test('a people with salt to spare sells it to one that needs it, by the ordinary bargain; Auto asks for it too',()=>{
 const f=ageFixture(1,2),{g}=f,inland=f.t,coast=g.tribe(2);food(f,{bread:1200,fish:48});inland.items={cloth:30};Object.assign(coast,{alive:true,age:2,food:900,foodLots:{smokedMeat:900},items:{saltLoaf:20}});
 g.state.buildings.push(g.makeBld('townhall',120,40,2));for(let i=0;i<6;i++)g.spawnUnit('worker',116+i,48,2);g.rebuildWalk();
 assert.ok(tradeNeed(g,1,'saltLoaf')>0);assert.equal(tradeNeed(g,2,'saltLoaf'),0);assert.ok(tradeSurplus(g,2,'saltLoaf')>=16);
 assert.ok(chooseTradeOffer(g,1,2).some(o=>o.get==='saltLoaf'&&o.give==='cloth'));assert.equal(chooseTradeOffer(g,2,1).some(o=>o.get==='saltLoaf'),false);
 (g.state.observedSettlements??=[]).push({observer:1,owner:2,hallId:g.state.buildings.at(-1).id,x:120,z:40,observedAt:g.state.time,active:true});
 const r=proposeTradeOffer(g,1,2,'cloth','saltLoaf');assert.equal(r.ok,true,r.reason);assert.ok(r.offer.get.amount>=2);
 const p=ageFixture(0,2);food(p,{bread:1200,fish:48});p.t.items={};assert.ok(sheetOf(p.g,0).rows.get('saltLoaf').need>0);p.t.items={saltLoaf:20};forgetSheet(p.g,0);assert.equal(sheetOf(p.g,0).rows.get('saltLoaf').need,0);
 assert.equal(tradeReserve(g,0,'saltLoaf'),0,'the player decides what to keep');
});
test('crude salt from a pan and loaves are one stock: sold, spent and counted once',()=>{
 for(const team of BOTH){const f=ageFixture(team,2),{g,t}=f;enableWildCraft(g);wildStock(g,team).salt=3;t.items={saltLoaf:2};assert.equal(tradeStock(g,team,'saltLoaf'),5);
  assert.equal(spendSalt(g,team,6),false);assert.equal(saltHeld(g,team),5);assert.equal(spendSalt(g,team,4),true);assert.equal(wildStock(g,team).salt,0);assert.equal(t.items.saltLoaf,1);}
});
test('hands go for salt only when food allows: none in want, one in enough, more in lasting plenty; never off food work',()=>{
 for(const team of BOTH){const f=ageFixture(team,1,30),{g}=f;food(f,{provisions:40});assert.equal(saltHands(g,team),0);food(f,{provisions:900});assert.equal(saltHands(g,team),1);food(f,{provisions:60000});assert.equal(saltHands(g,team),3);}
});
test('a people by the sea fetches salt itself, an inland one finds none; the site loses what the store gains',()=>{
 for(const team of BOTH){
  const make=(sea,provisions,job)=>{const f=ageFixture(team,1),{g}=f;enableWildCraft(g);const n=Math.round(Math.sqrt(g.world.heights.length)),S=g.world.size;g.world.waterY=0;
   if(sea)for(let j=0;j<n;j++)for(let i=0;i<n;i++)if((i/(n-1)-.5)*S>40)g.world.heights[j*n+i]=-6;g.rebuildWalk();food(f,{bread:provisions});g.state.autoWorkEnabled=true;g.state.wildCraft.sites=[];addShorePans(g,g.state.wildCraft.sites,g.campOf(team));
   const known=g.state.wildCraft.sites.map(s=>s);for(const s of known)g.spawnUnit('worker',s.x,s.z,team).order='hold';for(const u of f.people)Object.assign(u,job?{order:'gather',job:'food'}:{order:'idle'});
   const at=g.state.time;for(const dt of [0,13,13]){g.state.time+=dt;tickWildCraft(g,.01);}g.state.time=Math.max(at,g.state.time);return f;};
  const inland=make(false,2900);assert.equal(inland.g.state.wildCraft.sites.filter(s=>s.kind==='pan').length,0);assert.equal(inland.g.state.wildCraft.projects.length,0);
  const f=make(true,2900),{g}=f,sites=g.state.wildCraft.sites;assert.ok(sites.length>=1&&sites.length<=2,'pans on the shore');addShorePans(g,sites,g.campOf(team));assert.ok(sites.length<=2,'asking twice adds nothing');
  assert.equal(g.state.wildCraft.projects.filter(p=>p.recipe==='gatherSalt'&&p.team===team).length,1);const total=()=>sites.reduce((n,s)=>n+s.left,0),had=total(),used=()=>g.state.wildCraft.metrics.consumed.salt??0;
  g.state.weather='rain';run(g,400,()=>(g.state.wildCraft.metrics.produced.salt??0)>=2);assert.ok(saltHeld(g,team)+used()>=2);assert.ok(total()<had);validateGameSave(encodeGame(g));
  assert.equal(make(true,60).g.state.wildCraft.projects.length,0,'short of food nobody goes');assert.equal(make(true,2900,true).g.state.wildCraft.projects.length,0,'nobody leaves food work');}
});
test('old saves load as they were; the new fields round-trip and nonsense is dropped',()=>{
 const f=ageFixture(1,2),{g,t}=f;assert.equal(t.saltUse,undefined);const plain=encodeGame(g);assert.equal(JSON.stringify(plain).includes('saltUse'),false);const old=decodeGame(plain);assert.equal(old.tribe(1).saltUse,undefined);look(old);
 food(f,{bread:900,cheese:7});t.items={saltLoaf:20};look(g);assert.ok(t.saltUse.table>g.state.time);const back=saved(g);assert.deepEqual(back.tribe(1).saltUse,t.saltUse);assert.equal(back.tribe(1).foodLots.cheese,7);
 const raw=structuredClone(encodeGame(g));raw.state.tribes.find(x=>x.id===1).saltUse={herd:'x',table:1e99,other:1};raw.state.units[0].ration={kind:'gold',units:5};raw.state.units[1].ration={kind:'cheese',units:1e9};
 const fixed=decodeGame(raw);assert.deepEqual(Object.keys(fixed.tribe(1).saltUse),['table']);assert.ok(fixed.tribe(1).saltUse.table<=g.state.time+20000);assert.equal(fixed.state.units[0].ration,undefined);assert.equal(fixed.state.units[1].ration.units,SALT_USE.ration);
 g.state.time=t.saltUse.table+1;t.items={};look(g);assert.equal(t.saltUse,undefined,'it runs out');
});
