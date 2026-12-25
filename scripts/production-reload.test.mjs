import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {tickLadderGoods} from '../src/game/ladder/ladderA.ts';
import {tickTinLodes} from '../src/game/bronze.ts';
import {tickRegionalPressing} from '../src/game/regionalGoods.ts';
import {tickAge6Goods} from '../src/game/age6Rivals.ts';
import {AGE6_RULES} from '../src/game/ladder/age6.ts';
import {tickRivalSteel} from '../src/game/lateAgeRules.ts';

function village(){
 const g=new Game();g.reset(123456,3);g.enterIsland();g.state.time=610;
 const t=g.tribe(1),hall=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');
 const worker=g.state.units.find(u=>u.team===1);
 const p=hall??worker;assert.ok(p);
 if(!hall)g.state.buildings.push(g.makeBld('townhall',p.x,p.z,1));
 const forge=g.makeBld('forge',p.x+15,p.z,1);forge.build=1;g.state.buildings.push(forge);
 Object.assign(t,{age:4,food:2000,foodLots:{provisions:2000},wood:200,iron:40,items:{}});
 const base=g.state.lodes.find(n=>n.kind==='gold');
 g.state.lodes=['gold','tin'].map((kind,i)=>({...base,id:g.state.nextId++,kind,x:p.x+20,z:p.z+i*4,amount:100,maxAmt:100}));
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.rebuildWalk();
 return g;
}
function review(g){tickRegionalPressing(g);tickTinLodes(g);tickLadderGoods(g);tickRivalSteel(g);}
function read(g){
 const t=g.tribe(1);
 return {food:t.food,wood:t.wood,iron:t.iron,items:{...t.items},ground:g.state.lodes.map(n=>n.amount)};
}
const save=g=>JSON.parse(JSON.stringify(encodeGame(g)));
test('reopening a trading village cannot produce or charge another batch in the same period',()=>{
 let g=village();review(g);const after=read(g);
 assert.equal(after.items.gold,1);assert.equal(after.items.tinOre,6);
 assert.deepEqual(after.ground,[99,94]);assert.ok(after.items.steel>0);
 console.log('paid once',after);
 for(let n=0;n<3;n++){
  const raw=save(g);validateGameSnapshotForWrite(raw);g=decodeGame(raw);
  g.state.time=899;review(g);assert.deepEqual(read(g),after);
 }
 g.state.time=900;review(g);const next=read(g);
 assert.equal(next.items.gold,2);assert.equal(next.items.tinOre,12);assert.deepEqual(next.ground,[98,88]);
 assert.ok(next.food<after.food);review(g);assert.deepEqual(read(g),next);
});

test('reviews are independent across a mid-period save, including period zero and older worlds',()=>{
 let g=village();g.state.time=0;tickLadderGoods(g);
 const raw=save(g);assert.equal(raw.state.goodsReviewPeriod,0);
 assert.equal(raw.state.tinReviewPeriod,undefined);
 tickTinLodes(g);assert.equal(raw.state.tinReviewPeriod,undefined,'the encoded snapshot stays independent');
 g=decodeGame(raw);tickLadderGoods(g);tickTinLodes(g);
 assert.deepEqual(read(g).ground,[99,94]);
 const old=save(g);delete old.state.tinReviewPeriod;delete old.state.goodsReviewPeriod;
 g=decodeGame(old);tickLadderGoods(g);tickTinLodes(g);assert.deepEqual(read(g).ground,[98,88]);
 const again=save(g);again.state.steelReviewPeriod=-1;again.state.pressReviewPeriod='invalid';again.state.flintReviewPeriod=999;
 g=decodeGame(again);
 for(const k of ['steelReviewPeriod','pressReviewPeriod','flintReviewPeriod'])assert.equal(g.state[k],undefined);
 tickLadderGoods(g);tickTinLodes(g);assert.deepEqual(read(g).ground,[98,88]);
});

test('the optional rival flint batch keeps its own clock and remains off by default',()=>{
 const g=new Game();g.reset(2,18,{size:1040,layout:'archipelago',flowFieldVersion:1});g.enterIsland();
 const t=g.tribe(1),home=g.state.units.find(u=>u.team===1);assert.ok(home);
 Object.assign(t,{food:2000,foodLots:{provisions:2000},items:{}});
 for(let i=0;i<AGE6_RULES.rivalMinPop;i++)g.spawnUnit('worker',home.x,home.z,1);
 const original=AGE6_RULES.rivals;assert.equal(original,false);
 tickAge6Goods(g);assert.equal(g.state.flintReviewPeriod,undefined);
 try{
  AGE6_RULES.rivals=true;tickAge6Goods(g);assert.equal(t.items.flint,AGE6_RULES.rivalOut);
  const again=decodeGame(save(g));tickAge6Goods(again);assert.equal(again.tribe(1).food,t.food);assert.equal(again.tribe(1).items.flint,t.items.flint);
  again.state.time=900;tickAge6Goods(again);assert.equal(again.tribe(1).items.flint,2*AGE6_RULES.rivalOut);
 }finally{AGE6_RULES.rivals=original;}
});
