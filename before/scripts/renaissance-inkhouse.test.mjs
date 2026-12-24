import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {buildingCost,orderConstruction} from '../src/game/construction.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {productionIssue,productionAI,PRODUCTION_RECIPES,productionSlots} from '../src/game/production.ts';
import {reviewLocalCraft} from '../src/game/settlements/localWork.ts';
import {reviewMaking,wayTo} from '../src/game/strategy/making.ts';
import {holdsLodeD} from '../src/game/ladder/ladderD.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {supplyDrops,supplyApproach,supplyReached} from '../src/game/campAnchor.ts';
import {Game} from '../src/game/sim.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import {grantMethodInsight,addMethodHolder,methodWorking} from '../src/game/methods/index.ts';
import {productionCatalogue} from '../src/game/productionCatalog.ts';
import {mulberry32} from '../src/game/rng.ts';

const recipe='brewInkAtInkhouse';
let opening;
function fixture(){
 opening??=nativeDairyVillage();
 const g=decodeGame(opening.save);
 g.state.ladderD=1;
 for(const t of g.state.tribes)Object.assign(t,{food:9000,foodLots:{provisions:9000},wood:250,stone:250});
 g.state.age=g.tribe(0).age=5;
 return {g,worker:g.state.units.find(u=>u.id===opening.worker)};
}
function site(g,type,team){
 const origin=g.campOf(team),{w,d}=BUILDINGS[type];
 for(let r=15;r<=76;r+=3)for(let a=0;a<24;a++){
  const x=origin.x+Math.cos(a*Math.PI/12)*r,z=origin.z+Math.sin(a*Math.PI/12)*r;
  if(!g.placementIssue(type,x,z,team)&&g.workBoard.connected(g,origin.x,origin.z,x,z)&&!sitePreparationSurvey(g,{x,z,w,d}).blockers?.length)return {x,z};
 }
 assert.fail('No reachable site for '+type+' / '+team);
}
function checkpoint(g){
 const raw=encodeGame(g);
 validateGameSnapshotForWrite(raw);
 return decodeGame(raw);
}
function drive(g,seconds,until){
 const end=g.state.time+seconds;
 while(!until()&&g.state.time<end){
  g.state.paused=false;
  g.step(.2);
  assert.deepEqual(g.simulationErrors,[]);
 }
 assert.ok(until(),JSON.stringify({time:g.state.time,projects:g.state.production?.projects,notice:g.state.banner}));
}

test('a player pays for an Inkhouse and Auto carries its first batch through strict reload',()=>{
 const random=Math.random;Math.random=mulberry32(310);
 try{
  let {g,worker}=fixture();
  const t=g.tribe(0),home=g.campOf(0),hall=g.makeBld('townhall',home.x,home.z,0);
  g.state.buildings.push(hall);
  g.rebuildWalk();
  const point=site(g,'inkhouse',0);
  const cost=buildingCost('inkhouse',g,0);
  const stock=[t.wood,t.stone];
  delete g.state.ladderD;
  assert.match(buildingEraIssue(g,'inkhouse'),/no oak gall/);
  g.state.ladderD=1;
  t.age=4;
  assert.match(buildingEraIssue(g,'inkhouse'),/Renaissance/);
  assert.equal(g.placeBuilding('inkhouse',point.x,point.z),false);
  assert.deepEqual([t.wood,t.stone],stock);
  t.age=5;
  assert.equal(g.placeBuilding('inkhouse',point.x,point.z),true,g.state.banner);
  const works=g.state.buildings.find(b=>b.type==='inkhouse');
  assert.equal(g.finished(works),false);
  assert.ok(productionIssue(g,recipe,works.id));
  assert.deepEqual([t.wood,t.stone],[stock[0]-cost.wood,stock[1]-cost.stone]);
  assert.ok(worker.buildOrder===works.id||orderConstruction(g,works,[worker]));
  drive(g,120,()=>g.finished(works)&&worker.buildOrder===undefined);
  assert.equal(productionSlots(works),2);
  assert.ok(PRODUCTION_RECIPES[recipe].workSeconds<PRODUCTION_RECIPES.brewInk.workSeconds);
  assert.match(productionIssue(g,recipe,works.id,worker.id),/oak galls/);
  Object.assign(t.items,{oakGall:6,ink:0});
  t.iron=1;
  worker.jobLock=false;
  worker.homeHall=hall.id;
  g.setAutoWork(true);
  assert.equal(productionIssue(g,recipe,works.id,worker.id),null);
  reviewLocalCraft(g,hall,[works],[worker]);
  const job=g.state.production.projects.find(p=>p.recipe===recipe);
  assert.ok(job,worker.workReason);
  assert.equal(job.actorId,worker.id);
  assert.equal(t.items.oakGall,0);
  assert.equal(t.iron,0);
  assert.equal(t.items.ink,0);
  drive(g,100,()=>job.phase==='returning');
  g=checkpoint(g);
  drive(g,120,()=>g.state.production.projects.find(p=>p.id===job.id)?.phase==='complete');
  assert.equal(g.tribe(0).items.ink,4);
  assert.equal(g.state.production.metrics.consumed.oakGall,6);
  assert.equal(g.state.production.metrics.consumed.ironMetal,1);
  assert.equal(checkpoint(g).tribe(0).items.ink,4);
 }finally{Math.random=random;}
});

test('a rival maker selects and delivers the paid Inkhouse recipe through shared rules',()=>{
 const {g}=fixture();
 const team=1;
 const t=g.tribe(team);
 t.age=5;
 const home=g.campOf(team),point=site(g,'inkhouse',team);
 const works=g.makeBld('inkhouse',point.x,point.z,team);
 const hall=g.makeBld('townhall',home.x,home.z,team);
 g.state.buildings.push(hall,works);
 g.state.lodes.push({id:g.id(),kind:'gall',x:point.x,z:point.z,y:g.height(point.x,point.z),amount:20,maxAmt:20,regenT:0,scale:1,rich:1});
 assert.equal(holdsLodeD(g,team,'gall'),true);
 g.rebuildWalk();
 const maker=g.spawnUnit('worker',home.x,home.z,team);
 Object.assign(maker,{jobLock:false,order:'idle',maturesAt:0});
 Object.assign(t.items??={}, {ink:0,oakGall:6});
 t.iron=1;
 const drop=supplyDrops(g,team).find(d=>d.kind==='building'&&d.id===hall.id);
 assert.ok(drop);
 const spot=supplyApproach(g,maker,drop);
 assert.ok(spot);
 Object.assign(maker,{x:spot.x,z:spot.z,y:g.height(spot.x,spot.z)});
 assert.ok(supplyReached(g,maker,drop,spot));
 for(const u of g.state.units)if(u.team===team&&u!==maker)u.jobLock=true;
 assert.deepEqual(wayTo(g,team,'ink')?.first,{do:'make',recipe});
 assert.equal(reviewMaking(g,team),true);
 const job=g.state.production?.projects.find(p=>p.team===team&&p.recipe===recipe);
 assert.ok(job);
 assert.equal(job.actorId,maker.id);
 assert.equal(t.items.ink,0);
 assert.equal(t.items.oakGall,0);
 assert.equal(t.iron,0);
 for(let n=0;n<1300&&job.phase!=='complete';n++){
  g.state.time+=.2;
  g.navBudget=8;
  productionAI(g,maker,.2);
 }
 assert.equal(job.phase,'complete',job.blockedReason);
 assert.equal(t.items.ink,4);
 assert.equal(checkpoint(g).tribe(team).items.ink,4);
});

test('the new blueprints need the ink method in methods worlds and stay out of older worlds',()=>{
 const g=new Game();
 g.reset(4242,10,{methodsVersion:1,ladderDVersion:1});
 g.enterIsland();
 runExtensionTicks(g,1);
 g.state.age=g.tribe(0).age=5;
 const worker=g.state.units.find(u=>u.team===0&&u.type==='worker');
 assert.match(buildingEraIssue(g,'inkhouse'),/dedicated ink benches/i);
 const home=g.campOf(0),b=g.makeBld('inkhouse',home.x+15,home.z,0);
 g.state.buildings.push(b,g.makeBld('fibreWorkshop',home.x-15,home.z,0));
 assert.match(productionIssue(g,recipe,b.id),/iron-gall ink/i);
 for(const id of ['fibre.gallInk','build.inkhouse']){
  grantMethodInsight(g,0,id,1,'lesson');
  assert.match(buildingEraIssue(g,'inkhouse'),/dedicated ink benches/i);
  addMethodHolder(g,0,id,worker.id,'lesson','learned method fixture');
  assert.ok(methodWorking(g,0,id));
 }
 assert.equal(buildingEraIssue(g,'inkhouse'),null);
 assert.match(productionIssue(g,recipe,b.id),/oak galls/);
 const legacy=decodeGame(nativeDairyVillage().save);
 assert.match(buildingEraIssue(legacy,'inkhouse'),/no oak gall/);
 assert.ok(!productionCatalogue(legacy).buildings.some(site=>site.id==='inkhouse'));
 checkpoint(legacy);
});
