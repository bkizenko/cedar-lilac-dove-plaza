import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {growChoices} from '../src/ui/growth/growChoices.ts';
import {homeStoreys} from '../src/game/buildingFabric.ts';
import {orderGrowth} from '../src/game/biggerTaller.ts';
import {readMoments,shortFood,updateFeed,startFeed,NEWS_TIMING,FOOD_NEWS} from '../src/ui/hearth/momentFeed.ts';

/** Flat dry ground, full stores, one hall, eight workers and the building under test. */
function village(age,type){
 const g=new Game();g.reset(345,2,{...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];
 for(const k of ['units','buildings','trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];
 g.vision.fill(2);const t=g.tribe(0);t.age=age;g.state.age=age;t.wood=900;t.stone=900;t.food=3000;t.foodLots={provisions:3000};
 const hall=g.makeBld('townhall',0,0,0),b=g.makeBld(type,34,0,0);
 for(const x of [hall,b]){x.build=1;x.hp=x.maxHp;g.state.buildings.push(x);}
 for(let i=0;i<8;i++)g.spawnUnit('worker',14+i,14,0).ageT=40000;
 g.rebuildWalk();return {g,b};
}
const by=(list,way)=>list.find(c=>c.way===way);

test('a house with the stores full is offered a floor at a plain price, and the offer is the real order',()=>{
 const {g,b}=village(1,'house'),up=by(growChoices(g,b),'taller');
 assert.ok(up);assert.equal(up.why,null);assert.ok(up.gain);assert.ok(up.cost.length>0&&up.cost.every(c=>c.n>0&&!c.short));
 const before=JSON.stringify(g.state);growChoices(g,b);assert.equal(JSON.stringify(g.state),before,'reading changes nothing');
 const floors=homeStoreys(b);
 assert.equal(orderGrowth(g,b.id,'taller',0).accepted,true);
 for(let i=0;i<1500&&homeStoreys(b)===floors;i++)g.step(.1);
 assert.equal(homeStoreys(b),floors+1);
});

test('empty stores mark what is missing but the order stays open, because people fetch it',()=>{
 const {g,b}=village(1,'house');const t=g.tribe(0);t.wood=0;t.stone=0;
 const up=by(growChoices(g,b),'taller');
 assert.equal(up.why,null);assert.ok(up.cost.some(c=>c.short));
});

test('a refusal is said in a few plain words',()=>{
 const {g,b}=village(0,'house'),up=by(growChoices(g,b),'taller');
 assert.equal(up.why,'From the Bronze Age');assert.deepEqual(up.cost,[]);
});

test('a hut says what it can become',()=>{
 const {g,b}=village(1,'hut'),home=by(growChoices(g,b),'home');
 assert.ok(home);assert.equal(home.label,'Timber home');
});

test('a food warning goes once the larder is good again or the news is old; the journal keeps it',()=>{
 const {g}=village(1,'house');const text='Food crisis: ready meals are nearly gone; people are eating raw scraps. Recent: 40 made, 90 eaten.';
 g.state.time=2000;g.state.realm.reports=[{id:9001,at:1990,text,severity:'alarm',cause:'food:outlook'}];
 const live=()=>readMoments(g,false).filter(m=>m.food);
 g.tribe(0).food=0;g.tribe(0).foodLots={};
 assert.equal(live().length,1);assert.equal(live()[0].panel,'food');assert.doesNotMatch(live()[0].body,/Recent/);
 g.state.time=1990+FOOD_NEWS.stale+1;assert.equal(live().length,0,'last season’s warning is not news');
 g.state.time=2000;g.tribe(0).food=90000;g.tribe(0).foodLots={provisions:90000};assert.equal(live().length,0,'the larder is full again');
 assert.equal(readMoments(g).filter(m=>m.food).length,1);
 assert.ok(shortFood(text).length<=121);
});

test('a resting pointer keeps a card for a while, not for ever',()=>{
 const a={id:'a',kind:'urgent',at:1,title:'a',body:'a'};
 let f=updateFeed(startFeed([],0),[a],1,0);assert.equal(f.queue[0].id,'a');
 for(let i=0;i<10;i++)f=updateFeed(f,[a],2+i,1,true);assert.equal(f.queue[0]?.id,'a');
 for(let i=0;i<NEWS_TIMING.hold+NEWS_TIMING.urgent+2;i++)f=updateFeed(f,[a],12+i,1,true);
 assert.equal(f.queue.length,0);
});
