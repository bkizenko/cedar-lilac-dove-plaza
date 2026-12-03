// SAVE2: a stale coastal voyage / commission / sea-exploration record must not block a whole save; real corruption still does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,gameSnapshot,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
function world(){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(178642132,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();return g;}
const pt={x:10,z:10};
function badVoyage(g){const rival=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&t.id!==1)||g.state.tribes[1];const team=g.state.tribes.find(t=>t.id!==0&&t.id!==3).id;const partner=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&t.id!==team)?.id??0;
 const id=g.state.nextId++;return {version:1,id,actorId:id,boatId:id,homeDockId:id,foreignHallId:id,foreignDockId:id,team,partner,phase:'sailingOut',resumePhase:'sailingOut',food:10,water:5,started:1,talk:0,traded:false,blockedReason:'',give:'food',get:'wood',metrics:{boardings:0,landings:0,sailMeters:0,walkMeters:0,foodUsed:0,waterUsed:0,offered:0,received:0,delivered:0,returned:0},homeSea:pt,homeLand:pt,foreignSea:pt,foreignLand:pt,lastActor:pt,lastBoat:pt};}
test('stale active voyage (no actor, no boat) is dropped from the save, not the whole save',()=>{
 const g=world();g.state.coastalVoyages=[badVoyage(g)];
 const raw=JSON.parse(JSON.stringify(gameSnapshot(g)));assert.throws(()=>validateGameSnapshotForWrite(raw),/validCoastalTradeState/);   // the unscrubbed snapshot is the failing state
 const enc=JSON.parse(JSON.stringify(encodeGame(g)));assert.equal(enc.state.coastalVoyages.length,0);
 validateGameSnapshotForWrite(enc);const back=decodeGame(enc);assert.equal(back.state.coastalVoyages.length,0);
 assert.equal(g.state.coastalVoyages.length,1,'the live state is untouched');
 const old=decodeGame(raw);assert.equal(old.state.coastalVoyages.length,0,'an old file carrying the bad record loads repaired');
});
test('a valid voyage list and a dangling unit reference are repaired without losing good records; a malformed root is still rejected',()=>{
 const g=world();const u=g.state.units.find(x=>x.team===0);u.seaExplorationId=99999;u.coastalCommissionId=88888;
 const enc=JSON.parse(JSON.stringify(encodeGame(g)));const eu=enc.state.units.find(x=>x.id===u.id);assert.equal(eu.seaExplorationId,undefined);assert.equal(eu.coastalCommissionId,undefined);decodeGame(enc);
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));bad.state.coastalVoyages='nonsense';assert.throws(()=>decodeGame(bad),/validCoastalTradeState/);
});
