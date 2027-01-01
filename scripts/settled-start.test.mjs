import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions,sanitizeStartOptions}=await import('../src/game/startOptions.ts');
const {finalAge}=await import('../src/game/ladder/ladderE.ts');const {neighbourAge}=await import('../src/game/settledStart.ts');
const world=o=>{const g=new Game(77),t=Date.now();g.reset(77,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),...o})).request);console.log('# made in',Date.now()-t,'ms');g.started=true;g.awaitingStart=false;return g;};
const halls=(g,t)=>g.state.buildings.filter(b=>b.team===t&&b.type==='townhall'&&b.hp>0).length;
test('a world can begin in the Iron Age with towns, uneven neighbours and an end',()=>{
 const g=world({startAge:2,others:'mixed',lastAge:4});assert.equal(g.state.age,2);assert.equal(g.tribe(0).age,2);assert.equal(halls(g,0),1);assert.ok(g.popNow(0)>=16,String(g.popNow(0)));assert.equal(finalAge(g),4);
 const others=g.state.tribes.filter(t=>t.id!==0&&t.id!==3&&t.alive);console.log('#',others.map(t=>`${t.id}: age ${t.age} people ${g.popNow(t.id)} halls ${halls(g,t.id)} houses ${g.state.buildings.filter(b=>b.team===t.id).length}`).join(' | '));
 for(const t of others){assert.equal(t.age,neighbourAge(77,t.id,2,'mixed',4));if(t.age>0){assert.equal(halls(g,t.id),1);assert.ok(g.popNow(t.id)>=10);}}
 const at=g.state.time;for(let i=0;i<1500;i++){g.state.paused=false;g.step(.1);}assert.ok(g.state.time>at+140);console.log('#',g.state.tribes.map(t=>`${t.id}:${t.alive?g.popNow(t.id):'-'} food ${Math.round(t.food)}`).join(' | '));assert.deepEqual([...saved(g).state.tribes.map(t=>t.age)],g.state.tribes.map(t=>t.age));assert.equal((g.simulationErrors??[]).length,0,JSON.stringify(g.simulationErrors?.[0]));assert.ok(g.popNow(0)>=14);
});
test('the plain start is untouched, and the choice is kept',()=>{const r=newWorldArgs(coreStartOptions(defaultStartOptions())).request;assert.ok(!('startAge' in r)&&!('others' in r)&&!('lastAge' in r));
 const o=sanitizeStartOptions({...defaultStartOptions(),startAge:3,others:'ahead',lastAge:5});assert.deepEqual([o.startAge,o.others,o.lastAge],[3,'ahead',5]);assert.equal(sanitizeStartOptions({...defaultStartOptions(),startAge:5,lastAge:2}).lastAge,undefined);});

test('whoever begins in a later age has bread till near the harvest, water, and more fields, every people the same',async()=>{
 const {reserveSeconds}=await import('../src/game/settlement.ts'),{collectedWaterDemand}=await import('../src/game/survivalNeeds.ts');
 for(const age of [1,4,9]){const g=world({startAge:age,others:'same'});for(const t of g.state.tribes){if(!t.alive||t.id===3||g.popNow(t.id)<10)continue;const d=collectedWaterDemand(g,t.id),f=g.state.buildings.filter(b=>b.team===t.id&&b.type==='farm').length;console.log('#',age,t.id,'food',Math.round(reserveSeconds(g,t.id)),'water',Math.round((t.survival?.waterLiters??0)/d),'farms',f,'wells',g.state.buildings.filter(b=>b.team===t.id&&b.type==='well').length);
  assert.ok(reserveSeconds(g,t.id)>900);if(t.survival)assert.ok(t.survival.waterLiters/d>1000);assert.ok(f>=Math.min(5,1+age));}}
});

test('a grown town knows its home land and how to build a house, so there is room to build on the first day',()=>{
 const g=world({startAge:9,others:'same'}),h=g.campOf(0);let ok=0;for(let x=-60;x<=60;x+=10)for(let z=-60;z<=60;z+=10)if(g.placementIssue('house',h.x+x,h.z+z,0)===null)ok++;assert.ok(ok>30,String(ok));
 for(const t of g.state.tribes)if(t.alive&&t.id!==3&&g.popNow(t.id)>10)assert.ok(g.state.units.some(u=>u.team===t.id&&u.housingSkill?.demonstratedAt!==undefined));
});
