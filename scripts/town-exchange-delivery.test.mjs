import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {newHallRecord} from '../src/game/settlements/daughter.ts';
import {beginProduction,productionAI,productionIssue,productionOutputs,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {townDestination} from '../src/game/townExchange.ts';

const snapshot=g=>JSON.parse(JSON.stringify(encodeGame(g)));
function fixture(){
 const g=new Game();g.reset(42,21,{size:1040,layout:'pangaea',settlementsVersion:1});g.enterIsland();g.vision.fill(2);
 const camp=g.campOf(0);
 Object.assign(g.state,{autoWorkEnabled:false,weather:'clear',nightWork:true,conflict:'quiet',time:240});
 Object.assign(g.tribe(0),{food:300,foodLots:{provisions:300},wood:100,items:{plantFibre:4}});
 function add(type,centre,start,end){
  for(let radius=start;radius<=end;radius+=3)for(let i=0;i<48;i++){
   const x=centre.x+radius*Math.cos(i*Math.PI/24),z=centre.z+radius*Math.sin(i*Math.PI/24);
   if(g.placementIssue(type,x,z,0)||!g.workBoard.connected(g,camp.x,camp.z,x,z))continue;
   const b=g.makeBld(type,x,z,0);g.state.buildings.push(b);g.rebuildWalk();return b;
  }
  assert.fail('No connected site for '+type);
 }
 const hall=add('townhall',camp,7,23),shop=add('hearth',hall,13,25),town=add('townhall',hall,108,150);
 g.state.settlements={version:1,capital:hall.id,halls:[newHallRecord(town.id,'town',0)],nextReviewIndex:0};
 const u=g.spawnUnit('worker',camp.x,camp.z,0);
 Object.assign(u,g.interactionSpot(u,hall),{homeHall:hall.id,order:'hold'});
 const order=applyEngineCommand(g,{kind:'town-export',from:hall.id,to:town.id,good:'cordage'});
 assert.ok(order.accepted,order.reason);
 assert.ok(beginProduction(g,'twistCordageHand',shop.id,u.id),productionIssue(g,'twistCordageHand',shop.id,u.id));
 const p=g.state.production.projects.at(-1);
 // A river here makes the walk much longer than the straight-line distance.
 const distance=()=>Math.hypot(u.x-hall.x,u.z-hall.z);
 advance(g,u,p,()=>p.phase==='returning'&&distance()>35);
 assert.ok(distance()<50);assert.match(u.workReason,/Delivering 4 cordage to /);assert.equal(hall.townTrade.delivered,0);assert.equal(g.tribe(0).items.plantFibre,0);
 assert.equal(g.tribe(0).items.cordage??0,0);
 return {data:snapshot(g),hall:hall.id,town:town.id,shop:shop.id,maker:u.id,project:p.id};
}
function advance(g,u,p,stop){
 for(let i=0;i<3000&&!stop();i++){
  if(p.phase==='complete')break;
  g.state.time+=.1;g.navBudget=40;productionAI(g,u,.1);
  if(p.phase!=='complete')assert.equal(g.tribe(0).items.cordage??0,0,'no early inventory credit');
 }
 assert.ok(stop(),JSON.stringify({phase:p.phase,x:u.x,z:u.z,tx:u.tx,tz:u.tz,reason:u.workReason,blocked:p.blockedReason}));
}
let opening;
function reload(){
 opening??=fixture();
 const g=decodeGame(structuredClone(opening.data)),byId=id=>g.state.buildings.find(b=>b.id===id);
 const hall=byId(opening.hall),town=byId(opening.town),shop=byId(opening.shop);
 const u=g.state.units.find(p=>p.id===opening.maker),p=g.state.production.projects.find(p=>p.id===opening.project);
 assert.equal(p.phase,'returning');assert.equal(p.actorId,u.id);assert.equal(hall.townTrade.delivered,0);
 return {g,hall,town,shop,u,p};
}
test('a paid cordage batch walks between towns through a mid-trip save, with one delivery and no early stock',()=>{
 const {g,hall,town,u,p}=reload(),receipts=[];g.onProductionDelivery=d=>receipts.push(d);
 assert.equal(g.buildingWorkReached(u,town),false);assert.equal(g.buildingWorkReached(u,hall),false);
 advance(g,u,p,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,town));assert.equal(hall.townTrade.delivered,4);
 assert.equal(g.tribe(0).items.cordage,4);assert.equal(receipts.length,1);assert.equal(receipts[0].carrierId,u.id);
 assert.equal(g.state.production.metrics.produced.cordage,4);
 const back=decodeGame(snapshot(g)),source=back.state.buildings.find(b=>b.id===hall.id);
 assert.equal(source.townTrade.delivered,4);assert.equal(back.tribe(0).items.cordage,4);
 assert.equal(productionAI(back,back.state.units.find(x=>x.id===u.id),.1),false);assert.equal(source.townTrade.delivered,4);
});
test('a lost destination sends the same carrier back to an actual local drop, without export credit',()=>{
 const {g,hall,town,u,p}=reload();
 g.state.buildings=g.state.buildings.filter(b=>b!==town);g.rebuildWalk();
 advance(g,u,p,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,hall));assert.equal(hall.townTrade.delivered,0);
 assert.equal(g.tribe(0).items.cordage,4);assert.equal(g.state.production.metrics.completed,1);
});
test('returned production tools stay local while fired pottery exports only intact new pots',()=>{
 const {g,hall,town,shop}=reload();
 const destination=(p,good)=>{
  hall.townTrade={to:town.id,good,delivered:0};
  return townDestination(g,shop,productionOutputs(p),PRODUCTION_RECIPES[p.recipe].inputs);
 };
 assert.equal(destination({recipe:'fermentMilk',dairy:{}},'pottery'),undefined);
 assert.equal(destination({recipe:'brewSmallBeer',brewing:{}},'pottery'),undefined);
 assert.equal(destination({recipe:'strainCulturedCurd',curds:{}},'cloth'),undefined);
 const fired=destination({recipe:'fireClayHand',pottery:{broken:1}},'pottery');
 assert.equal(fired.dest,town);assert.equal(fired.quantity,3);assert.equal(fired.route.delivered,0);
 assert.equal(destination({recipe:'fireClayHand',pottery:{broken:4}},'pottery'),undefined);
 delete g.state.settlements;
 assert.equal(applyEngineCommand(g,{kind:'town-export',from:hall.id,to:town.id,good:'basket'}).accepted,false);
 assert.equal(hall.townTrade.good,'pottery');
});
