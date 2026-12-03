// SAVE1: a non-player unit holding a build order that no renovation explains must never block a whole save (autosave, drafts, old files).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {encodeGame,gameSnapshot,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {prepareAutosave} from '../src/game/autosavePayload.ts';
const jc=v=>JSON.parse(JSON.stringify(v));
function rivalBuilding(){
  const old=Math.random;let s=2;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  try{
    const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
    g.reset(178642132,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();g.checkVictory=()=>{};
    let auto=false;
    while(g.state.time<2400){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);if(!auto&&g.state.time>=30){auto=true;g.setAutoWork(true);}
      const u=g.state.units.find(u=>u.team!==0&&u.hp>0&&u.buildOrder!==undefined);if(u)return {g,u};}
    return {g,u:null};
  }finally{Math.random=old;}
}
test('SAVE1: real shared-routes Auto world, a rival is building: save validates and round-trips; a stale order never blocks the save',()=>{
  const {g,u}=rivalBuilding();
  assert.ok(u,'a rival (non-player) unit holds a build order in this world');
  const site=g.state.buildings.find(b=>b.id===u.buildOrder);
  // 1. the honest case: the rival's own renovation explains the order
  const raw=jc(encodeGame(g));validateGameSave(raw);
  assert.equal(raw.state.units.find(x=>x.id===u.id).buildOrder,u.buildOrder,'a real rival build order is kept');
  assert.doesNotThrow(()=>decodeGame(jc(raw)));
  // 2. the stale case: the unit changed hands / its renovation ended
  const team=u.team;u.team=0===team?1:(team===1?2:1);if(u.team===0)u.team=3;
  for(const path of ['gameSnapshot','encodeGame']){
    const snap=jc(path==='gameSnapshot'?gameSnapshot(g):encodeGame(g));
    assert.doesNotThrow(()=>validateGameSave(snap),path+' must validate');
    const rec=snap.state.units.find(x=>x.id===u.id);assert.equal(rec.buildOrder,undefined,path+' drops the stale order from the record');assert.notEqual(rec.order,'build');
    assert.doesNotThrow(()=>decodeGame(jc(snap)),path+' round trip loads');
  }
  // 3. an OLD / hand-edited file that still carries the stale order loads and drops it
  const old=jc(raw);const rec=old.state.units.find(x=>x.id===u.id);rec.team=u.team;rec.buildOrder=site.id;rec.order='build';
  const loaded=decodeGame(old);assert.equal(loaded.state.units.find(x=>x.id===u.id).buildOrder,undefined);
  // 4. a malformed order is still rejected
  const bad=jc(raw);bad.state.units.find(x=>x.id===u.id).buildOrder=-3;assert.throws(()=>validateGameSave(bad),/buildOrder/);
  // 5. the autosave worker payload accepts the gameSnapshot (previously 'invalid') and reports a reason when it really is invalid
  const ok=prepareAutosave({id:1,snapshot:jc(gameSnapshot(g)),expected:{primary:null,backup:null,protected:null}});assert.equal(ok.status,'ready');
  const nope=prepareAutosave({id:2,snapshot:{...jc(gameSnapshot(g)),version:-1},expected:{primary:null,backup:null,protected:null}});assert.equal(nope.status,'invalid');assert.ok(nope.error&&nope.error.length>0,'invalid autosave carries a reason');
});
