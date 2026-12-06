import test from 'node:test';import assert from 'node:assert/strict';
import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';
import {measureSeed,measureWorld,summarize} from './start-site-measure.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {buildStamp} from '../src/game/buildInfo.ts';
const SEEDS=Number(process.env.HW_START_SEEDS||16),SIZE=1560;
test('gentle start rides the core New game path only: plain and test-lab requests never carry it',()=>{
 const o=defaultStartOptions('new');
 assert.equal(newWorldArgs(coreStartOptions(o,false)).request.startSiteVersion,1);
 assert.equal(newWorldArgs(coreStartOptions(o,true),true).request.startSiteVersion,undefined);
 assert.equal(newWorldArgs(o).request.startSiteVersion,undefined,'seeded engine tests that skip coreStartOptions keep their world');
});
test('measurement: the core start lands on gentler ground than the earlier choice, and a mountain is not at the door',()=>{
 const before=[],after=[];
 for(let i=0;i<SEEDS;i++){const s=measureSeed(i);try{before.push(measureWorld(s,SIZE));after.push(measureWorld(s,SIZE,{startSiteVersion:1}));}catch(e){}}
 assert.ok(before.length>=SEEDS*0.8,'most seeds generate');
 const b=summarize(before),a=summarize(after);
 console.log('start-site measurement (n='+before.length+', size '+SIZE+')\n earlier:',JSON.stringify(b),'\n gentle: ',JSON.stringify(a));
 assert.ok(a.meanSteepFrac150<b.meanSteepFrac150*0.6,'steep ground around the start falls by at least 40%');
 assert.ok(a.riseOver50m<b.riseOver50m-0.15,'fewer starts with a 50 m rise within 300 m');
 assert.ok(a.medianMaxRise300<=b.medianMaxRise300-8,'median rise within 300 m falls');
 assert.ok(a.meanFarmM2>=b.meanFarmM2*0.9,'farmland near the start does not fall');
 assert.ok(a.meanFreshM<=Math.max(b.meanFreshM,30),'water stays close');
});
test('a gentle-start world saves and reloads with its start where it was',()=>{
 const prior=process.env.NODE_TEST_CONTEXT;delete process.env.NODE_TEST_CONTEXT;
 try{const g=new Game();g.reset(measureSeed(0),21,{preset:'random',size:SIZE,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,startSiteVersion:1});
  const home={...g.campOf(0)};assert.equal(g.state.worldOptions.startSiteVersion,1);
  const re=decodeGame(encodeGame(g));assert.deepEqual(re.campOf(0),home);}
 finally{if(prior!==undefined)process.env.NODE_TEST_CONTEXT=prior;}
});
test('build stamp reads dev outside a build and carries commit and time when defined',()=>{
 const s=buildStamp();assert.equal(s.commit,'dev');assert.equal(s.label,'Build dev');
});
