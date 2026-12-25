import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY } from '../src/game/constants.ts';
import { Game } from '../src/game/sim.ts';
import { encodeGame, decodeGame, openGame, lastMends, checkOpenable, validateGameSnapshotForWrite, validateGameSnapshotForWriteRepairing } from '../src/game/persistence.ts';
import { storedVillageCandidates } from '../src/game/simulationLifecycle.ts';

function village() {
  const g = new Game();
  g.reset(31, 21, {size:1040, layout:'pangaea'});
  g.enterIsland();
  const raw = JSON.parse(JSON.stringify(encodeGame(g)));
  const s = raw.state, people = s.units.filter(u => u.team === 0);
  const {id,type,x,y,z,w,d,hp,maxHp} = s.buildings[0];
  const report = {version:1, observer:0, witnessId:people[0].id, observedAt:0, active:true,
    site:{id,type,team:1,x,y,z,w,d,hp,maxHp}, defenders:0, defensePower:0};
  // Multiple invalid transfers interspersed with independent eyewitness accounts.
  const stale = i => ({...report, holderTeam:1, handoverId:s.nextId+1, site:{...report.site,id:i+1}});
  s.structureReports = [{...stale(0),receivedAt:0}, {...report,receivedAt:0}, {...stale(1),receivedAt:0}];
  people[0].structureReportCargo = [stale(0),report,...Array.from({length:16},(_,i)=>stale(i+1))];
  people[1].structureReportCargo = [{...stale(0), witnessId:people[1].id}];
  return {raw, report, people};
}

test('Continue keeps the latest village, sound reports and residents without changing the stored bytes',()=>{
  const {raw,report,people}=village(), bytes=JSON.stringify(raw);
  assert.throws(()=>decodeGame(raw),/validStructureKnowledge/);
  assert.throws(()=>validateGameSnapshotForWrite(raw),/validStructureKnowledge/);
  checkOpenable(raw);
  const candidates=storedVillageCandidates(false,{getItem:key=>key===SAVE_KEY?bytes:null});
  assert.deepEqual(candidates.map(x=>x.priority),[0]);
  const game=openGame(raw), s=game.state;
  assert.equal(JSON.stringify(raw),bytes);
  assert.equal(lastMends.list.length,20);
  assert.equal(s.time,raw.state.time);
  assert.deepEqual(s.units.map(u=>u.id),raw.state.units.map(u=>u.id));
  assert.deepEqual(s.buildings.map(b=>b.id),raw.state.buildings.map(b=>b.id));
  assert.deepEqual(s.structureReports,[{...report,receivedAt:0}]);
  assert.deepEqual(s.units.find(u=>u.id===people[0].id).structureReportCargo,[report]);
  assert.equal(s.units.find(u=>u.id===people[1].id).structureReportCargo,undefined);
  validateGameSnapshotForWrite(encodeGame(game));
});

test('autosave repairs a snapshot without mutating shared unit objects or losing good reports',()=>{
  const {raw,report,people}=village(), original={...raw.state};
  const repairs=validateGameSnapshotForWriteRepairing(raw);
  assert.deepEqual(repairs[0].targets.map(t=>t.dropped),[2,18]);
  assert.equal(original.structureReports.length,3);
  assert.equal(people[0].structureReportCargo.length,18);
  assert.deepEqual(raw.state.units.find(u=>u.id===people[0].id).structureReportCargo,[report]);
  validateGameSnapshotForWrite(raw);
  assert.deepEqual(validateGameSnapshotForWriteRepairing(raw),[]);
});

test('rival scouts keep distinct reports in order across repeated saves, without sharing them early',()=>{
  const {raw,report}=village(), s=raw.state;
  const rival=s.units.find(u=>u.team!==0 && u.team!==3);
  const first={...report, observer:rival.team, witnessId:rival.id, site:{...report.site,team:0,id:1}};
  const second={...first,site:{...first.site,id:2}};
  const other=s.units.find(u=>u.team===rival.team && u.id!==rival.id);
  const duplicate={...first,defenders:999};
  rival.structureReportCargo=[null,first,{...second,witnessId:other.id},duplicate,second];
  other.structureReportCargo=[{...first,witnessId:other.id}];
  const previous=structuredClone(rival.structureReportCargo);
  const opened=openGame(raw);
  assert.deepEqual(opened.state.units.find(u=>u.id===rival.id).structureReportCargo,[first,second]);
  assert.equal(opened.state.structureReports.length,1);
  validateGameSnapshotForWriteRepairing(raw);
  const roundTrip=decodeGame(JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(roundTrip.state.units.find(u=>u.id===rival.id).structureReportCargo,[first,second]);
  assert.deepEqual(roundTrip.state.units.find(u=>u.id===other.id).structureReportCargo,other.structureReportCargo);
  assert.deepEqual(rival.structureReportCargo,previous);
  assert.equal(roundTrip.state.structureReports.length,1);
});
