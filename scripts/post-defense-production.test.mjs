import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {beginProduction,pauseProductionProject,productionIssue} from '../src/game/production.ts';
import {seededRandom} from './year100-witness.mjs';
/** Most who are struck down in a fight now live, badly hurt, and run. That ends the attack as surely as a death. */
const beaten=e=>e.hp<=0||e.hp<=e.maxHp*.2&&(e.rout||e.order!=='attack');

function drive(g,u,p,seconds,done){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
   g.step(.1);
   assert.deepEqual(g.simulationErrors,[]);
   assert.ok(!g.state.paused&&!g.state.ended);
 }
 assert.ok(done(),JSON.stringify({time:g.state.time,p,at:[u.x,u.z],reason:u.workReason,emergency:u.emergency,militia:u.militia}));
}

function workshop(t,phase,manual=false){
 const random=Math.random;
 Math.random=seededRandom(7097).next;
 t.after(()=>{Math.random=random;});
 const g=new Game();
 g.reset(345,21,{flowFieldVersion:1});g.enterIsland();
 Object.assign(g.state,{autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,calamityT:10000,paused:false});
 for(const tr of g.state.tribes)tr.thinkT=10000;
 const home=g.campOf(0),u=g.state.units.find(a=>a.team===0&&a.type==='worker');
 g.state.units=g.state.units.filter(a=>a.team!==0||a===u);
 g.interruptMission(u);u.order='hold';
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0,food:500,foodLots:{provisions:500},items:{plantFibre:4}});
 const spot=g.findDryFoundation('hearth',home.x+14,home.z,30,(x,z)=>g.placementValid('hearth',x,z));
 assert.ok(spot);
 const hearth=g.makeBld('hearth',spot.x,spot.z,0);
 g.state.buildings.push(hearth);g.rebuildWalk();
 const args=[g,'twistCordageHand',hearth.id,u.id];
 assert.ok(beginProduction(...args),productionIssue(...args));
 const p=g.state.production.projects.at(-1);
 drive(g,u,p,170,()=>p.phase===phase&&(phase!=='working'||p.progress>0));
 const progress=p.progress;
 if(manual)assert.ok(pauseProductionProject(g,p.id));
 g.soundDefenseHorn();
 drive(g,u,p,35,()=>u.militia);
 assert.equal(g.tribe(0).spears,0);
 const target=g.findDryFoundation('hut',u.x+13,u.z,22,(x,z)=>g.walkable(x,z)&&Math.hypot(x-u.x,z-u.z)>9);
 assert.ok(target);
 const enemy=g.spawnUnit('spearman',target.x,target.z,3);
 enemy.hp=9;enemy.order='hold';g.updateVision();g.soundDefenseHorn();
 drive(g,u,p,75,()=>beaten(enemy)&&!u.emergency);
 assert.equal(p.progress,progress);
 return {g,u,p};
}

for(const phase of ['carrying','working','returning'])test('after combat the same maker finishes a paid batch interrupted while '+phase,t=>{
 let {g,u,p}=workshop(t,phase);
 assert.equal(p.phase,phase);
 assert.equal(p.actorId,u.id);
 if(phase==='working'){
   assert.ok(u.demobilizing);
   g=decodeGame(encodeGame(g));
   u=g.state.units.find(a=>a.id===u.id);
   p=g.state.production.projects.find(a=>a.id===p.id);
   assert.ok(u.demobilizing);
   g.state.paused=false;
 }
 const progress=p.progress;
 drive(g,u,p,50,()=>{
   if(!u.militia)return true;
   assert.equal(p.phase,phase);
   assert.equal(p.progress,progress);
   assert.equal(g.tribe(0).spears,0);
   return false;
 });
 assert.equal(g.tribe(0).spears,1);
 drive(g,u,p,180,()=>p.phase==='complete');
 assert.equal(g.tribe(0).items.plantFibre??0,0);
 const buffered=(g.state.buildingStores?.stores??[]).reduce((n,s)=>n+(s.outputs.cordage||0),0);
 assert.equal((g.tribe(0).items.cordage||0)+buffered,4);
 assert.equal(g.state.production.projects.length,1);
});

test('a manual stop during the return still pauses the batch',t=>{
 const {g,u,p}=workshop(t,'working');
 assert.ok(u.demobilizing);
 assert.ok(pauseProductionProject(g,p.id));
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(p.phase,'paused');
 assert.equal(p.pauseCause,'manual');
});

test('a batch paused by the player before the alarm stays paused',t=>{
 const {g,u,p}=workshop(t,'carrying',true);
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(p.phase,'paused');
 assert.equal(p.pauseCause,'manual');
 assert.equal(p.actorId,u.id);
 assert.equal(g.tribe(0).spears,1);
});
