import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {newHallRecord} from '../src/game/settlements/daughter.ts';
import {beginProduction,productionAI,productionIssue,pauseProductionProject,resumeProduction,tickProduction} from '../src/game/production.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {ensurePolicy} from '../src/game/realm/policy.ts';
import {localAirTemperature} from '../src/game/survivalNeeds.ts';
import {clothingSeasonAt} from '../src/game/clothingNeed.ts';
import {winterDelivery} from '../src/game/settlements/winterSupply.ts';

function setup(){
 // Use generated ground. Flattening a map in memory does not survive a save.
 const g=new Game();g.reset(42,21,{size:1040,layout:'pangaea',settlementsVersion:1,realmVersion:1});g.enterIsland();g.vision.fill(2);
 Object.assign(g.state,{autoWorkEnabled:false,time:1420,weather:'clear',nightWork:true,conflict:'quiet'});
 Object.assign(g.tribe(0),{food:8000,foodLots:{provisions:8000},items:{rawHide:2}});
 const camp=g.campOf(0);
 function add(type,centre,start,end){
  for(let radius=start;radius<=end;radius+=3)for(let i=0;i<48;i++){
   const x=centre.x+radius*Math.cos(i*Math.PI/24),z=centre.z+radius*Math.sin(i*Math.PI/24);
   if(g.placementIssue(type,x,z,0)||!g.workBoard.connected(g,camp.x,camp.z,x,z))continue;
   const b=g.makeBld(type,x,z,0);g.state.buildings.push(b);g.rebuildWalk();return b;
  }
  assert.fail('No connected site for '+type);
 }
 const far=add('townhall',camp,7,23),shop=add('tailor',far,13,27),cap=add('townhall',far,108,160);
 g.state.settlements={version:1,capital:cap.id,halls:[{...newHallRecord(far.id,'town',0),speciality:'crafts'}],nextReviewIndex:0};
 g.state.communities=[{hall:far.id,team:0,name:'Far Hearth',founded:0,emptySince:null,status:'thriving'},{hall:cap.id,team:0,name:'Old Hearth',founded:0,emptySince:null,status:'thriving'}];
 for(const v of g.state.units)if(v.team===0&&v.type==='worker'){v.homeHall=far.id;v.garment={item:'woolCoat',condition:1};}
 const u=g.spawnUnit('worker',camp.x,camp.z,0),resident=g.spawnUnit('worker',cap.x+12,cap.z+12,0);
 Object.assign(u,g.interactionSpot(u,far),{order:'hold',homeHall:far.id,garment:{item:'woolCoat',condition:1}});
 Object.assign(resident,g.interactionSpot(resident,cap),{order:'hold',homeHall:cap.id,coldSeconds:53});
 assert.equal(clothingSeasonAt(localAirTemperature(g,resident.x,resident.z)),'cold');
 assert.ok(beginProduction(g,'sewHideClothes',shop.id,u.id),productionIssue(g,'sewHideClothes',shop.id,u.id));
 const p=g.state.production.projects.at(-1);
 return {g,cap,far,resident,shop,u,p};
}
const snapshot=g=>JSON.parse(JSON.stringify(encodeGame(g)));
function advance({g,u,p},done){
 for(let i=0;i<2000&&!done()&&p.phase!=='complete';i++){
  g.state.time+=.2;g.navBudget=40;productionAI(g,u,.2);
  if(p.phase!=='complete')assert.equal(g.tribe(0).items.skinClothes??0,0,'the carried tunic is not available yet');
 }
 assert.ok(done(),JSON.stringify({phase:p.phase,reason:u.workReason,x:u.x,z:u.z,tx:u.tx,tz:u.tz,route:p.autoTownDelivery,blocked:p.blockedReason}));
}
let saved;
function restore(){
 if(!saved){
  const f=setup(),{g,u,far,cap,p,resident,shop}=f;
  advance(f,()=>p.phase==='returning'&&Math.hypot(u.x-far.x,u.z-far.z)>30);
  assert.equal(g.tribe(0).items.rawHide,0);
  assert.equal(resident.garment,undefined);assert.equal(p.actorId,u.id);
  assert.deepEqual(p.autoTownDelivery,{from:far.id,to:cap.id,good:'skinClothes',delivered:0});
  const data=snapshot(g);validateGameSave(data);saved={data,ids:[cap,far,shop,u,p,resident].map(x=>x.id)};
 }
 const g=decodeGame(structuredClone(saved.data)),[c,f,b,a,id,r]=saved.ids;
 const building=n=>g.state.buildings.find(x=>x.id===n);
 return {g,cap:building(c),far:building(f),shop:building(b),u:g.state.units.find(x=>x.id===a),p:g.state.production.projects.find(x=>x.id===id),resident:g.state.units.find(x=>x.id===r)};
}
test('daughter tailor supplies a real cold resident at the manual capital once and heads back to the workshop town',()=>{
 const f=restore(),{g,u,p,cap,far,resident}=f;
 assert.equal(g.buildingWorkReached(u,cap),false);
 const receipts=[];g.onProductionDelivery=d=>receipts.push(d);
 advance(f,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,cap));assert.equal(p.autoTownDelivery.delivered,1);
 assert.equal(resident.garment?.item,'skinClothes');assert.equal(p.autoTownDelivery.wornBy,resident.id);
 assert.equal(g.tribe(0).items.skinClothes,0);assert.equal(receipts.length,1);
 assert.equal(g.state.production.metrics.produced.skinClothes,1);
 assert.equal(u.order,'move');assert.ok(Math.hypot(u.tx-far.x,u.tz-far.z)<14);
 const back=decodeGame(snapshot(g));assert.equal(back.state.units.find(x=>x.id===resident.id).garment.item,'skinClothes');
 assert.equal(productionAI(back,back.state.units.find(x=>x.id===u.id),.2),false);
 assert.equal(back.tribe(0).items.skinClothes,0);
});
test('a loaded coat stays with its original carrier through pause, attempted reassignment and a new export order',()=>{
 const f=restore(),{g,u,p,far,cap}=f;
 assert.ok(pauseProductionProject(g,p.id));const another=g.state.units.find(x=>x.id!==u.id&&x.homeHall===far.id);
 assert.equal(resumeProduction(g,p.id,another.id),false);assert.equal(p.actorId,u.id);assert.equal(p.phase,'paused');
 assert.ok(resumeProduction(g,p.id,u.id),p.blockedReason);
 assert.ok(applyEngineCommand(g,{kind:'town-export',from:far.id,to:cap.id,good:'skinClothes'}).accepted);
 advance(f,()=>p.phase==='complete');
 assert.equal(far.townTrade.delivered,0);assert.equal(p.autoTownDelivery.delivered,1);assert.equal(g.tribe(0).items.skinClothes,0);
});
test('spring, a manual clothing choice or an absent recipient leaves a real delivered set in stores',()=>{
 for(const how of ['spring','manual','away']){
  const f=restore(),{g,cap,resident,p}=f;
  if(how==='spring')g.state.time=2240;
  if(how==='manual')resident.manualDressWeather='cold';
  if(how==='away')resident.z+=40;
  for(const u of g.state.units)if(u.homeHall===cap.id&&u!==resident)u.jobLock=true;
  advance(f,()=>p.phase==='complete');
  if(how==='spring')assert.notEqual(clothingSeasonAt(localAirTemperature(g,resident.x,resident.z)),'cold');
  assert.equal(p.autoTownDelivery.delivered,1);assert.equal(p.autoTownDelivery.wornBy,undefined);
  assert.equal(g.tribe(0).items.skinClothes,1);assert.equal(resident.garment,undefined);
 }
});
test('recipient lost during travel returns to a real cache with no false receipt',()=>{
 const f=restore(),{g,u,cap,far,p,resident}=f;
 cap.hp=0;g.rebuildWalk();advance(f,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,far));assert.equal(g.tribe(0).items.skinClothes,1);
 assert.equal(resident.garment,undefined);assert.equal(p.autoTownDelivery,null);
});
test('a dead carrier loses the paid tunic and cannot deliver or dress anyone',()=>{
 const {g,u,p,resident}=restore();u.hp=0;tickProduction(g,.1);
 assert.equal(p.phase,'lost');assert.equal(g.state.production.metrics.lost.woolCoat,1);assert.equal(g.state.production.metrics.lost.skinClothes,1);assert.equal(g.tribe(0).items.skinClothes??0,0);assert.equal(resident.garment,undefined);
});
test('local cold, a paused donor, famine, a distant hall or a prior shipment hold back a new export',()=>{
 const {g,far,cap,shop,u,p}=restore();
 const blocked=()=>{
  const proposal={...p,autoTownDelivery:undefined};
  assert.equal(winterDelivery(g,shop,u,proposal,{skinClothes:1},650,180),undefined);
  assert.equal(proposal.autoTownDelivery,null);
 };
 blocked(); // Already promised one outgoing parcel.
 delete p.autoTownDelivery;
 const coat=u.garment;delete u.garment;blocked();u.garment=coat;
 const policy=ensurePolicy(g.state.realm,{kind:'village',hallId:far.id});policy.paused=true;blocked();policy.paused=false;
 Object.assign(g.tribe(0),{food:0,foodLots:{}});blocked();
 Object.assign(g.tribe(0),{food:8000,foodLots:{provisions:8000}});
 const x=cap.x;cap.x=far.x+700;blocked();cap.x=x;
 g.tribe(0).items.skinClothes=1;blocked();g.tribe(0).items.skinClothes=0;
 assert.equal(winterDelivery(g,shop,u,{...p},{skinClothes:1},650,180)?.dest.id,cap.id);
});
test('invalid warm-clothing route metadata never makes an unearned receipt valid',()=>{
 const {g,p}=restore();
 for(const change of [{good:'woolCoat'},{delivered:1},{wornBy:1}]){
  const data=snapshot(g);Object.assign(data.state.production.projects.find(x=>x.id===p.id).autoTownDelivery,change);
  assert.throws(()=>decodeGame(data));
 }
});
test('Trade names the real carrier in both towns, then shows the person who received the garment',async()=>{
 const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
 const {TownExchange}=await import('../src/ui/hearth/TownExchange.tsx');
 const {personName}=await import('../src/game/people.ts');
 const f=restore(),{g,cap,far,u,resident,p}=f;
 const html=hall=>renderToStaticMarkup(createElement(TownExchange,{engine:{game:g},hallId:hall.id,onLocate(){}}));
 assert.ok(html(cap).includes('from Far Hearth'));
 assert.ok(html(far).includes('to Old Hearth'));
 assert.ok(html(cap).includes('Locate '+personName(u)));
 assert.ok(html(far).includes('On the way'));
 assert.equal(p.autoTownDelivery.delivered,0);
 advance(f,()=>p.phase==='complete');
 assert.ok(html(cap).includes('Fitted to '+personName(resident)));
 assert.ok(html(far).includes('Delivered'));
 assert.ok(!html(cap).includes('On the way'));
});
