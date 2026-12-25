import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {knownSettlementSite} from '../src/game/barter.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {answerTradeOffer,proposeTradeOffer,tickTradeNeeds,tradeAnswerBlocker,tradeNeedsAI} from '../src/game/tradeNeeds.ts';

function ground(g){
 g.world.heights.fill(4);
 g.world.rivers=[];
 g.world.features=[];
 g.rebuildWalk();
}

function fixture(){
 const g=new Game();
 g.reset(123456,3);
 g.enterIsland();
 g.state.units=[];
 g.state.buildings=[];
 g.state.livestock=[];
 for(const kind of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[kind]=[];
 for(const tribe of g.state.tribes)Object.assign(tribe,{food:2000,foodLots:undefined,wood:0,stone:0,copper:0,iron:0,
  spears:0,bows:0,blades:0,aggro:0,hostile:false,ally:false,trust:.8,tension:0,age:2,items:{}});
 Object.assign(g.tribe(1),{food:900,foodLots:{fish:90,bread:810}});
 Object.assign(g.tribe(2),{food:0,foodLots:{},wood:320});
 ground(g);
 g.state.buildings.push(g.makeBld('townhall',0,0,1),g.makeBld('townhall',70,0,2),g.makeBld('townhall',-300,-200,0));
 g.rebuildWalk();
 const adults=Array.from({length:10},(_,i)=>g.spawnUnit('worker',8+i*3,6,1));
 for(const unit of adults)unit.order='hold';
 for(let i=0;i<10;i++)g.spawnUnit('worker',78+i*1.5,6,2).order='hold';
 g.spawnUnit('worker',-300,-190,0).order='hold';
 const carts=adults.slice(-2);
 for(const unit of carts)unit.haulage='cart';
 const witness=adults[0];
 const start={x:witness.x,z:witness.z};
 Object.assign(witness,{x:75,z:5});
 g.state.time+=3;
 assert.ok(knownSettlementSite(g,2,1));
 Object.assign(witness,start);
 return {g,adults,carts};
}

function inheritedOffer(g,food,wood){
 const r=proposeTradeOffer(g,1,2,'food','wood',16);
 assert.ok(r.ok,JSON.stringify(r));
 const o=r.offer;
 assert.equal(o.water,undefined);
 // Use saved terms from before quotes were recorded. Public quote limits are independent.
 delete o.quoted;
 o.give.amount=food;
 o.get.amount=wood;
 return o;
}

function drive(g,offer,phase){
 const end=g.state.time+400;
 while(offer.phase!==phase&&g.state.time<end){
  g.state.time+=.1;
  for(const id of [...offer.carriers,...offer.escorts]){
   const actor=g.state.units.find(unit=>unit.id===id);
   tradeNeedsAI(g,actor,.1);
  }
  tickTradeNeeds(g,.1);
 }
 assert.equal(offer.phase,phase,offer.reason);
}

test('a two-cart shipment can bypass the nearer foot carriers and save both legs',()=>{
 let {g,carts}=fixture();
 let offer=inheritedOffer(g,225,120);
 const id=offer.id;
 const before=JSON.stringify(encodeGame(g));
 assert.equal(tradeAnswerBlocker(g,id),'');
 assert.equal(JSON.stringify(encodeGame(g)),before,'preview changes neither actors nor reserves');
 assert.equal(answerTradeOffer(g,id,true),true);
 assert.equal(offer.phase,'loading',offer.reason);
 assert.deepEqual(new Set(offer.carriers),new Set(carts.map(unit=>unit.id)));
 assert.equal(g.state.units.filter(unit=>unit.team===1&&unit.tradeNeedsId===undefined).length,8);
 drive(g,offer,'outbound');
 assert.equal(offer.lines.reduce((total,line)=>total+line.amount,0),225);
 assert.ok(offer.lines.every(line=>line.amount<=160));
 const saved=encodeGame(g);
 validateGameSnapshotForWrite(saved);
 g=decodeGame(saved);
 ground(g);
 offer=g.state.tradeNeeds.offers.find(entry=>entry.id===id);
 drive(g,offer,'complete');
 assert.equal(g.tribe(1).food,675);
 assert.equal(g.tribe(1).wood,120);
 assert.equal(g.tribe(2).foodLots.fish,90);
 assert.equal(g.tribe(2).foodLots.bread,135);
 assert.equal(g.tribe(2).wood,200);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('nearby workers keep small shipments, and carts committed elsewhere stay home',()=>{
 const small=fixture();
 const ordinary=inheritedOffer(small.g,16,12);
 assert.equal(answerTradeOffer(small.g,ordinary.id,true),true);
 assert.equal(ordinary.phase,'loading',ordinary.reason);
 assert.equal(ordinary.carriers.length,1);
 assert.ok(!small.carts.some(unit=>ordinary.carriers.includes(unit.id)));

 const busy=fixture();
 for(const unit of busy.carts)unit.jobLock=true;
 const large=inheritedOffer(busy.g,400,120); // more than the eight on foot can carry
 assert.equal(tradeAnswerBlocker(busy.g,large.id),'too-heavy');
 assert.equal(answerTradeOffer(busy.g,large.id,true),true);
 assert.equal(large.phase,'declined');
 assert.equal(busy.g.tribe(1).food,900);
 assert.equal(busy.g.tribe(2).wood,320);
});

test('even the capable carts cannot take the last three adults away from home',()=>{
 const {g,adults,carts}=fixture();
 for(const unit of adults)if(unit!==adults[0]&&unit!==adults[1]&&!carts.includes(unit))unit.hp=0;
 const large=inheritedOffer(g,225,120);
 assert.equal(tradeAnswerBlocker(g,large.id),'home-short');
 assert.equal(answerTradeOffer(g,large.id,true),true);
 assert.equal(large.phase,'declined');
 assert.equal(g.tribe(1).food,900);
 assert.equal(g.tribe(2).wood,320);
});
