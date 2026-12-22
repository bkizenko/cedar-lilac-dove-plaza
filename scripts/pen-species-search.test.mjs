import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {applyHusbandryCommand} from '../src/game/husbandryCommands.ts';
import {husbandryAI} from '../src/game/husbandry.ts';
import {PENNABLE_WILD,herdRules} from '../src/game/animalSpecies.ts';
import {queuedExplorationAI} from '../src/game/explorationOrders.ts';
import {visibleGoatsForPen,GOAT_QUEUE_RULES,goatSearchTarget,tickGoatSearchOrders,validGoatSearchOrder,searchSpecies} from '../src/game/animalOrders.ts';
import {HusbandryControls} from '../src/ui/HusbandryControls.tsx';

function fixture(){
 const g=new Game();g.reset(42);g.enterIsland();g.world.heights.fill(4);
 const pen=g.makeBld('pen',30,30,0);
 Object.assign(g.state,{units:[],buildings:[g.makeBld('townhall',0,50,0),pen],wildlife:[],trees:[],stones:[],forage:[],fish:[],autoWorkEnabled:false});
 g.vision.fill(2);g.rebuildWalk();
 const u=g.spawnUnit('worker',0,30,0);
 function wild(species,x=5){
  const a={id:g.id(),species,x,z:30,y:4,hp:20,maxHp:20,facing:0,vx:0,vz:0,wanderT:10000,fly:0,scale:1};
  g.state.wildlife.push(a);return a;
 }
 const order=(species,action='search')=>applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action,species});
 const ui=()=>renderToStaticMarkup(React.createElement(HusbandryControls,{engine:{game:g,pushHud(){}},pen:pen.id}));
 return {g,pen,u,wild,order,ui};
}
test('one search per species, queue without prepayment, strict saved intent and a single charge for real cattle',()=>{
 const {g,pen,u,wild,order,ui}=fixture();
 wild('goat',1);const cow=wild('cattle');wild('sheep');wild('ox');
 g.state.fauna??={};const html=ui();
 for(const species of PENNABLE_WILD)assert.equal(html.split('aria-label="Find and capture '+species+'"').length,2,species);
 delete g.state.fauna;assert.doesNotMatch(ui(),/Find and capture boar/);assert.equal(order('boar').accepted,false);
 const food=g.tribe(0).food;u.jobLock=true;u.job='wood';
 for(const s of ['cattle','sheep','ox','sheep'])assert.ok(order(s).accepted);
 const q=pen.goatSearch;
 assert.deepEqual(q.pending,['sheep','ox']);assert.equal(q.reason,'adult');assert.equal(g.tribe(0).food,food);
 assert.match(ui(),/Cancel search for ox/);
 assert.ok(validGoatSearchOrder(q,g.state.time,1e6));
 for(const pending of [['cattle'],['ox','ox'],['bogus']])assert.ok(!validGoatSearchOrder({...q,pending},g.state.time,1e6));
 assert.ok(validGoatSearchOrder({requestedAt:0,nextAttemptAt:0,state:'waiting'},g.state.time,1e6));
 assert.ok(order('ox','cancel-search').accepted);assert.deepEqual(q.pending,['sheep']);
 u.jobLock=false;g.state.time+=5;tickGoatSearchOrders(g);
 assert.equal(u.tamingWork?.animal,cow.id,JSON.stringify(q));assert.equal(q.paidTrials,1);
 assert.equal(g.tribe(0).food,food-herdRules('cattle').tamingFood);
 assert.ok(order('cattle','cancel-search').accepted);assert.equal(searchSpecies(pen),'sheep');assert.ok(u.tamingWork.paused);
});
test('one sheep order scouts, pays from the same pack, escorts the original animal home and advances to the next species',()=>{
 const {g,pen,u,wild,order,ui}=fixture();
 g.vision.fill(0);wild('goat',1);g.state.nextId=10000;const sheep=wild('sheep');wild('donkey');
 assert.ok(order('sheep').accepted);assert.ok(order('donkey').accepted);assert.equal(u.goatSearchPen,pen.id);
 for(let i=0;i<1500&&u.order!=='explore';i++){g.state.time+=.1;queuedExplorationAI(g,u,.1);}
 assert.equal(u.order,'explore',u.workReason);assert.equal(u.tamingWork,undefined);
 const pack=u.expedition,food=pack.food;
 g.vision.fill(2);g.exploreAI(u,.1);
 assert.equal(u.tamingWork?.animal,sheep.id,u.workReason);assert.equal(pack.food,food-herdRules('sheep').tamingFood);
 assert.equal(pen.goatSearch.paidTrials,1);assert.ok(u.tamingWork.trial.roll<u.tamingWork.trial.chance);
 for(let i=0;i<2200&&u.tamingWork;i++){g.state.time+=.1;g.navBudget=40;husbandryAI(g,u,.1);tickGoatSearchOrders(g);}
 assert.equal(u.tamingWork,undefined,u.workReason);assert.ok(g.state.livestock.some(a=>a.id===sheep.id&&a.pen===pen.id));
 assert.equal(searchSpecies(pen),'donkey');assert.match(ui(),/Sheep ×1/);
});

test('recent trails and fixed grazing signs guide a scout without tracking an unseen live body',()=>{
 const {g,u,pen,wild}=fixture();g.vision.fill(0);
 const goat=wild('goat',110);goat.grazing={x:108,z:36};
 u.huntTrail={x:84,z:36,seenAt:g.state.time,expiresAt:g.state.time+10,animal:goat.id};
 pen.goatSearch={state:'waiting',requestedAt:0,nextAttemptAt:0};
 const first=goatSearchTarget(g,u,pen);
 assert.deepEqual(first,{x:84,z:36});
 g.state.time+=11;const patch=goatSearchTarget(g,u,pen);
 assert.deepEqual(patch,{x:108,z:36});
 goat.x=-95;goat.z=-105;
 assert.deepEqual(goatSearchTarget(g,u,pen),patch);
 u.x=patch.x;u.z=patch.z;goatSearchTarget(g,u,pen);
 u.x=0;u.z=30;assert.notDeepEqual(goatSearchTarget(g,u,pen),patch,'visited signs stay checked when fog returns');
});
test('invalid species and a blocked worker do not monopolise a pen forever',()=>{
 const {g,u,pen,wild,order,ui}=fixture();
 wild('sheep');wild('goat');
 assert.equal(order('cattle').accepted,false);
 assert.match(ui(),/No wild herd/);
 u.jobLock=true;u.job='wood';
 assert.ok(order('sheep').accepted);assert.ok(order('goat').accepted);
 assert.equal(order('horse').accepted,false);
 const stock=g.tribe(0).food;
 g.state.time+=GOAT_QUEUE_RULES.searchSeconds;tickGoatSearchOrders(g);
 assert.equal(pen.goatSearch.state,'exhausted');assert.equal(pen.goatSearch.reason,'timeout');
 assert.ok(validGoatSearchOrder(pen.goatSearch,g.state.time,g.state.nextId));
 g.state.time+=2;tickGoatSearchOrders(g);assert.equal(searchSpecies(pen),'goat');
 assert.equal(g.tribe(0).food,stock);
});

test('current generated world finds an unseen native goat and returns that individual with fog and wildlife running',async()=>{
 const {FULL_HEARTHWILD_FLAGS}=await import('../src/game/startOptions.ts');
 const {mulberry32}=await import('../src/game/rng.ts');
 const {penPlan}=await import('../src/game/autoWool.ts');
 const {insidePen}=await import('../src/game/penGeometry.ts');
 const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');
 const random=Math.random;Math.random=mulberry32(42);
 try{
  const g=new Game();g.reset(42,21,{...FULL_HEARTHWILD_FLAGS,size:1040,layout:'pangaea'});g.enterIsland();
  const site=penPlan(g,g.campOf(0));assert.ok(site,'legal pasture site near camp');
  const pen=Object.assign(g.makeBld('pen',site.x,site.z,0),site);
  g.state.buildings.push(pen);g.rebuildWalk();g.updateVision(0);
  const native=new Set(g.state.wildlife.filter(a=>a.species==='goat'&&a.hp>0&&!g.visibleAt(a.x,a.z)).map(a=>a.id));
  g.state.speed=8;g.state.paused=false;
  const order=species=>applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action:'search',species});
  assert.ok(order('goat').accepted);assert.equal(pen.goatSearch.state,'searching');
  assert.ok(order('sheep').accepted);
  const restored=decodeGame(encodeGame(g));
  assert.deepEqual(restored.state.buildings.find(b=>b.id===pen.id).goatSearch,pen.goatSearch);
  assert.ok(applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action:'cancel-search',species:'sheep'}).accepted);
  let first;
  for(let i=0;i<480&&pen.goatSearch.state!=='complete';i++){
   g.step(.0625);
   if(pen.goatSearch.state==='capturing')first??=g.state.time;
  }
  assert.deepEqual(g.simulationErrors,[]);assert.equal(pen.goatSearch.state,'complete',JSON.stringify(pen.goatSearch));
  assert.ok(first<120,'a real herd was located promptly');
  const a=g.state.livestock.find(a=>a.id===pen.goatSearch.animal&&a.pen===pen.id);
  assert.ok(a&&native.has(a.id)&&insidePen(pen,a.x,a.z,.25));
  assert.equal(g.state.wildlife.some(w=>w.id===a.id),false);
  assert.equal(pen.goatSearch.paidTrials,1);
  // Exercise the outer tracking range on this map using a real, visible,
  // walkable animal after the live-order replay.
  const far=g.state.wildlife.find(a=>a.hp>0&&['goat','sheep','horse','cattle','donkey','ox'].includes(a.species)&&
    Math.hypot(a.x-pen.x,a.z-pen.z)>220&&Math.hypot(a.x-pen.x,a.z-pen.z)<440&&g.workBoard.connected(g,a.x,a.z,pen.x,pen.z));
  assert.ok(far);g.stampVision(far.x,far.z,11);
  pen.goatSearch={state:'waiting',species:far.species,requestedAt:g.state.time,nextAttemptAt:g.state.time};
  assert.ok(visibleGoatsForPen(g,pen).some(a=>a.id===far.id));
 }finally{Math.random=random;}
});

test('a larger queued animal cannot block a smaller species that fits',()=>{
 const {g,pen,u,wild}=fixture();
 wild('ox');wild('goat');
 // A 10x10 enclosure supports eight nominal places. Reserve enough for
 // an ox not to fit, without inventing a capture or spending bait.
 const n=6;g.state.livestock=[];
 for(let i=0;i<n;i++)g.state.livestock.push({id:g.id(),team:0,pen:pen.id,species:'goat',x:pen.x,z:pen.z,hp:5,sex:'female'});
 pen.goatSearch={state:'waiting',species:'ox',pending:['goat'],requestedAt:0,nextAttemptAt:0};
 g.state.time=10;tickGoatSearchOrders(g);
 assert.equal(searchSpecies(pen),'goat');
 assert.deepEqual(pen.goatSearch.pending,['ox']);
});
