// A village the player built must open, also when a later version finds one record in it odd. Only that record is left out,
// the stored save is not changed, and the strict check itself stays as strict as it was.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,openGame,lastMends,validateGameSnapshotForWriteRepairing,validateGameSave} from '../src/game/persistence.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {validSiteRecord} from '../src/game/slopeTiers.ts';
const copy=x=>JSON.parse(JSON.stringify(x));
const g=new Game();g.reset(31,21,{size:1040,layout:'pangaea',rulersVersion:2});g.enterIsland();g.state.paused=false;for(let i=0;i<160;i++)g.step(.25);
const c=g.campOf(0),raw=copy(encodeGame(g)),people=raw.state.units.length,houses=raw.state.buildings.length;
const cases={
 'a bridge without its span':s=>{const b=copy(s.buildings[0]);s.buildings.push({...b,id:s.nextId++,type:'bridge'});},
 'three such bridges':s=>{for(let i=0;i<3;i++){const b=copy(s.buildings[0]);s.buildings.push({...b,id:s.nextId++,type:'bridge'});}},
 'an odd optional field on a person':s=>{s.units[1].homeHall='nowhere';},
 'a broken history line':s=>{(s.lifeHistory??=[]).push({team:0,text:5,time:0});},
 'a town reason that is too long':s=>{const t=s.communities?.[0];if(t)t.why='x'.repeat(200);else s.communities=[{hall:0,team:0,name:'x'}];},
 'a route that leads nowhere':s=>{s.routes.push({id:'?'});},
};
test('a sound save opens with nothing left out',()=>{assert.equal(openGame(copy(raw)).state.units.length,people);assert.equal(lastMends.list.length,0);});
for(const [name,spoil] of Object.entries(cases))test(`${name}: refused by the strict check, opened for the player`,()=>{
 const bad=copy(raw);spoil(bad.state);const before=JSON.stringify(bad);
 assert.throws(()=>validateGameSave(copy(bad)));assert.throws(()=>decodeGame(copy(bad)));
 const v=openGame(bad);assert.equal(JSON.stringify(bad),before,'the stored save was changed');
 assert.equal(v.state.units.length,people,'people were lost');assert.equal(v.state.buildings.length,houses,'a sound building was lost');
 assert.ok(lastMends.list.length>=1&&lastMends.list.length<=6,JSON.stringify(lastMends.list));assert.match(v.state.banner,/Village opened/);
 for(let i=0;i<20;i++)v.step(.25);validateGameSave(copy(encodeGame(v)));
});
test('autosave leaves the odd record out instead of never saving again',()=>{const bad=copy(raw);cases['a bridge without its span'](bad.state);assert.ok(validateGameSnapshotForWriteRepairing(bad).length);validateGameSave(copy(bad));});
test('something that is no village is still refused',()=>{assert.throws(()=>openGame({version:1}));assert.throws(()=>openGame({...copy(raw),state:{}}));});
test('someone or something that changed sides never blocks saving or opening',()=>{const s=copy(raw),st=s.state;
 const u=st.units.find(u=>u.team===0);u.team=1;u.constructionQueue={sites:[st.buildings[0]?.id??1]};const b=copy(st.buildings[0]);Object.assign(b,{id:st.nextId++,type:'hut',team:1,constructionPriority:2});
 validateGameSave(copy(s));assert.equal(openGame(copy(s)).state.units.find(v=>v.id===u.id).constructionQueue,undefined);assert.equal(lastMends.list.length,0);});

function mixedBridges() {
 const snapshot=copy(raw),state=snapshot.state;
 const {x,z}=g.campOf(0);
 const bridge={...g.makeBld('bridge',x,z,0,undefined,{ax:x-3,az:z,bx:x+3,bz:z}),id:state.nextId++};
 const template={...bridge,bridge:undefined};
 state.buildings.push(bridge);
 validateGameSave(snapshot);
 const damaged=Array.from({length:2},()=>({...template,id:state.nextId++,type:'bridge'}));
 state.buildings.push(...damaged);
 return {snapshot,bridge,damaged};
}

test('opening a save leaves healthy bridges in place when several spans are damaged',()=>{
 const {snapshot,bridge,damaged}=mixedBridges();
 const before=JSON.stringify(snapshot);
 assert.throws(()=>decodeGame(snapshot),/b\.type===bridge&&b\.bridge===undefined/);
 const restored=openGame(snapshot);
 assert.deepEqual(restored.state.buildings.find(b=>b.id===bridge.id)?.bridge,bridge.bridge);
 assert.equal(restored.state.buildings.length,houses+1);
 assert.ok(damaged.every(b=>!restored.state.buildings.some(candidate=>candidate.id===b.id)));
 assert.equal(lastMends.list.length,2);
 assert.equal(JSON.stringify(snapshot),before);
});

test('autosave repair retains healthy bridge and stock across strict reopen',()=>{
 const {snapshot,bridge}=mixedBridges();
 const save=copy(snapshot);
 const repairs=validateGameSnapshotForWriteRepairing(save);
 assert.equal(repairs.flatMap(repair=>repair.targets).length,2);
 assert.deepEqual(save.state.buildings,snapshot.state.buildings.slice(0,-2));
 assert.deepEqual(save.state.tribes,snapshot.state.tribes);
 const restored=decodeGame(save);
 assert.deepEqual(restored.state.buildings.find(b=>b.id===bridge.id)?.bridge,bridge.bridge);
});
test('a broken raider camp with a great deal of plunder is saved and opened as it is',()=>{const s=copy(raw),b=copy(s.state.buildings[0]);
 s.state.buildings.push({...b,id:s.state.nextId++,type:'hut',team:3,hp:0,raidLoot:{food:1840,wood:350},lootTeam:0,lootClaimed:true});validateGameSave(copy(s));assert.equal(openGame(copy(s)).state.buildings.at(-1).raidLoot.food,1840);});
test('information that cannot be placed any more is dropped, the village and everybody in it stay',()=>{const s=copy(raw);s.state.structureReports=[{version:1,observer:0,witnessId:1,nonsense:true}];
 const v=openGame(s);assert.equal(v.state.units.length,people);assert.equal(v.state.buildings.length,houses);});

test('many reports whose bearer changed hands without a record: only they are left out, and quickly',()=>{
 const s=copy(raw),st=s.state,u=st.units.find(u=>u.team===0),foe={...st.buildings[0],type:'hut',team:1,x:0,z:0,w:4,d:4},observer=st.tribes.findIndex((t,i)=>i!==3&&i!==foe.team);
 const rep=(n,extra={})=>({version:1,observer,witnessId:u.id,observedAt:0,receivedAt:n/1e3,active:true,site:{id:n+1,type:foe.type,team:foe.team,x:foe.x,y:0,z:foe.z,w:foe.w,d:foe.d,hp:1,maxHp:2},defenders:0,defensePower:0,...extra});
 st.nextId=Math.max(st.nextId,60);st.structureReports=[rep(1),rep(2)];validateGameSave(copy(s));
 for(let n=3;n<40;n++)st.structureReports.push(rep(n,{holderTeam:0,handoverId:99999}));
 assert.throws(()=>decodeGame(copy(s)),/validStructureKnowledge/);const t=Date.now(),v=openGame(copy(s));
 assert.equal(v.state.structureReports.length,2);assert.equal(v.state.units.length,people);assert.ok(Date.now()-t<15000,'slow: '+(Date.now()-t));
});
test('a home a people was told about at a camp is kept in the save, not dropped as odd',async()=>{const {news}=await import('../src/game/foragers/meetings.ts');
 const v=decodeGame(copy(raw)),h=v.campOf(1),hall=v.makeBld('townhall',h.x,h.z,1);hall.build=1;hall.hp=hall.maxHp;v.state.buildings=v.state.buildings.filter(b=>!(b.team===1&&b.type==='townhall'));v.state.buildings.push(hall);const at=v.campOf(1);hall.x=at.x;hall.z=at.z;
 news(v,0,{team:1,members:[]});const told=v.state.observedSettlements?.find(m=>m.siteId===hall.id);assert.ok(told,'told');assert.equal(told.witnessId,0);
 const back=decodeGame(copy(encodeGame(v)));assert.ok(back.state.observedSettlements.some(m=>m.siteId===hall.id&&m.active));});
// Three of thirty-two villages saved in long studies could not be opened by any way.
test('a hall one was told of, and work whose worker has left the world, never block a save',()=>{const s=copy(raw),st=s.state;
 const rival=st.tribes.find(t=>t&&t.id!==0&&t.id!==3&&t.alive);(st.observedSettlements??=[]).push({version:1,observer:0,owner:rival.id,siteId:st.buildings[0]?.id??1,x:10,z:10,observedAt:st.time,witnessId:0,active:true});
 enableWildCraft(g);st.wildCraft=copy(g.state.wildCraft);delete g.state.wildCraft;const n=st.wildCraft.projects.length,gone=st.nextId++;
 st.wildCraft.projects.push({id:st.wildCraft.nextId++,team:0,recipe:'dressParts',actorId:gone,phase:'go',progress:0,startedAt:st.time,critterId:gone,held:{items:{},goods:{},food:{},wood:0,water:0},carried:{goods:{},items:{},food:{}},paused:true});
 const v=openGame(s);assert.equal(lastMends.list.length,0,JSON.stringify(lastMends.list));assert.equal(v.state.wildCraft.projects.length,n);assert.ok(v.state.observedSettlements.some(m=>m.witnessId===0));});
test('unfinished work of someone who has changed sides, and a scout with nothing to tell, never block a save',()=>{const s=copy(raw),st=s.state,u=st.units.find(u=>u.team===0);
 enableWildCraft(g);st.wildCraft=copy(g.state.wildCraft);delete g.state.wildCraft;const n=st.wildCraft.projects.length,id=st.wildCraft.nextId++;
 st.wildCraft.stock={0:{salt:3}};u.team=1;u.wildWorkId=id;u.wildWorkPaused=true;u.structureReportCargo=[];
 st.wildCraft.projects.push({id,team:0,recipe:'gatherSalt',actorId:u.id,phase:'go',progress:0,startedAt:st.time,x:1,z:1,held:{items:{},goods:{},food:{},wood:0,water:0},carried:{goods:{},items:{},food:{}},paused:true});
 validateGameSave(copy(s));const v=openGame(s);assert.equal(lastMends.list.length,0,JSON.stringify(lastMends.list));assert.equal(v.state.wildCraft.projects.length,n);assert.equal(v.state.wildCraft.stock[0].salt,3,'what the village had in store stays');
 const who=v.state.units.find(x=>x.id===u.id);assert.equal(who.wildWorkId,undefined);assert.equal(who.structureReportCargo,undefined);});
test('ground with five things to say about it is still ground a house can stand on',()=>{
 const site={v:1,tier:'moderate',foundation:'pad',slope:7,fall:.63,extraWork:1.7,wood:2,stone:3,tags:['Slip risk','Natural shelf','Hollow: frost','Broken ground','Sun slope']};
 assert.ok(validSiteRecord(site));assert.ok(!validSiteRecord({...site,tags:['Slip risk','Slip risk']}));assert.ok(!validSiteRecord({...site,tags:['nonsense']}));
});
