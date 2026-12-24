import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {reserveSitePreparation,reviewSitePreparations,releaseSitePreparationWorker,CLEARING_STALL_RULES} from '../src/game/sitePreparation.ts';

function fixture(size=12){
 const g=new Game();g.reset(345,2);g.enterIsland();
 const s=g.state;
 s.units=[];s.buildings=[];s.trees=[];s.forage=[];s.stones=[];
 s.autoWorkEnabled=false;s.ended=null;g.vision.fill(2);
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000},wood:500,stone:200});
 const b=g.makeBld('hut',0,0,0);
 const rock=x=>({id:g.id(),kind:'stone',x,z:0,y:4,amount:12,maxAmt:12,regenT:0,rich:1,scale:1});
 const left=rock(-1),right=rock(1);s.stones.push(left,right);
 assert.ok(reserveSitePreparation(g,b));s.buildings.push(b);
 const people=Array.from({length:size},(_,i)=>{
  const u=g.spawnUnit('worker',-6-i,0,0);
  Object.assign(u,{x:-6-i,z:0,order:'hold',ageT:40000,maturesAt:undefined});
  return u;
 });
 g.nearestWalk=(_u,x,z)=>({x,z});g.workBoard.connected=()=>true;
 return {g,b,left,right,people,review:()=>reviewSitePreparations(g,true)};
}

test('one review reads the sources once, fills the nearest places and respects the crew cap',()=>{
 const {g,b,left,right,people,review}=fixture(48);
 let reads=0;
 const stones=g.state.stones;
 Object.defineProperty(g.state,'stones',{get(){reads++;return stones;},configurable:true});
 review();
 assert.equal(reads,1);
 assert.deepEqual(people.filter(u=>u.sitePreparationId===b.id).map(u=>u.id),people.slice(0,4).map(u=>u.id));
 assert.deepEqual(people.slice(0,4).map(u=>u.node.id),[left.id,left.id,right.id,right.id]);
 assert.ok(people.slice(0,4).every(u=>u.constructionQueue.sites.includes(b.id)));
 assert.deepEqual(stones.map(n=>n.amount),[12,12]);
});

test('a gatherer can switch rocks and a second gatherer still counts their own place only once',()=>{
 const {b,left,right,people,review}=fixture();
 const [first,second,third,fourth]=people;
 for(const u of [first,third])Object.assign(u,{order:'gather',node:right});
 review();
 assert.deepEqual([first,second,third,fourth].map(u=>u.node?.id),[left.id,left.id,right.id,right.id]);
 assert.equal(fourth.sitePreparationId,b.id);
});

test('a forced review in the same tick observes departures, loaded owners and paused queues',()=>{
 const {g,b,left,people,review}=fixture();
 review();
 const [first,second,,,paused,next]=people;
 Object.assign(first,{carry:1,order:'return',node:null});
 releaseSitePreparationWorker(g,second);
 second.jobLock=true;
 paused.constructionQueue={sites:[b.id],paused:true};
 review();
 assert.equal(first.carry,1);assert.equal(first.sitePreparationId,b.id);
 assert.equal(paused.sitePreparationId,undefined);
 assert.equal(next.node,left);assert.equal(next.sitePreparationId,b.id);
 assert.equal(people.filter(u=>u.sitePreparationId===b.id).length,4);
});

test('when stall recovery clears one unreachable source the same review uses only surviving sources',()=>{
 const {g,left,right,people,review}=fixture();
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 for(const u of people)u.jobLock=true;
 review();
 g.state.time+=CLEARING_STALL_RULES.unreachableSeconds+1;
 for(const u of people)u.jobLock=false;
 let leftProbes=0;
 g.workBoard.connected=(_g,_x,_z,x)=>x===left.x?++leftProbes>6:true;
 review();
 assert.equal(left.amount,0);assert.equal(right.amount,12);
 assert.equal(leftProbes,6);
 assert.deepEqual(people.filter(u=>u.sitePreparationId!==undefined).map(u=>u.node?.id),[right.id,right.id]);
});
