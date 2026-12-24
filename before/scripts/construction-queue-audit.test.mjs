import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {updateConstructionQueues,queueConstruction,setConstructionPriority} from '../src/game/constructionQueue.ts';
import {orderConstruction} from '../src/game/construction.ts';
import {workRuntime} from '../src/game/workRuntime.ts';
function queueFixture(){
 const g=Object.create(Game.prototype);g.state=g.blank();g.paths=new Map();
 const site={kind:'building',type:'townhall',id:23212,x:10,z:12,w:10,d:10,hp:50,team:0,build:0,sitePreparation:{resources:[{id:801,kind:'stone',x:10,z:12,maxAmt:4}]}};
 const next={kind:'building',type:'hut',id:23213,x:18,z:12,w:4,d:4,hp:60,team:0,build:.2};
 const workers=Array.from({length:3},(_,i)=>({id:100+i,team:0,kind:'unit',type:'worker',hp:60,order:'gather',x:1,z:2,r:.6,job:'wood',carry:0,workReason:'Gathering wood'}));
 g.state.units=workers;g.state.buildings=[site,next];g.state.time=100;
 const hits={interrupts:0,resets:0,banners:0,connected:0};
 g.workBoard={reset(){hits.resets++},connected(){hits.connected++;return true;}};
 g.banner=()=>{hits.banners++};g.interruptMission=u=>{hits.interrupts++;Game.prototype.interruptMission.call(g,u)};
 g.nearestWalk=(_u,x,z)=>({x,z});queueConstruction(g,site,workers);
 return {g,workers,site,next,hits};
}

test('an unavailable clearing site retains three queues without self-waking over 90 ticks',()=>{
 const {g,workers,hits}=queueFixture(),before=structuredClone(workers);
 for(let i=0;i<90;i++){g.state.time=100+i/30;updateConstructionQueues(g);}
 assert.deepEqual(hits,{interrupts:0,resets:0,banners:0,connected:9});
 assert.deepEqual(workers,before);
 for(const u of workers)assert.equal(workRuntime(g).activeJob(u.id),undefined);
});

test('the shared-route food reserve can deny a whole crew without interrupting productive workers',()=>{
 const {g,workers,site,hits}=queueFixture(),before=structuredClone(workers);
 g.state.worldOptions={flowFieldVersion:1};g.tribe=()=>({food:0});
 g.state.stones=[{...site.sitePreparation.resources[0],amount:4}];
 for(let i=0;i<90;i++){g.state.time=100+i/30;updateConstructionQueues(g);}
 assert.deepEqual(hits,{interrupts:0,resets:0,banners:0,connected:9});
 assert.deepEqual(workers,before);
});

test('blocked higher-priority clearing yields to the next site without reordering, then retries when reachable',()=>{
 const {g,workers,site,next,hits}=queueFixture();
 const u=workers[0];g.state.units=[u];
 g.state.stones=[{...site.sitePreparation.resources[0],amount:4}];
 g.nearestWalk=()=>null;
 queueConstruction(g,next,[u]);
 updateConstructionQueues(g);
 assert.equal(u.buildOrder,next.id);assert.equal(workRuntime(g).activeJob(u.id)?.target,next.id);
 assert.deepEqual(u.constructionQueue,{sites:[site.id,next.id]});
 assert.equal(hits.resets,1);assert.equal(hits.interrupts,1);assert.equal(hits.banners,0);
 next.build=1;u.buildOrder=undefined;u.order='idle';u.node=null;
 g.nearestWalk=(_u,x,z)=>({x,z});
 updateConstructionQueues(g);assert.equal(u.sitePreparationId,undefined,'successful dispatch kept the audit deadline');
 g.state.time+=1;updateConstructionQueues(g);
 assert.equal(u.sitePreparationId,site.id);assert.equal(u.node,g.state.stones[0]);assert.equal(u.order,'gather');
 assert.deepEqual(u.constructionQueue,{sites:[site.id]});assert.equal(hits.resets,2);assert.equal(hits.interrupts,1);
});

test('full clearing workspots keep the prior job intact and a priority edit wakes the queue immediately',()=>{
 const {g,workers,site,next,hits}=queueFixture();
 const n={...site.sitePreparation.resources[0],amount:4};g.state.stones=[n];
 for(const p of workers.slice(1)){p.node=n;p.sitePreparationId=site.id;}
 const u=workers[0],snapshot=structuredClone(u);
 updateConstructionQueues(g);assert.deepEqual(u,snapshot);assert.equal(hits.resets,0);assert.equal(hits.interrupts,0);
 queueConstruction(g,next,[u]);setConstructionPriority(g,next,2);
 updateConstructionQueues(g);assert.equal(u.buildOrder,next.id);assert.deepEqual(u.constructionQueue.sites,[site.id,next.id]);
 assert.equal(hits.interrupts,1);assert.equal(hits.banners,0);
});

test('direct Build now still promotes its site, interrupts once, and reports the order',()=>{
 const {g,workers,site,next,hits}=queueFixture(),u=workers[0];
 assert.equal(orderConstruction(g,next,[u]),true);
 assert.deepEqual(u.constructionQueue,{sites:[next.id,site.id]});
 assert.equal(u.buildOrder,next.id);assert.equal(hits.interrupts,1);assert.equal(hits.banners,1);assert.equal(hits.resets,1);
});
