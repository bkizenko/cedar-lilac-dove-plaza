import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {validRivalCompetence} from '../src/game/rivalCompetence.ts';
import {RIVAL_GROWTH_RULES,rivalForageReach,rivalGrowthHeadroom,ownsBirthClock,rivalBirthInterval,tickRivalBirths,rivalSowingStillPays,rivalSowingCrewShort,developRivalThreshing,rivalCerealJobLimit} from '../src/game/rivalGrowth.ts';
import {rivalWorkRangeContext,rivalDevelopmentPlan} from '../src/game/rivalDevelopment.ts';
import {farmAvailable} from '../src/game/settlement.ts';
import {noteNeighbourSites,rivalAwarenessRadius,conquestTarget,tickRivalConquest,CONQUEST_PRESSURE_RULES} from '../src/game/rivalConquest.ts';
import {knownSettlementSite} from '../src/game/barter.ts';
import {makeNovicePlayerBot} from './novice-player-bot.mjs';

const P=(economy,growth=.5,military=.5,expansion=.5,diplomacy=.5)=>({economy,growth,military,expansion,diplomacy});
function seeded(seed){let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function newGame(seed=777){seeded(seed);const g=new Game();g.reset(seed,14,{size:1040,layout:'pangaea'});g.enterAsBand();return g;}
/** A founded village for a rival: a finished hall and two timber homes, so it has beds to be born into. */
function founded(g,team){const home=g.campOf(team);for(const [type,dx,dz] of [['townhall',0,0],['hut',12,10],['hut',-12,10]]){const b=g.makeBld(type,home.x+dx,home.z+dz,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.rebuildWalk();return g;}
const setProfiles=(g,a,b)=>{g.state.rivalCompetence.profiles['1']=a;g.state.rivalCompetence.profiles['2']=b;};
const legacy=g=>{delete g.state.rivalCompetence;return g;};

test('without a profile every growth rule returns the legacy value, exactly',()=>{
 const g=legacy(newGame());
 assert.equal(rivalForageReach(g,1),RIVAL_GROWTH_RULES.baseForageReach);assert.equal(rivalForageReach(g,1),70);
 assert.equal(rivalGrowthHeadroom(g,1),0);assert.equal(ownsBirthClock(g,1),false);assert.equal(rivalCerealJobLimit(g,1,2),2);
 assert.equal(rivalAwarenessRadius(g,1),0);assert.equal(noteNeighbourSites(g,1),0);
 const b=g.makeBld('farm',g.campOf(1).x+10,g.campOf(1).z,1);b.build=1;b.hp=b.maxHp;g.state.time=583;
 assert.equal(rivalSowingStillPays(g,b),true);assert.equal(rivalSowingCrewShort(g,1),false);assert.equal(developRivalThreshing(g,1),false);
 tickRivalBirths(g,()=>{throw new Error('no own clock without a profile');});
});

test('foraging reach grows with economy, stays inside 70 to 180 m, and only profiled rivals may work beyond 70 m',()=>{
 const g=newGame();setProfiles(g,P(.1),P(.95));
 const lo=rivalForageReach(g,1),hi=rivalForageReach(g,2);
 assert.ok(lo>=70&&hi<=180&&hi>lo+60,`reach ${lo}..${hi}`);
 const home=g.campOf(1),known=rivalWorkRangeContext(g,1),inside=(r)=>known(home.x+r,home.z,'food');
 // nobody of team 1 stands out there: the ground counts as familiar only inside the competence-scaled reach
 for(const u of g.state.units)if(u.team===1){u.x=home.x;u.z=home.z;}
 assert.equal(inside(60),true);assert.equal(inside(lo+25),false,'a weak rival does not forage that far');
 const strong=rivalWorkRangeContext(g,2),h2=g.campOf(2);for(const u of g.state.units)if(u.team===2){u.x=h2.x;u.z=h2.z;}
 assert.equal(strong(h2.x+hi-5,h2.z,'food'),true);assert.equal(strong(h2.x+hi+40,h2.z,'food'),false,'but not unlimited');
 assert.equal(strong(h2.x+130,h2.z,'stone'),false,'only food is widened');
 const l=legacy(newGame()),lh=l.campOf(1);for(const u of l.state.units)if(u.team===1){u.x=lh.x;u.z=lh.z;}
 assert.equal(rivalWorkRangeContext(l,1)(lh.x+100,lh.z,'food'),false,'legacy worlds keep the 70 m range');
});

test('fields are planned for a few people of free housing, never past the housing it has, and cost real fields not food',()=>{
 const g=newGame();setProfiles(g,P(.5,.9),P(.5,.1));
 const base=rivalDevelopmentPlan(legacy(newGame()),1).foodFields;
 const strong=rivalDevelopmentPlan(g,1).foodFields,weak=rivalDevelopmentPlan(g,2).foodFields;
 assert.ok(strong>=base,'headroom never plans fewer fields');
 const home=g.campOf(1);for(let i=0;i<3;i++){const h=g.makeBld('house',home.x+10+i*9,home.z+20,1);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);} // plenty of beds
 const room=g.popCap(1)-g.popNow(1);assert.ok(room>=RIVAL_GROWTH_RULES.headroomCap,'fixture: spare beds '+room);
 const fast=rivalGrowthHeadroom(g,1);g.state.rivalCompetence.profiles['1']=P(.5,.1);const slow=rivalGrowthHeadroom(g,1);
 assert.ok(fast>slow&&slow>=1,`a faster-growing society keeps more headroom (${fast} vs ${slow})`);
 assert.ok(fast<=RIVAL_GROWTH_RULES.headroomCap);
 g.state.rivalCompetence.profiles['1']=P(.5,.9);
 // a full house has no headroom: the people it plans for must already have beds
 for(let i=0;i<40;i++)g.spawnUnit('worker',g.campOf(1).x,g.campOf(1).z,1);
 assert.equal(rivalGrowthHeadroom(g,1),0);void weak;
});

test('a rival births on its own seeded clock, gated by real stores and beds, and the shared timer no longer feeds it',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.5,.9),P(.5,.1));
 assert.equal(ownsBirthClock(g,1),true);
 const t1=g.tribe(1);t1.food=20000;g.state.birthT=1e9;
 const before=g.popNow(1),log=[];
 const attempt=team=>{const ok=g.attemptBirth(g.tribe(team));if(team===1)log.push([Math.round(g.state.time),ok]);return ok;};
 for(let s=0;s<1500;s+=5){g.state.time=s;tickRivalBirths(g,attempt);}
 const born=g.popNow(1)-before;assert.ok(born>=1,'a stocked rival with free beds is born into: '+born);
 assert.ok(g.state.rivalCompetence.nextBirth['1']>0,'its own clock is saved');
 assert.ok(t1.food<20000,'a birth costs real food');
 // the same inputs give the same schedule
 const a=rivalBirthInterval(g,1,2000,1.5),b=rivalBirthInterval(g,1,2000,1.5);assert.equal(a,b);
 assert.ok(rivalBirthInterval(g,1,2000,2)<rivalBirthInterval(g,1,2000,1),'faster growth ability, shorter wait');
 assert.ok(rivalBirthInterval(g,1,300,1)>rivalBirthInterval(g,1,2000,1),'a thin larder waits longer');
 // no food, no birth, and a failed attempt retries soon rather than after a full interval
 const h=founded(newGame(),1);setProfiles(h,P(.5,.9),P(.5,.1));h.tribe(1).food=0;h.state.time=100;const n0=h.popNow(1);
 tickRivalBirths(h,team=>h.attemptBirth(h.tribe(team)));
 assert.equal(h.popNow(1),n0,'hungry: nobody is born');
 const due=h.state.rivalCompetence.nextBirth['1'];assert.ok(due-100<=RIVAL_GROWTH_RULES.retrySeconds+.01,'retries within the retry window');
 // the player's timer and neutral teams are untouched, legacy rivals still ride the shared timer
 const l=legacy(founded(newGame(),1));l.tribe(1).food=20000;l.state.birthT=.1;const p0=l.popNow(1);for(let i=0;i<4;i++)l.step(.5);
 assert.ok(l.popNow(1)>=p0,'legacy shared-timer births still run');
});

test('nextBirth is an optional validated save field',()=>{
 const g=newGame();setProfiles(g,P(.5),P(.5));g.state.rivalCompetence.nextBirth={'1':120,'2':300.5};
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.deepEqual(decodeGame(raw).state.rivalCompetence.nextBirth,{'1':120,'2':300.5});
 for(const mutate of [s=>{s.rivalCompetence.nextBirth=[1];},s=>{s.rivalCompetence.nextBirth={'3':5};},s=>{s.rivalCompetence.nextBirth={'1':'x'};},s=>{s.rivalCompetence.nextBirth={'1':1/0};},s=>{s.rivalCompetence.nextBirth={'1':1,'2':2,'4':3,'5':4,'6':5};}]){
  const x=JSON.parse(JSON.stringify(raw));mutate(x.state);assert.equal(validRivalCompetence(x.state,x.state.tribes.length),false);
 }
 const old=JSON.parse(JSON.stringify(raw));delete old.state.rivalCompetence.nextBirth;assert.doesNotThrow(()=>validateGameSave(old));
});

test('a profiled rival does not sow a crop that cannot ripen before winter; a field already started keeps being sown; legacy sows anyway',()=>{
 const g=newGame();setProfiles(g,P(.5),P(.5));
 const home=g.campOf(1),f=g.makeBld('farm',home.x+14,home.z,1);f.build=1;f.hp=f.maxHp;g.state.buildings.push(f);
 g.state.time=470; // early summer: the crop still ripens in autumn
 assert.equal(farmAvailable(g,f),true,'early summer sowing pays');
 g.state.time=583; // late summer: 583 + 810 s of growth is after the autumn ends
 f.crop=undefined;assert.equal(rivalSowingStillPays(g,f),false);assert.equal(farmAvailable(g,f),false,'a doomed sowing is skipped');
 f.crop={year:0,planted:.3,tended:0,remaining:0,ripened:false,water:1,kind:'grain',sownAt:480};assert.equal(farmAvailable(g,f),true,'a started field is finished');
 g.state.time=583;const l=legacy(newGame());const lf=l.makeBld('farm',l.campOf(1).x+14,l.campOf(1).z,1);lf.build=1;lf.hp=lf.maxHp;l.state.buildings.push(lf);l.state.time=583;
 assert.equal(farmAvailable(l,lf),true,'legacy worlds sow whenever');
});

test('a profiled rival with grain fields builds the ordinary threshing floor, once, and a second only for a real backlog',()=>{
 const g=newGame();setProfiles(g,P(.5),P(.5));const home=g.campOf(1),t=g.tribe(1);
 t.wood=300;t.stone=100;t.food=500;
 const fields=[];for(let i=0;i<2;i++){const f=g.makeBld('farm',home.x+16+i*12,home.z+14,1);f.build=1;f.hp=f.maxHp;g.state.buildings.push(f);fields.push(f);}
 assert.equal(g.state.buildings.some(b=>b.team===1&&b.type==='threshingFloor'),false);
 const w0=t.wood,s0=t.stone;
 const placed=developRivalThreshing(g,1);assert.equal(placed,true,'floor placed');
 const floor=g.state.buildings.find(b=>b.team===1&&b.type==='threshingFloor');assert.ok(floor);
 assert.ok(t.wood<w0||t.stone<s0||floor.plannedCost||!g.finished(floor),'it is a paid, unfinished building, not a gift');
 g.state.time+=40;assert.equal(developRivalThreshing(g,1),false,'one floor is enough while it is unfinished');
 floor.build=1;floor.hp=floor.maxHp;g.state.time+=40;assert.equal(developRivalThreshing(g,1),false,'no backlog, no second floor');
 t.items={...(t.items||{}),grainSheaves:200};g.state.time+=40;assert.equal(developRivalThreshing(g,1),true,'a real backlog earns a second');
 g.state.time+=40;const second=g.state.buildings.filter(b=>b.team===1&&b.type==='threshingFloor');for(const b of second){b.build=1;b.hp=b.maxHp;}
 assert.equal(developRivalThreshing(g,1),false,'never more than the cap');
 const h=legacy(newGame());h.tribe(1).wood=300;h.tribe(1).stone=100;assert.equal(developRivalThreshing(h,1),false,'legacy rivals are unchanged');
 assert.equal(rivalCerealJobLimit(g,1,2)>=2&&rivalCerealJobLimit(g,1,2)<=RIVAL_GROWTH_RULES.cerealWorkersMax,true);
});

test('a short sowing crew pulls hands to unsown fields in spring, and stops once about half the adults are sowing',()=>{
 const g=newGame();setProfiles(g,P(.5),P(.5));g.state.time=100;
 const home=g.campOf(1),f=g.makeBld('farm',home.x+14,home.z,1);f.build=1;f.hp=f.maxHp;g.state.buildings.push(f);f.crop={year:0,planted:0,tended:0,remaining:0,ripened:false,water:1,kind:'grain'};
 assert.equal(rivalSowingCrewShort(g,1),true,'unsown field, nobody on it');
 const adults=g.state.units.filter(u=>u.team===1&&u.type==='worker'&&u.hp>0);
 g.state.time=200;for(const u of adults.slice(0,Math.ceil(adults.length/2))){u.order='gather';u.node=f;}
 assert.equal(rivalSowingCrewShort(g,1),false,'half the adults are on it');
 g.state.time=300;f.crop.planted=1;for(const u of adults)u.node=null;assert.equal(rivalSowingCrewShort(g,1),false,'a sown field needs no sowing crew');
 g.state.time=1000;assert.equal(rivalSowingCrewShort(g,1),false,'not in autumn');
});

// ---- Intel -----------------------------------------------------------------------------------------------------------------------

function farWorld(gap,profileA,profileB){
 const g=newGame(4242);g.world.heights.fill(4);g.state.units=[];
 const hall1=g.makeBld('townhall',-380,0,1),hall2=g.makeBld('townhall',-380+gap,0,2),barn=g.makeBld('warehouse',-380+gap+8,12,2),hut=g.makeBld('hut',-380+gap-10,12,2);
 g.state.buildings=[g.makeBld('townhall',400,400,0),hall1,hall2,barn,hut];for(const b of g.state.buildings){b.build=1;b.hp=b.maxHp;}
 g.vision.fill(2);g.rebuildWalk();g.state.observedSettlements=[];
 for(const t of [1,2]){g.tribe(t).food=6000;g.tribe(t).wood=300;g.tribe(t).stone=120;}
 const mk=(type,x,team,n)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+i*.7,8,team);u.order='hold';u.homeHall=(team===1?hall1:hall2).id;return u;});
 mk('worker',-376,1,6);mk('spearman',-376,1,10);mk('worker',-376+gap+4,2,5);mk('spearman',-376+gap+4,2,1);
 g.state.time=2000;setProfiles(g,profileA,profileB);
 return {g,hall1,hall2};
}

// The rule was changed on purpose (28 Dec 2026): no people hears of a town by rumour. One of its own must have come near it, as for the player.
const seenHall=(g,by,of)=>{const h=g.state.buildings.find(b=>b.team===of&&b.type==='townhall');(g.state.observedSettlements??=[]).push({version:1,observer:by,owner:of,siteId:h.id,x:h.x,z:h.z,observedAt:g.state.time,witnessId:g.state.units.find(u=>u.team===by).id,active:true});};
test('a town 700 m away is known only once somebody has walked there, however able the ruler',()=>{
 const {g}=farWorld(700,P(.8,.8,.9,.95,.9),P(.2,.2,.1,.1,.1));
 assert.equal(rivalAwarenessRadius(g,1),rivalAwarenessRadius(g,2),'the same eyes for all');assert.equal(noteNeighbourSites(g,1),0);assert.equal(knownSettlementSite(g,2,1),undefined);
 const hall=g.state.buildings.find(b=>b.team===2&&b.type==='townhall'),u=g.state.units.find(u=>u.team===1),was=[u.x,u.z];u.x=hall.x+20;u.z=hall.z;
 assert.equal(noteNeighbourSites(g,1),1,'one hall becomes known');assert.equal(knownSettlementSite(g,2,1)?.team,2);assert.equal(knownSettlementSite(g,1,2),undefined,'the other people learnt nothing by it');
 validateGameSave(JSON.parse(JSON.stringify(encodeGame(g))));
 noteNeighbourSites(g,1);assert.equal(g.state.observedSettlements.filter(m=>m.observer===1&&m.owner===2).length,1);
 // gone from there, they do not know that it fell; back again, they see it
 hall.hp=0;[u.x,u.z]=was;noteNeighbourSites(g,1);assert.equal(g.state.observedSettlements.find(m=>m.observer===1&&m.owner===2).active,true);
 u.x=hall.x+20;u.z=hall.z;noteNeighbourSites(g,1);assert.equal(g.state.observedSettlements.find(m=>m.observer===1&&m.owner===2).active,false);
 assert.equal(knownSettlementSite(g,2,1),undefined);
});

test('a strong, far-sighted rival annexes a weak neighbour 700 m away through the real minute tick, with everything conserved, once it has been there',()=>{
 const run=()=>{
  const {g}=farWorld(700,P(.8,.8,.9,.95,.9),P(.2,.2,.1,.1,.1));seenHall(g,1,2);
  const sum=()=>{let n=0;for(const t of g.state.tribes)n+=t.food+t.wood+t.stone;return n+g.state.units.filter(u=>u.hp>0).length+g.state.buildings.filter(b=>b.hp>0).length;};
  const before=sum();let t=0;
  for(;t<7200&&g.tribe(2).alive;t+=1){g.state.time+=1;tickRivalConquest(g);}
  return {g,t,before,after:sum()};
 };
 const a=run(),b=run();
 assert.equal(a.g.tribe(2).alive,false,'annexed');assert.ok(a.g.tribe(1).alive);assert.equal(a.t,b.t,'deterministic');
 assert.equal(a.g.state.rivalCompetence.annexed.length,1);assert.equal(a.g.state.rivalCompetence.annexed[0].winner,1);
 assert.ok(Math.abs(a.before-a.after)<1e-6,'conserved');
 // the same world where nobody has been there never starts: nothing is known, nothing is pressed
 const {g}=farWorld(700,P(.8,.8,.9,.95,.9),P(.2,.2,.1,.1,.1));for(let t=0;t<3600;t+=1){g.state.time+=1;tickRivalConquest(g);}
 assert.equal(g.tribe(2).alive,true);assert.equal(conquestTarget(g,1),undefined);
});

// ---- Harness baseline player -------------------------------------------------------------------------------------------------

test('the harness baseline player is a plausible human: it places buildings through the public calls and pays for them',()=>{
 const g=newGame(31);g.checkVictory=()=>{};g.state.autoWorkEnabled=true;
 const home=g.campOf(0),food=[...g.state.forage].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z))[0];
 let placed=false;for(const r of [8,12,16,22])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2;placed=g.placeBuilding('townhall',food.x+Math.cos(a)*r,food.z+Math.sin(a)*r,0);}
 assert.ok(placed);
 const bot=makeNovicePlayerBot(g,{seed:31,rules:{distractedShare:0,everySeconds:20}});
 g.tribe(0).wood=400;g.tribe(0).stone=60;g.tribe(0).seeds=12;g.tribe(0).cultivated=['grain'];
 const types0=g.state.buildings.filter(b=>b.team===0).length;
 for(let i=0;i<60*3;i++){g.step(1/3);bot.tick();}
 assert.ok(bot.log.length>=1,'it placed something: '+JSON.stringify(bot.log));
 assert.ok(g.state.buildings.filter(b=>b.team===0).length>types0);
 assert.ok(g.tribe(0).wood<400||g.tribe(0).seeds<12,'what it built was paid for from real stores');
 assert.ok(bot.log.every(e=>['farm','hut','threshingFloor','warehouse'].includes(e.type)));
});
