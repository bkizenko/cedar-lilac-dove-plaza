// LOADHANG: the influence cache treated "no finished buildings yet" (empty field map) as "never built", so EVERY influence read rebuilt the whole
// layer stack (W*W walkability probes). A fresh village did ~2,600 rebuilds per simulated second (100 s took 380 s; a loaded save froze the tab on
// "Raising the first frame"). Rebuilds are now bounded by the 2 s refresh and real signature changes.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {decodeGame} from '../src/game/persistence.ts';
import {terrainInfluenceBuild} from '../src/game/terrainInfluenceRuntime.ts';
const now=()=>Number(process.hrtime.bigint())/1e6;
test('full core flags, empty start: influence rebuilds stay bounded and 20 sim seconds run in bounded time',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<30;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 g.state.paused=false;const b0=terrainInfluenceBuild(g),t=now();
 for(let i=0;i<80;i++)g.step(.25);
 const builds=terrainInfluenceBuild(g)-b0,ms=now()-t;
 assert.ok(builds<=40,`${builds} influence rebuilds in 20 sim s (limit 40)`);
 assert.ok(ms<30000,`20 sim s took ${ms|0} ms`);
});
test('an old-format save loads under the current code with bounded influence rebuilds and bounded step time',()=>{
 const f=new URL('./fixtures/legacy-saves/oct31-048d953a-wg10.json',import.meta.url);
 const g=decodeGame(JSON.parse(fs.readFileSync(f,'utf8')));
 g.state.paused=false;const b0=terrainInfluenceBuild(g),t=now();
 for(let i=0;i<80;i++)g.step(.25);
 const builds=terrainInfluenceBuild(g)-b0,ms=now()-t;
 assert.ok(builds<=40,`${builds} influence rebuilds in 20 sim s (limit 40)`);
 assert.ok(ms<30000,`20 sim s after load took ${ms|0} ms`);
});
