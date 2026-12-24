import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {askForShip} from '../src/game/shipwright.ts';
import {channel} from './helpers/channel-villages.mjs';
import {controlCraftSiteJob,craftSiteReport} from '../src/game/craftSiteReport.ts';
import {beginHaulageWork,reconcileHaulageProjects,haulageWorkAI,resumeHaulageWork,resumeHaulageProject} from '../src/game/haulage.ts';
import {reviewPlayerToolUpkeep} from '../src/game/playerToolUpkeep.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {workRuntime} from '../src/game/workRuntime.ts';
import {routeStallSeconds} from '../src/game/routeProgress.ts';

function blocked(){
 const g=new Game();g.reset(123456);g.enterIsland();
 g.state.units=[];g.state.buildings=[];g.world.heights.fill(4);g.state.weather='clear';
 g.clockState=()=>({period:'Afternoon'});
 const dock=g.makeBld('dock',0,-24,0);g.state.buildings.push(dock);
 g.vision.fill(2);g.rebuildWalk();
 const u=g.spawnUnit('worker',0,-40,0);
 Object.assign(g.tribe(0),{wood:100,stone:30,food:100});
 assert.equal(beginHaulageWork(g,'canoe',0,dock.id,u.id),true);
 const p=g.state.haulageProjects[0];
 p.work.progress=12;u.stuckT=12;
 assert.equal(haulageWorkAI(g,u,.1),true);
 assert.equal(p.work.paused,true);
 return {g,u,p,dock};
}
function paid(g,p){
 assert.equal(p.work.progress,12);
 assert.equal(g.tribe(0).wood,80);assert.equal(g.tribe(0).stone,28);
 assert.equal(g.state.haulageProjects.length,1);
}

test('transport retry leaves a blocked maker free and retains paid progress through strict reload',()=>{
 const {g,u,p,dock}=blocked();
 assert.equal(reviewPlayerToolUpkeep(g),false);
 assert.equal(p.actorId,null);assert.equal(p.lastActorId,u.id);
 assert.equal(u.haulageWork,undefined);assert.equal(workRuntime(g).activeJob(u.id),undefined);
 assert.equal(u.stuckT,12);assert.match(p.blockedReason,/route/i);
 assert.equal(resumeHaulageWork(g,u),false);paid(g,p);
 const restored=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const saved=restored.state.haulageProjects[0],maker=restored.state.units.find(v=>v.id===u.id);
 assert.equal(saved.actorId,null);assert.equal(saved.work.paused,true);paid(restored,saved);
 restored.world.heights.fill(4);restored.rebuildWalk();
 assert.equal(resumeHaulageWork(restored,maker,dock.id),true,saved.blockedReason);
 assert.equal(saved.actorId,maker.id);paid(restored,saved);
});

test('transport retry after a direct order clears stale routing only when a maker can resume',()=>{
 const {g,u,p,dock}=blocked();
 const stale={tx:0,tz:-24,points:[{x:0,z:-27}]};
 g.paths.set(u.id,stale);routeStallSeconds(u,stale,0);
 u.carry=1;u.carryType='wood';
 assert.equal(resumeHaulageProject(g,p.id,u.id,dock.id),false);
 assert.equal(u.stuckT,12);assert.equal(g.paths.get(u.id),stale);paid(g,p);
 u.carry=0;u.carryType=null;
 assert.equal(resumeHaulageProject(g,p.id,u.id,dock.id),true);
 assert.equal(u.stuckT,0);assert.equal(g.paths.has(u.id),false);
 assert.equal(routeStallSeconds(u,{...stale},12),0);
 assert.equal(haulageWorkAI(g,u,.1),true);assert.equal(p.work.paused,false);paid(g,p);
});

test('transport retry automatically skips stuck, stationed and locked people for a free replacement',()=>{
 const {g,u,p,dock}=blocked();
 const other=g.spawnUnit('worker',1,-41,0);
 other.order='hold';other.stationOnArrival=true;
 const retry=()=>resumeHaulageProject(g,p.id,undefined,dock.id,'automatic');
 assert.equal(retry(),false);assert.equal(other.stationOnArrival,true);
 other.stationOnArrival=false;other.jobLock=true;other.job='food';
 assert.equal(retry(),false);assert.equal(other.jobLock,true);
 other.jobLock=false;other.job=null;
 assert.equal(retry(),true);assert.equal(p.actorId,other.id);
 assert.equal(u.stuckT,12);assert.equal(other.haulageWork,p.work);paid(g,p);
});

test('transport retry at the craft site accepts a manual Resume and finishes once',()=>{
 const {g,u,p,dock}=blocked();
 assert.equal(reviewPlayerToolUpkeep(g),false);
 const job=craftSiteReport(g,dock).jobs.find(j=>j.kind==='haulage'&&j.projectId===p.id);
 assert.ok(job?.paused);
 assert.equal(controlCraftSiteJob(g,dock,job,'resume'),true);
 assert.equal(u.stuckT,0);paid(g,p);
 for(let i=0;i<1300&&!u.haulage;i++){
  g.state.time+=.1;g.navBudget=10;haulageWorkAI(g,u,.1);
 }
 assert.equal(u.haulage,'canoe');assert.equal(g.state.haulageProjects.length,0);
 assert.equal(g.tribe(0).wood,80);assert.equal(g.tribe(0).stone,28);
 assert.equal(resumeHaulageProject(g,p.id,u.id,dock.id),false);
});

test('transport retry for a ship bypasses a stalled maker without a second purchase',()=>{
 const g=channel();
 const t=g.tribe(1);t.wood=200;t.stone=20;
 assert.ok(askForShip(g,1).ok);
 const p=g.state.haulageProjects.find(q=>q.team===1);
 const u=g.state.units.find(v=>v.id===p.actorId);
 p.work.progress=8;u.stuckT=10;
 haulageWorkAI(g,u,.1);reconcileHaulageProjects(g);
 assert.equal(p.actorId,null);assert.equal(p.work.paused,true);assert.match(p.blockedReason,/route/i);
 assert.ok(askForShip(g,1,undefined,0,true).ok);
 assert.ok(p.actorId!==null&&p.actorId!==u.id);
 assert.equal(p.work.progress,8);assert.equal(t.wood,160);assert.equal(t.stone,16);
});
