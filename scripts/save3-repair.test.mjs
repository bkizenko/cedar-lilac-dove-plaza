// SAVE3: last-resort write-side repair. A rejection naming a subsystem validator drops only the optional records it refuses (from the snapshot, never the live game);
// core corruption still rejects; the repair is logged and recorded in the bounded diagnostic list.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {gameSnapshot,decodeGame,validateGameSnapshotForWrite,validateGameSnapshotForWriteRepairing,encodeGame} from '../src/game/persistence.ts';
import {saveRepairs,exposeSaveRepairs,recordSaveRepair} from '../src/game/saveRepair.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
function world(){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(178642132,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();return g;}
const snap=g=>JSON.parse(JSON.stringify(gameSnapshot(g)));
const quiet=f=>{const w=console.warn;const lines=[];console.warn=(...a)=>lines.push(a.join(' '));try{return {r:f(),lines};}finally{console.warn=w;}};
function roundTrip(raw){const {r,lines}=quiet(()=>validateGameSnapshotForWriteRepairing(raw));validateGameSnapshotForWrite(raw);const back=decodeGame(JSON.parse(JSON.stringify(raw)));return {repairs:r,lines,back};}
test('stale coastal voyage record: repaired, logged with validator name and record id, recorded, round trip loads',()=>{
 const g=world();const team=g.state.tribes.find(t=>t.id!==0&&t.id!==3).id;const id=g.state.nextId++;
 g.state.coastalVoyages=[{version:1,id,actorId:id,boatId:id,homeDockId:id,foreignHallId:id,foreignDockId:id,team,partner:0,phase:'sailingOut',resumePhase:'sailingOut',food:10,water:5,started:1,talk:0,traded:false,blockedReason:'',give:'food',get:'wood'}];
 const raw=snap(g);assert.throws(()=>validateGameSnapshotForWrite(raw),/validCoastalTradeState/);
 const before=saveRepairs.length;const {repairs,lines,back}=roundTrip(raw);
 assert.equal(repairs.length,1);assert.equal(repairs[0].validator,'validCoastalTradeState');assert.equal(repairs[0].targets[0].field,'coastalVoyages');assert.equal(repairs[0].targets[0].firstId,id);
 assert.match(lines.find(l=>l.includes('save repair')),/validCoastalTradeState.*coastalVoyages.*id/);assert.equal(saveRepairs.length,before+1);assert.equal(back.state.coastalVoyages?.length??0,0);
 assert.equal(g.state.coastalVoyages.length,1,'live state untouched');
});
test('dangling unit back-references and a stale record are repaired together; good records survive',()=>{
 const g=world();const u=g.state.units.find(x=>x.team===0);u.seaExplorationId=99999;
 const raw=snap(g);assert.throws(()=>validateGameSnapshotForWrite(raw),/valid(SeaExploration|CoastalTrade)State/);
 const {repairs}=roundTrip(raw);assert.ok(repairs.length>=1);assert.equal(raw.state.units.find(x=>x.id===u.id).seaExplorationId,undefined);
 assert.equal(g.state.units.find(x=>x.id===u.id).seaExplorationId,99999,'live unit untouched');
});
test('a late-founded society without its per-tribe records is repaired in the snapshot instead of rejecting it',()=>{
 const g=world();const raw=snap(g);let hit=0;
 for(const t of raw.state.tribes)if(t.id!==0&&t.survival!==undefined){delete t.survival;hit++;break;}
 assert.ok(hit,'a rival tribe with survival exists');
 let msg='';try{validateGameSnapshotForWrite(raw);}catch(e){msg=e.reason;}
 assert.match(msg,/^validSurvivalState/,'the validator really rejects the late-founded shape');const {repairs}=roundTrip(raw);assert.ok(repairs.length>=1);assert.equal(repairs[0].validator,'validSurvivalState');
});
test('core corruption is still rejected, not repaired',()=>{
 const g=world();
 const a=snap(g);a.state.units='nonsense';assert.throws(()=>quiet(()=>validateGameSnapshotForWriteRepairing(a)));
 const b=snap(g);b.state.tribes[0].food=NaN;assert.throws(()=>quiet(()=>validateGameSnapshotForWriteRepairing(b)));
 const c=snap(g);c.version=16;assert.throws(()=>quiet(()=>validateGameSnapshotForWriteRepairing(c)));
 const d=snap(g);delete d.state.units;assert.throws(()=>quiet(()=>validateGameSnapshotForWriteRepairing(d)));
 const e=snap(g);e.state.units[0].hp='x';assert.throws(()=>quiet(()=>validateGameSnapshotForWriteRepairing(e)));
 const f=snap(g);f.state.coastalVoyages='nonsense';const {r}=quiet(()=>{try{return validateGameSnapshotForWriteRepairing(f);}catch(err){return String(err.message);}});
 void r;
});
test('the diagnostic list is bounded and exposed on window',()=>{
 for(let i=0;i<60;i++)recordSaveRepair({validator:'x',time:0,targets:[],calls:0,ms:0,ok:true});
 assert.ok(saveRepairs.length<=40);
 globalThis.window=globalThis;exposeSaveRepairs();assert.ok(Array.isArray(globalThis.__hearthwildSaveRepairs));delete globalThis.window;delete globalThis.__hearthwildSaveRepairs;
});
test('a healthy new game needs no repair and encodes unchanged',()=>{
 const g=world();const raw=JSON.parse(JSON.stringify(encodeGame(g)));const {r}=quiet(()=>validateGameSnapshotForWriteRepairing(raw));assert.equal(r.length,0);
});
