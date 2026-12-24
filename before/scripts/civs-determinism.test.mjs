// C2 civs-determinism: same seed, same reviews, rumours and landings; the runtime has no Math.random and no clock;
// with state.civs absent the hooks change nothing (default games and old saves stay as they are); saves round-trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seeded,world,run} from './civs-fixture.mjs';
import {tickCivs,onCivsEvent,seasonCheck,arrivalInputs} from '../src/game/civs/runtime.ts';
import {ARRIVAL_RULES} from '../src/game/civs/arrivals.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

const FILES=['runtime','successors','slotReset','landing','behaviour'].map(f=>`src/game/civs/${f}.ts`);
test('no Math.random, no wall clock in the runtime files; hooks registered',()=>{
 for(const f of FILES){const src=readFileSync(new URL('../'+f,import.meta.url),'utf8');assert.ok(!/Math\.random|Date\.now|performance\.now/.test(src),f);}
 const r=registeredExtensions();assert.ok(r.ticks.includes('civs:review'));assert.ok(r.societyEvents.includes('civs:events'));
});

/** Seasons forced forward on a settled world: everything the civs layer writes. */
function history(seed){return seeded(71,()=>{
 const g=world(seed,{warm:60}),s=g.state,log=[];
 for(let k=0;k<24;k++){
  s.time+=ARRIVAL_RULES.seasonSeconds;const r=seasonCheck(g);if(r)log.push(['rumour',r.id,r.kind,r.side,r.lands]);
  for(let w=0;w<15;w++){s.time+=30;tickCivs(g,30);}
 }
 return {log,civs:JSON.parse(JSON.stringify(s.civs)),tribes:s.tribes.map(t=>[t.id,t.name,t.alive])};
});}
test('same seed: the same reviews, rumours and landings',()=>{
 const a=history(8),b=history(8);
 assert.deepEqual(a.log,b.log);assert.deepEqual(a.civs,b.civs);assert.deepEqual(a.tribes,b.tribes);
 assert.ok(a.civs.records.length>0,'societies were reviewed');
});

test('inert without state.civs: the hooks do nothing and no civs field appears',()=>{seeded(72,()=>{
 const g=world(9,{civs:false,warm:30}),s=g.state;assert.equal(s.civs,undefined);
 const before=JSON.stringify(s),t0=s.time;
 for(let i=0;i<5;i++){s.time+=ARRIVAL_RULES.seasonSeconds;tickCivs(g,ARRIVAL_RULES.seasonSeconds);}
 onCivsEvent(g,{kind:'societyFell',team:1});
 s.time=t0;
 assert.ok(JSON.stringify(s)===before,'state unchanged');
 run(g,20);assert.equal(s.civs,undefined);
});});

test('civs records with C2 fields survive a save and load unchanged',()=>{seeded(73,()=>{
 const g=world(10,{warm:30}),s=g.state;
 const inp=arrivalInputs(g);assert.ok(inp.openLand>=0&&inp.openLand<=1);
 s.civs.records.push({team:1,phase:'arriving',vigour:.7,trend:0,causes:[],since:s.time,origin:'outland',arrivalId:4,phaseSince:s.time,kind:'exiles',offer:{until:s.time+400,claim:2},motive:'exile'});
 s.civs.noReuse=[2];s.civs.nextId=5;
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.deepEqual(back.state.civs,JSON.parse(JSON.stringify(s.civs)));
});});
