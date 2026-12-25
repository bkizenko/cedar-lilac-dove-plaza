import {unrestOf} from '../src/game/rulersRuntime.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {Game} from '../src/game/sim.ts';
import {tickFocusMode} from '../src/game/focusModes.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {hearthLedger} from '../src/game/settlements/hearthCap.ts';
import {expansionHint} from '../src/game/settlements/expansion.ts';
import {reviewVolunteers,VOLUNTEER_RULES,offerExileParty,landWaitSeconds,closeParty,offerExpansionParty} from '../src/game/settlements/volunteers.ts';
// The flat fixture has no water, trees or food. Automatic settlers need all three.
function supplyDistrict(g){
 g.state.buildings.push(g.makeBld('well',-272,318,0));
 for(const [kind,x] of [['tree',-240],['forage',-213]])
  g.state[kind==='tree'?'trees':kind].push({kind,id:g.id(),x,z:318,y:4,amount:25,maxAmt:25,rich:1,regenT:0,scale:1});
 g.rebuildWalk();
}
const focus={kind:'town-focus',mode:'expansion'};
test('eager starts, explicit arrival policy persists independently of focus',()=>{
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();
 assert.equal(g.state.growthPolicy,'eager');
 assert.equal(isEngineDispatchCommand({...focus,mode:'arbitrary'}),false);
 assert.ok(applyEngineCommand(g,{kind:'growth-policy',policy:'stable'}).accepted);
 assert.equal(decodeGame(encodeGame(g)).state.growthPolicy,'stable');
});
test('expansion charters a single real site before a full hall, protects ordered workers and old growth choice',()=>{
 const {g,capPeople}=realmFixture({capResidents:11,farResidents:3});g.vision.fill(2);g.state.time=900;supplyDistrict(g);
 assert.equal(hearthLedger(g)[0].crowded,false);
 for(const u of capPeople)u.order='idle';
 capPeople[0].jobLock=true;capPeople[0].job='wood';capPeople[1].selected=true;
 g.setGrowthPolicy('welcome');assert.ok(applyEngineCommand(g,focus).accepted);
 const wood=g.tribe(0).wood;
 tickFocusMode(g);g.state.time+=24;tickFocusMode(g);
 const halls=g.state.buildings.filter(b=>b.type==='townhall');
 assert.equal(halls.length,3,JSON.stringify(g.state.settlements.parties));
 assert.equal(g.state.settlements.halls.find(r=>r.hall===halls[2].id).charter,'town');
 assert.ok(g.tribe(0).wood<wood||halls[2].plannedCost);
 assert.equal(capPeople[0].job,'wood');assert.equal(capPeople[1].order,'idle');assert.equal(g.state.growthPolicy,'welcome');
 assert.equal(g.state.focusMode,'expansion');
});
test('an outstanding land request is answered without a camera target, a food emergency delays approval',()=>{
 const {g,capPeople}=realmFixture({capResidents:14,farResidents:4});g.vision.fill(2);g.state.time=900;supplyDistrict(g);
 for(const u of capPeople)u.order='idle';
 reviewVolunteers(g);assert.equal(g.state.settlements.parties?.length,1);
 assert.ok(applyEngineCommand(g,focus).accepted);
 g.state.autoWorkEnabled=true;
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 for(const u of capPeople)u.hunger=65;
 assert.match(expansionHint(g),/Land request/);
 tickFocusMode(g);assert.equal(g.state.settlements.parties?.length,1);
 for(const u of capPeople)u.hunger=0;
 Object.assign(g.tribe(0),{food:500,foodLots:{provisions:500}});
 g.state.time+=20;tickFocusMode(g);
 assert.equal(g.state.settlements.parties?.length??0,0);
 assert.equal(g.state.settlements.halls.at(-1).charter,'town');
});

test('Expansion explains the remaining wait, then counts only free adults without issuing orders',()=>{
 const {g,cap,capPeople,far}=realmFixture({capResidents:11,farResidents:3});
 g.state.time=VOLUNTEER_RULES.landSeconds-90;
 g.state.settlements.offers=[{hall:cap.id,at:0},{hall:far.id,at:g.state.time-VOLUNTEER_RULES.realmLandSeconds+120}];
 for(const u of capPeople.slice(1))u.selected=true;
 const before=JSON.stringify(g.state);
 assert.match(expansionHint(g),/Old Hearth.*2 game min/);
 assert.equal(JSON.stringify(g.state),before);
 g.state.time+=120;
 assert.match(expansionHint(g),/1 of 2 adults free/);
 capPeople[1].selected=false;
 assert.match(expansionHint(g),/seeking volunteers/);
});

test('an eligible second town takes precedence over a busier capital',()=>{
 const {g,capPeople}=realmFixture({capResidents:17,farResidents:16});
 for(const u of capPeople)u.jobLock=true;
 assert.match(expansionHint(g),/Far Hearth.*seeking volunteers/);
});

test('housing beyond 125 places never raises the Expansion trigger above 100',()=>{
 const {g}=realmFixture({capResidents:99,farResidents:0});
 for(let i=0;i<32;i++)g.state.buildings.push(g.makeBld('hut',-250,10+i*10,0));
 assert.ok(hearthLedger(g)[0].capacity>125);
 assert.match(expansionHint(g),/expand at 100\b/);
});

test('a waterless clearing leaves one approved survey and spends no hall materials',()=>{
 const {g,capPeople}=realmFixture({capResidents:11,farResidents:3});
 g.vision.fill(2);g.state.time=900;
 for(const u of capPeople)u.order='idle';
 assert.ok(applyEngineCommand(g,focus).accepted);
 const wood=g.tribe(0).wood;
 tickFocusMode(g);g.state.time+=24;tickFocusMode(g);
 assert.equal(g.state.settlements.parties.length,1);
 const [p]=g.state.settlements.parties;
 assert.equal(p.approved,'town');assert.equal(p.survey,true);
 assert.equal(g.tribe(0).wood,wood);
 assert.equal(g.state.buildings.filter(b=>b.type==='townhall').length,2);
});

test('exile neither invents a land request nor restarts an existing land wait',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:11,farResidents:3,request:{rulersVersion:2}});
 g.vision.fill(2);supplyDistrict(g);
 for(const [i,u] of capPeople.entries())u.ageT=10+i;
 for(const u of g.state.units)if(u.homeHall!==cap.id)u.ageT=90;
 for(const u of capPeople)u.order='idle';
 const st=g.state.settlements;
 g.state.time=1000;
 st.unrestShifts=[{team:0,value:45-unrestOf(g,0).value,at:1000,fade:100000,cause:'test'}];
 const h=hearthLedger(g).find(h=>h.hall===cap.id);
 const exile=offerExileParty(g);assert.equal(exile?.motive,'exile');
 assert.equal(landWaitSeconds(g,h),0);
 assert.deepEqual(st.offers,[{hall:-1,at:1000}]);
 const land=offerExpansionParty(g,h);
 assert.ok(land?.found?.hall,land?.reason);
 assert.ok(exile.members.every(id=>g.state.units.find(u=>u.id===id).homeHall===cap.id));
 closeParty(g,exile);
 assert.equal(offerExileParty(g),undefined,'exile still has its own wait');
 g.state.time+=VOLUNTEER_RULES.offerSeconds;
 assert.ok(offerExileParty(g));
 assert.equal(landWaitSeconds(g,h),VOLUNTEER_RULES.landSeconds-VOLUNTEER_RULES.offerSeconds);
});
