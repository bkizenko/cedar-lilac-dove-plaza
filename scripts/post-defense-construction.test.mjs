import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {workRuntime} from '../src/game/workRuntime.ts';
import {queueConstruction,pauseConstructionQueue,editConstructionQueue} from '../src/game/constructionQueue.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {missionMayTargetCivilian} from '../src/game/conflictIntent.ts';
import {withdrawingRaider} from '../src/game/demobilization.ts';

function describe(g,u,b){
 return JSON.stringify({time:g.state.time,order:u.order,job:u.job,reason:u.workReason,queue:u.constructionQueue,
   buildOrder:u.buildOrder,progress:b.build,militia:u.militia,emergency:u.emergency,spears:g.tribe(0).spears,wood:g.tribe(0).wood});
}
function drive(g,seconds,done){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
   g.step(.1);
   assert.deepEqual(g.simulationErrors,[]);
   assert.ok(!g.state.paused&&!g.state.ended);
 }
 return done();
}
function interrupted(t,queued=false,shared=true){
 const random=Math.random;
 let seed=7097;
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 t.after(()=>{Math.random=random;});
 const g=new Game();
 g.reset(345,shared?21:2,shared?{flowFieldVersion:1}:{});g.enterIsland();
 Object.assign(g.state,{autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,calamityT:10000,paused:false});
 for(const tr of g.state.tribes)tr.thinkT=10000;
 const home=g.campOf(0),u=g.state.units.find(a=>a.team===0&&a.type==='worker');
 assert.equal(g.state.worldOptions?.flowFieldVersion===1,shared);
 // Only one adult can work or take the village spear in this fixture.
 g.state.units=g.state.units.filter(a=>a.team!==0||a===u);
 g.interruptMission(u);u.order='hold';u.stationOnArrival=true;
 Object.assign(g.tribe(0),{wood:160,spears:1,bows:0,blades:0,food:500,foodLots:{provisions:500}});
 const spot=g.findDryFoundation('hut',home.x+16,home.z,45,(x,z)=>g.placementValid('hut',x,z)&&sitePreparationSurvey(g,{...BUILDINGS.hut,type:'hut',x,z}).clearable.length===0);
 assert.ok(spot);
 assert.ok(g.placeBuilding('hut',spot.x,spot.z));
 const site=g.state.buildings.at(-1),wood=g.tribe(0).wood;
 assert.ok(wood<160);assert.equal(site.plannedCost,undefined);
 g.clearSelect();g.selectEntity(u);
 u.stationOnArrival=undefined;
 if(queued)assert.ok(queueConstruction(g,site,[u]).accepted);
 else assert.ok(g.orderConstruction(site));
 assert.ok(drive(g,80,()=>site.build>=.12),describe(g,u,site));
 assert.equal(u.buildOrder,site.id);
 const progress=site.build;
 g.soundDefenseHorn();
 assert.ok(drive(g,35,()=>u.militia),describe(g,u,site));
 assert.equal(g.tribe(0).spears,0);
 assert.equal(site.build,progress);
 assert.notEqual(workRuntime(g).activeJob(u.id)?.kind,'construction');
 return {g,u,site,wood,progress};
}

for(const [queued,shared] of [[false,true],[true,true],[false,false]])test('paid '+(queued?'queued':'direct')+' hut resumes after stand-down on '+(shared?'shared':'legacy')+' routes',t=>{
 const {g,u,site,wood,progress}=interrupted(t,queued,shared);
 assert.ok(drive(g,80,()=>!u.militia&&!u.emergency),describe(g,u,site));
 assert.equal(g.tribe(0).spears,1);
 assert.ok(drive(g,110,()=>site.build>progress&&u.buildOrder===site.id),describe(g,u,site));
 assert.equal(workRuntime(g).activeJob(u.id)?.target,site.id);
 assert.ok(drive(g,110,()=>g.finished(site)),describe(g,u,site));
 assert.equal(site.hp,site.maxHp);assert.equal(g.tribe(0).wood,wood);
 console.log('paid hut completed',describe(g,u,site));
});

test('saving during a weapon loan preserves the site without reserving a builder or charging twice',t=>{
 const before=interrupted(t);
 const g=decodeGame(encodeGame(before.g));
 const u=g.state.units.find(a=>a.id===before.u.id),site=g.state.buildings.find(b=>b.id===before.site.id);
 assert.ok(u.militia&&u.emergency?.autoArmed);
 assert.equal(u.buildOrder,undefined);
 assert.equal(g.tribe(0).spears,0);
 assert.equal(site.build,before.progress);
 assert.deepEqual(u.constructionQueue?.sites,[site.id]);
 assert.notEqual(workRuntime(g).activeJob(u.id)?.kind,'construction');
 g.state.paused=false;
 assert.ok(drive(g,150,()=>g.finished(site)),describe(g,u,site));
 assert.equal(g.tribe(0).spears,1);
 assert.equal(g.tribe(0).wood,before.wood);
 assert.equal(u.type,'worker');
});

for(const change of ['pause','remove','food','lost site'])test(change+' during an alarm prevents automatic reassignment to the hut',t=>{
 const {g,u,site,progress}=interrupted(t,true);
 if(change==='pause')assert.ok(pauseConstructionQueue(g,u));
 if(change==='remove')assert.ok(editConstructionQueue(g,u,site.id,'remove'));
 if(change==='food')assert.ok(applyEngineCommand(g,{kind:'assign-job',job:'food'},{selectedUnitIds:[u.id]}).accepted);
 if(change==='lost site')site.hp=0;
 assert.ok(drive(g,80,()=>!u.militia&&!u.emergency),describe(g,u,site));
 drive(g,22,()=>false);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(u.buildOrder,undefined);
 assert.equal(site.build,progress);
 if(change==='pause'||change==='food')assert.equal(u.constructionQueue?.paused,true);
 else assert.equal(u.constructionQueue,undefined);
 if(change==='food')assert.ok(u.job==='food'&&u.jobLock);
});

test('an actual raider interrupts construction through combat and the entire walk back',t=>{
 const {g,u,site,progress,wood}=interrupted(t);
 const home=g.campOf(0);
 let target;
 for(let i=0;i<48;i++){
   const x=home.x+16*Math.cos(i*Math.PI/24),z=home.z+16*Math.sin(i*Math.PI/24);
   if(g.visibleAt(x,z)&&g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)&&
     !g.state.buildings.some(b=>g.solidBuilding(b)&&Math.abs(b.x-x)<b.w/2+2&&Math.abs(b.z-z)<b.d/2+2)){
     target={x,z};break;
   }
 }
 assert.ok(target);
 const enemy=g.spawnUnit('spearman',target.x,target.z,3);
 const initial=enemy.maxHp*.5; // raiders with less than .42 go home without a fight
 Object.assign(enemy,{hp:initial,order:'attack',target:u,
  seaRaid:{x:target.x,z:target.z,goalX:home.x,goalZ:home.z,phase:'raid',thinkAt:0,departAt:g.state.time+480}});
 assert.equal(missionMayTargetCivilian(g,u,enemy),true);
 g.updateVision();
 g.state.raidCampaign={active:true,adults:1,buildings:1,loss:0,people:[u.id],sites:[site.id]};
 g.soundDefenseHorn();
 assert.ok(drive(g,70,()=>enemy.hp<initial&&(enemy.hp<=0||withdrawingRaider(enemy))&&!g.state.raidCampaign.active&&u.demobilizing),describe(g,u,site));
 assert.equal(g.tribe(0).spears,0);
 assert.equal(site.build,progress);
 assert.equal(u.buildOrder,undefined);
 assert.deepEqual(u.constructionQueue?.sites,[site.id]);
 assert.ok(drive(g,80,()=>!u.militia),describe(g,u,site));
 assert.equal(g.tribe(0).spears,1);
 assert.equal(site.build,progress);
 assert.ok(drive(g,110,()=>g.finished(site)),describe(g,u,site));
 assert.equal(g.tribe(0).wood,wood);
});
