// R2: rivals re-arm after losses (no double-booked weapon makers, no stranded weapon jobs), rivals advance ages on their own
// population and a seeded pace (player AGE_COST untouched), and losing the player's hall is never a soft-lock.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {AGE_COST,UNITS} from '../src/game/constants.ts';
import {beginWeaponWork} from '../src/game/warfare.ts';
import {prepareRivalDefense} from '../src/game/rivalOperations.ts';
import {rivalAgePopulation,rivalAgeReadyAt,RIVAL_AGE_PACE} from '../src/game/rivalAges.ts';
import {tickRivalInvasion,activeCampaign,INVASION_DIFFICULTY} from '../src/game/rivalInvasion.ts';
import {answerEncounter} from '../src/game/encounters.ts';

function seeded(seed,fn){const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}}
/** A flat rival village with every Bronze institution and plenty of stock; `people` adult residents. */
function village(people,difficulty='normal'){
 const g=new Game();g.reset(123456,2,{difficulty});g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[];
 for(const [i,type] of ['townhall','hut','farm','warehouse','workshop'].entries())g.state.buildings.push(g.makeBld(type,i*14,38,1));
 for(let i=0;i<people;i++){const u=g.spawnUnit('worker',i%4,50+Math.floor(i/4),1);u.maturesAt=0;}
 Object.assign(g.tribe(1),{food:4000,wood:2000,stone:2000,copper:2000,iron:2000,age:0,spears:0,bows:0,blades:0});
 g.state.time=200;g.state.weather='clear';g.rebuildWalk();return g;
}

test('a rival weapon order never takes a resident who is holding a production batch',()=>{
 const g=village(3),[busy,free]=g.state.units;
 for(const u of g.state.units){u.order='idle';}
 for(const u of g.state.units.slice(1))u.order='build'; // only busy is order-eligible…
 busy.order='hold';busy.productionProjectId=999;busy.jobLock=true; // …but it is the maker of a batch
 assert.equal(beginWeaponWork(g,'spear',1),false,'the batch maker is not double-booked');
 assert.equal(busy.weaponWork,undefined);
 free.order='idle';
 assert.equal(beginWeaponWork(g,'spear',1),true);assert.ok(free.weaponWork,'a free resident takes the order instead');
});

test('a weapon job stranded off the bench is paused and resumed instead of blocking all later re-arming',()=>{
 const g=village(12),t=g.tribe(1);
 const maker=g.state.units[0];
 // The stranded state R1 saw: an unpaused job whose maker went back to gathering (batch release reset its order).
 maker.weaponWork={kind:'bow',progress:0,duration:60,workplace:g.state.buildings[0].id};maker.order='gather';
 t.aggro=.2; // bows
 assert.ok(prepareRivalDefense(g,1,5000),'re-arming proceeds');
 assert.ok(!maker.weaponWork.paused,'the paid job is resumed by its maker');
 assert.equal(maker.order,'hold');
 // and with the job held by a resident who cannot resume it, a different resident starts new work
 maker.order='build';maker.weaponWork.paused=false;
 const r2=prepareRivalDefense(g,1,5000);assert.ok(r2,JSON.stringify(g.state.units.map(u=>[u.order,!!u.weaponWork,u.carry,u.type])));
 assert.equal(maker.weaponWork.paused,true);
 assert.equal(g.state.units.filter(u=>u.weaponWork&&!u.weaponWork.paused).length,1,'one live job, held by another resident');
});

test('rival age gate: own population on a seeded pace; player AGE_COST unchanged; Super easy keeps the player gate',()=>{
 assert.deepEqual(AGE_COST[1],{food:160,wood:80,stone:32,pop:50});
 const n=village(0,'normal'),se=village(0,'super-easy');
 assert.equal(rivalAgePopulation(se,1),AGE_COST[1].pop);
 const need=rivalAgePopulation(n,1);assert.ok(need<AGE_COST[1].pop&&need>=RIVAL_AGE_PACE.normal.minPop,String(need));
 for(let a=2;a<=5;a++){assert.ok(rivalAgePopulation(n,a)>rivalAgePopulation(n,a-1));assert.ok(rivalAgeReadyAt(n,1,a)>rivalAgeReadyAt(n,1,a-1));}
 assert.equal(rivalAgeReadyAt(n,1,1),rivalAgeReadyAt(village(0,'normal'),1,1),'seeded: same world, same pace');
 const order=['super-easy','easy','normal','hard','survival','apocalypse'];
 for(let i=1;i<order.length;i++)assert.ok(rivalAgeReadyAt(village(0,order[i]),1,1)<rivalAgeReadyAt(village(0,order[i-1]),1,1),order[i]);

 const g=village(need,'normal');
 assert.match(g.ageUpIssue(1),/settling/,'too early in the world');
 g.state.time=rivalAgeReadyAt(g,1,1)+1;assert.equal(g.ageUpIssue(1),null,'own population at the seeded pace qualifies');
 g.state.units.pop();assert.match(g.ageUpIssue(1),/Need \d+ residents/);
 g.state.units.pop(); // institutions and reserves still apply
 while(g.popNow(1)<need)g.spawnUnit('worker',0,50,1);g.tribe(1).wood=0;assert.match(g.ageUpIssue(1),/timber/);
 // The player's gate is untouched.
 const p=village(0);for(const b of p.state.buildings)b.team=0;for(let i=0;i<need;i++)p.spawnUnit('worker',i%4,50,0);Object.assign(p.tribe(0),{food:4000,wood:2000,stone:2000});
 p.state.time=1e6;assert.match(p.ageUpIssue(0),/Need 50 residents/);
 // Super easy: the pace never lowers the bar below the player's population.
 const s=village(need,'super-easy');s.state.time=1e6;assert.match(s.ageUpIssue(1),/Need 50 residents/);
});

/** A worldgen-21 world with a founded player hall and a strong nearby rival (as in rival-invasion.test.mjs). */
function stage(seed=1){return seeded(seed*97+5,()=>{
 const g=new Game();g.reset(seed*7919+13,21,{size:1040,layout:'pangaea',difficulty:'hard'});g.enterIsland();g.checkVictory=()=>{};
 for(let i=0;i<3*150;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(1/3);}
 for(const b of g.state.buildings)if(b.team>0&&b.team!==3&&b.type==='townhall')b.build=1;
 const home=g.campOf(0);let ok=false;for(const r of [6,10,14,18,24,30,40])for(let i=0;i<16&&!ok;i++){const a=i/16*Math.PI*2;ok=g.placeBuilding('townhall',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);}
 assert.ok(ok,'player hall placed');for(const b of g.state.buildings)if(b.team===0)b.build=1;
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const rival=g.state.tribes.filter(t=>t.id>0&&t.id!==3).map(t=>t.id).sort((a,b)=>Math.hypot(g.campOf(a).x-hall.x,g.campOf(a).z-hall.z)-Math.hypot(g.campOf(b).x-hall.x,g.campOf(b).z-hall.z))[0];
 if(!g.state.buildings.some(b=>b.team===rival&&b.type==='townhall'&&b.hp>0)){const c=g.campOf(rival);let placed=false;for(const r of [4,8,12,16,24,32])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2;placed=g.placeBuilding('townhall',c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,rival);}assert.ok(placed,'rival hall');}
 for(const b of g.state.buildings)if(b.team===rival&&b.type==='townhall')b.build=1;
 const rh=g.campOf(rival);
 for(let i=0;i<20;i++){const u=g.spawnUnit('worker',rh.x+3+(i%6),rh.z+3+Math.floor(i/6),rival);u.maturesAt=0;if(i<14){u.militia=true;u.dmg=UNITS.spearman.dmg;u.range=UNITS.spearman.range;u.rof=UNITS.spearman.rof;}}
 g.tribe(rival).food=Math.max(g.tribe(rival).food,4000);g.state.time=INVASION_DIFFICULTY.hard.first+5;
 const watcher=g.spawnUnit('worker',hall.x+20,hall.z+20,rival);watcher.maturesAt=0; // one of them has seen the player's hall
 return {g,rival,hall};});}
/** After the hall is gone: the game is not lost while people live, a new hall can be founded free, and builders raise it. */
function refound(g,lost){
 delete g.checkVictory;g.checkVictory();assert.ok(!g.state.ended,'not lost while residents live: '+g.state.endReason);
 assert.ok(g.popNow(0)>0);
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0);
 const before={...g.tribe(0)};let placed=null;const said=new Set();const banner=g.banner.bind(g);g.banner=(t,s)=>{said.add(t);return banner(t,s);};
 for(const p of [lost,...people]){for(const r of [8,12,16,20,24,32,44,60])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
  if(g.placeBuilding('townhall',x,z,0))placed=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&b.id!==lost.id&&b.build<1);}if(placed)break;}
 g.banner=banner;assert.ok(placed,'a new hall can be founded: '+[...said].join(' / ')+' founding='+g.state.founding+' people='+people.length);
 assert.equal(g.tribe(0).wood,before.wood,'the founding hall is free');
 for(let i=0;i<3*240&&placed.build<1;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(1/3);}
 assert.ok(placed.build>0,`builders work on the new hall (${placed.build})`);
 assert.deepEqual(g.simulationErrors??[],[]);
}

test('after the player hall is captured the village can found a new hall (no soft-lock)',()=>seeded(77,()=>{
 const {g,rival,hall}=stage();g.state.conflict='quiet';tickRivalInvasion(g);const c=activeCampaign(g,rival);assert.ok(c);
 const army=g.state.units.filter(u=>u.team===rival&&u.militia).slice(0,6);for(const u of army){u.x=hall.x+4;u.z=hall.z+4;}
 c.phase='siege';c.since=g.state.time;c.armyIds=army.map(u=>u.id);c.initialArmy=army.length;g.makeHostile(rival);
 g.state.occupations=[{id:g.id(),hallId:hall.id,formerTeam:0,controllerTeam:rival,buildingIds:[hall.id],residentIds:[],guardIds:army.map(u=>u.id),phase:'held',holdSeconds:30,createdAt:g.state.time}];
 tickRivalInvasion(g);assert.equal(g.state.buildings.find(b=>b.id===hall.id).team,rival,'captured');
 g.agreeTruce(rival);for(const u of army){u.x=g.campOf(rival).x;u.z=g.campOf(rival).z;u.order='idle';u.target=null;}
 refound(g,hall);
}));

test('after the player hall is burned the village can found a new hall (no soft-lock)',()=>seeded(78,()=>{
 const {g,rival,hall}=stage();g.state.conflict='quiet';tickRivalInvasion(g);const c=activeCampaign(g,rival);assert.ok(c);
 c.phase='siege';c.since=g.state.time;c.armyIds=[];c.initialArmy=1;hall.hp=0;
 tickRivalInvasion(g);assert.equal(g.state.rivalInvasion.campaigns.find(x=>x.id===c.id).phase,'won');
 g.agreeTruce(rival);
 refound(g,hall);
}));
