import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreReportedDeaths,reportDeaths} from '../src/game/deathCause.ts';
import {autoMayStartBuilding} from '../src/game/autoScope.ts';
import {canStartReliefField} from '../src/game/foodPlan.ts';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
test('A new object for an old body never becomes another death, but a fresh casualty still counts',()=>{
 const prior={team:0,id:1,type:'worker',hp:0},live={...prior,id:2,hp:1};
 restoreReportedDeaths([prior,live]);
 const units=structuredClone([prior,live]);units[1].hp=0;
 restoreReportedDeaths(units,[prior,live]);
 const state={units,time:20,campaignHistory:[{year:1,deaths:{},events:[],data:[]}]};
 reportDeaths({state});reportDeaths({state});
 assert.deepEqual(state.campaignHistory[0].deaths,{other:1});
});
test('Full Auto with empty stores can farm beside a stalled warehouse, but never over a manual placement or open field',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 const s=g.state;s.fullAutonomy=true;s.autoWorkEnabled=true;g.tribe(0).food=0;
 const site=g.makeBld('warehouse',20,20,0);site.build=0;site.hp=1;s.buildings.push(site);
 assert.equal(autoMayStartBuilding(g,0),false);
 assert.equal(canStartReliefField(g),true);
 s.placing='hut';assert.equal(canStartReliefField(g),false);s.placing=null;
 site.type='farm';assert.equal(canStartReliefField(g),false);
});
test('Missing wild sheep fleece in an older birth is recovered without inventing wool or accepting corrupted units',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 const raw=JSON.parse(JSON.stringify(encodeGame(g))),a=raw.state.wildlife.find(a=>a.species==='sheep');
 assert.ok(a);delete a.fleece;
 const next=decodeGame(raw);
 assert.equal(next.state.wildlife.find(b=>b.id===a.id).fleece.units,0);
 validateGameSnapshotForWrite(encodeGame(next));
 a.fleece={version:1,units:-10,grownUnits:0,shearedUnits:0};assert.throws(()=>decodeGame(raw));
});
