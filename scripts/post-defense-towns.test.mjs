import test from 'node:test';
import assert from 'node:assert/strict';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {finishSeaRaid} from '../src/game/raiders.ts';
import {localDeliveryReceipt} from './defense-grow.mjs';
import {Game} from '../src/game/sim.ts';
import {soundDefenseHorn} from '../src/game/defense.ts';

function twoTowns(t,auto){
 const random=Math.random;
 let seed=4729;
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 t.after(()=>{Math.random=random;});
 const g=new Game();
 g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 Object.assign(g.state,{units:[],buildings:[],campSites:[{team:0,x:0,z:30}],autoWorkEnabled:auto,fullAutonomy:false,
   weather:'clear',weatherT:10000,visitorTimer:10000,raidT:10000,birthT:10000,calamityT:10000,
   conflict:'quiet',paused:false,contacts:[],encounter:undefined});
 for(const key of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[key]=[];
 for(const tribe of g.state.tribes)tribe.thinkT=10000;
 Object.assign(g.tribe(0),{age:2,food:360,foodLots:{provisions:360},wood:0,stone:0,spears:12,bows:0,blades:0,items:{}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=250;
 const halls=[0,165].map(x=>{
   const hall=g.makeBld('townhall',x,30,0);
   g.state.buildings.push(hall,g.makeBld('warehouse',x-21,31,0),g.makeBld('barracks',x+21,31,0));
   for(const offset of [-24,-12,0,12,24])g.state.buildings.push(g.makeBld('hut',x+offset,10,0));
   for(let i=0;i<6;i++)g.state.forage.push({id:g.id(),kind:'forage',x:x-20+8*i,z:53,y:4,amount:240,maxAmt:240,regenT:0,rich:1,scale:1});
   return hall;
 });
 g.dayPhase=()=>.5;g.vision.fill(2);g.rebuildWalk();
 for(const hall of halls)for(let i=0;i<12;i++){
   const u=g.spawnUnit('worker',hall.x+(i%6-2.5)*2,hall.z+6+Math.floor(i/6)*3,0);
   u.homeHall=hall.id;u.y=4;u.selected=true;
 }
 g.assignJob('food');g.clearSelect();
 return {g,halls,people:[...g.state.units]};
}

test('the alarm waits for the last attacking raider, even after another band withdraws alive',t=>{
 const {g,halls,people}=twoTowns(t,false);
 const band=halls.map(h=>{
  const e=g.spawnUnit('spearman',h.x+9,40,3);
  e.seaRaid={x:h.x+96,z:40,goalX:h.x,goalZ:h.z,phase:'raid',thinkAt:0,departAt:480};
  e.order='move';return e;
 });
 const campaign=g.state.raidCampaign={active:true,adults:people.length,buildings:g.state.buildings.length,loss:0};
 band[0].seaRaid.phase='retreat';
 finishSeaRaid(g);assert.equal(campaign.active,true);
 band[1].seaRaid.phase='retreat';band[1].order='attack';band[1].target=people.at(-1);
 finishSeaRaid(g);assert.equal(campaign.active,true);
 band[1].order='move';band[1].target=null;
 finishSeaRaid(g);assert.equal(campaign.active,false);
 assert.ok(band.every(e=>e.hp>0&&g.state.units.includes(e)));
});

for(const auto of [false,true])test('two Iron Age towns resume food deliveries after successive raids with Auto '+(auto?'on':'off'),t=>{
 const {g,halls,people}=twoTowns(t,auto);
 const stock=g.tribe(0).spears;
 const detail=u=>[u.id,u.homeHall,u.type,u.job,u.order,u.workReason,Math.round(u.x),Math.round(u.z),u.carry];
 function until(seconds,done){
   const end=g.state.time+seconds;
   while(g.state.time<end&&!done()){
     g.step(.1);
     assert.deepEqual(g.simulationErrors,[]);
     assert.equal(g.tribe(0).spears+people.filter(u=>u.militia).length,stock);
     assert.ok(!g.state.paused&&!g.state.ended);
   }
   assert.ok(done(),JSON.stringify({
    time:g.state.time,active:g.state.raidCampaign?.active,
    invaders:g.state.units.filter(u=>u.team===3).map(u=>[u.id,u.hp,u.order,u.seaRaid?.phase,u.workReason]),
    defenders:people.filter(u=>u.militia||u.emergency||u.demobilizing).map(detail)
   }));
 }
 for(let wave=1;wave<=2;wave++){
   // The second band is spotted on approach, giving workers time to reach stores.
   if(wave===2){
     for(const h of halls)soundDefenseHorn(g,h.id);
     until(25,()=>halls.every(h=>people.some(u=>u.homeHall===h.id&&u.militia))&&g.tribe(0).spears===0);
   }
   const invaders=halls.map(h=>{
     const e=g.spawnUnit('spearman',h.x+9,40,3);
     // Arrive fit to fight with a landing to retreat to if wounded.
     e.seaRaid={x:h.x+96,z:40,goalX:h.x,goalZ:h.z,phase:'raid',thinkAt:0,departAt:g.state.time+480};
     e.order='move';e.y=4;return e;
   });
   g.state.raidCampaign={active:true,adults:people.length,buildings:g.state.buildings.length,loss:0,people:people.map(u=>u.id),sites:g.state.buildings.map(b=>b.id)};
   g.updateVision();
   for(const h of halls)soundDefenseHorn(g,h.id);
   const armed=new Set();
   until(65,()=>{
     for(const u of people)if(u.militia)armed.add(u);
     return invaders.every(e=>e.hp<e.maxHp&&(e.hp<=0||withdrawingRaider(e)))&&!g.state.raidCampaign.active;
   });
   assert.equal(armed.size,stock);
   const start=g.state.time;
   const outcome=invaders.map(e=>({id:e.id,hp:e.hp,initial:e.maxHp,withdrawing:withdrawingRaider(e)}));
   for(const h of halls)assert.ok([...armed].some(u=>u.homeHall===h.id),'both towns borrowed weapons');
   // Only count a delivery after the same person has started fresh field work.
   const gathered=new Map(),delivered=new Map();
   let cursor=(g.state.simulationEvents?.nextSequence??1)-1;
   function observe(){
     for(const u of armed)if(!u.militia&&!u.emergency&&!u.demobilizing&&!gathered.has(u)&&u.order==='gather'&&u.node?.kind==='forage'&&u.carry===0)gathered.set(u,g.state.time);
     for(const e of g.state.simulationEvents?.recent??[]){
       if(e.sequence<=cursor)continue;
       assert.equal(e.sequence,++cursor);
       if(e.timeSeconds<=start||e.kind!=='cargo_delivered'||e.resource!=='food')continue;
       const actor=people.find(u=>u.id===e.actorId);
       if(!gathered.has(actor)||e.timeSeconds<=gathered.get(actor))continue;
       const receipt=localDeliveryReceipt(g,halls,actor,e);
       if(receipt)delivered.set(receipt.hall,receipt);
     }
   }
   until(90,()=>{
     observe();
     return people.every(u=>!u.emergency&&!u.demobilizing&&!u.militia);
   });
   const stoodDownAt=g.state.time;
   assert.equal(g.tribe(0).spears,stock);
   assert.ok(people.every(u=>u.hp>0&&u.job==='food'&&u.jobLock));
   until(130,()=>{
     observe();
     return delivered.size===halls.length;
   });
   assert.ok(halls.every(h=>delivered.has(h.id)));
   assert.equal(g.state.raidCampaign.active,false);
   assert.ok(people.every(u=>!u.emergency&&!u.militia&&!u.demobilizing));
   console.log(JSON.stringify({auto,wave,outcome,raidEndedAt:start,stoodDownAt,armed:armed.size,spears:g.tribe(0).spears,deliveries:[...delivered.values()]}));
 }
});
