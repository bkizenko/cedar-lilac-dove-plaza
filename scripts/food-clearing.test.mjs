import test from 'node:test';
import assert from 'node:assert/strict';
import {armFromStock} from '../src/game/armingCall.ts';
import {emergencyResponse} from '../src/game/defense.ts';
import {demobilizationAI} from '../src/game/demobilization.ts';
import {village,bothPeoples} from './one-auto-world.mjs';
import {foodGuardHolds,urgentFoodResponse,invalidateFoodGuard} from '../src/game/foodGuard.ts';
import {reserveSitePreparation,reviewSitePreparations,preparationCrewCap} from '../src/game/sitePreparation.ts';
import {foodDemand} from '../src/game/settlement.ts';

function clearing(team,{seconds=0,type='farm',auto=true}={}){
 const v=village(team,{people:6,auto});
 const {g,crew,node,food}=v;
 g.state.ended=null;
 const rock=node('stones','stone',-14,20,12,{rich:1,scale:1});
 const berries=node('forage','forage',-8,17);
 const site=g.makeBld(type,-14,20,team);
 assert.ok(reserveSitePreparation(g,site),'paid clearing');
 g.state.buildings.push(site);
 food(seconds*Math.max(.055,foodDemand(g,team)));
 for(const u of crew)u.hunger=seconds?0:65;
 const [picker]=crew;
 Object.assign(picker,{order:'gather',job:'food',node:berries,gatherT:.75});
 return {...v,site,rock,berries,picker,review:()=>reviewSitePreparations(g,true)};
}

bothPeoples(test,'a new field can recruit a spare hand without taking the food gatherer during famine',team=>{
 const {g,site,crew,picker,berries,rock,review}=clearing(team);
 assert.equal(urgentFoodResponse(g,picker),true);
 assert.equal(preparationCrewCap(g,team,'farm'),1);
 review();
 assert.equal(picker.job,'food');
 assert.equal(picker.node,berries);
 assert.equal(picker.gatherT,.75);
 assert.equal(picker.sitePreparationId,undefined);
 assert.equal(picker.constructionQueue,undefined);
 assert.equal(crew[1].sitePreparationId,site.id);
 assert.equal(crew[1].node,rock);
 assert.equal(rock.amount,12);
});

bothPeoples(test,'a thin reserve protects the food crew until stores recover',team=>{
 const {g,picker,site,crew,food,review}=clearing(team,{seconds:180,type:'hut'});
 for(const u of crew.slice(1))u.jobLock=true;
 assert.equal(foodGuardHolds(g,picker),true);
 assert.equal(urgentFoodResponse(g,picker),false);
 review();
 assert.equal(picker.job,'food');
 assert.equal(picker.sitePreparationId,undefined);
 food(2000);g.state.time+=5;
 assert.equal(foodGuardHolds(g,picker),false);
 review();
 assert.equal(picker.sitePreparationId,site.id);
});

test('manual play and an explicitly queued builder keep existing clearing orders',()=>{
 for(const auto of [false,true]){
  const {picker,site,review}=clearing(0,{auto});
  if(auto)picker.constructionQueue={sites:[site.id]};
  review();
  assert.equal(picker.sitePreparationId,site.id);
 }
});

test('an autonomous daughter town follows its own hunger alarm',()=>{
 for(const hungry of [false,true]){
  const {g,hall,picker,site,put,review}=clearing(0,{seconds:hungry?2000:180});
  const capital=put('townhall',160,30);
  g.state.settlements={version:1,capital:capital.id,halls:[{hall:hall.id}],nextReviewIndex:0};
  picker.homeHall=hall.id;
  picker.hunger=hungry?50:0;
  review();
  assert.equal(picker.sitePreparationId,hungry?undefined:site.id);
 }
});

test('switching off the starvation alarm leaves automatic clearing unchanged',()=>{
 const {g,site,picker,review}=clearing(0);
 g.state.starvationAlarm=false;
 review();
 assert.equal(picker.sitePreparationId,site.id);
});

test('a recently reassigned gatherer is protected even before the next food crew review',()=>{
 const {g,picker,site,berries,review}=clearing(0);
 picker.emergency={until:g.state.time+1,job:'food',defending:true};
 invalidateFoodGuard(g);
 assert.equal(foodGuardHolds(g,picker),false);
 delete picker.emergency;
 review();
 assert.equal(picker.node,berries);
 assert.equal(picker.sitePreparationId,undefined);
 assert.ok(g.state.units.some(u=>u.sitePreparationId===site.id));
});

test('a returned spear is followed by a real food receipt while another worker clears the field',()=>{
 const {g,picker,crew,site,tribe,berries,hall,store,review}=clearing(0,{seconds:180});
 Object.assign(g.state,{paused:false,fullAutonomy:false,conflict:'quiet',contacts:[],encounter:undefined});
 Object.assign(tribe,{spears:1,bows:0,blades:0});
 if(tribe.survival)tribe.survival.waterLiters=100;
 // The defender will be the nearest candidate when the site is reviewed.
 for(const [i,u] of crew.slice(1).entries()){u.x=14+i*2;u.z=40;}
 picker.homeHall=hall.id;
 Object.assign(picker,{x:0,z:36,order:'hold',job:null,node:null,gatherT:0});
 assert.ok(armFromStock(g,picker));
 picker.emergency={until:g.state.time,autoArmed:true,defending:true,job:'food',jobLock:false};
 assert.equal(tribe.spears,0);
 emergencyResponse(g,picker,.1);
 assert.ok(picker.demobilizing);
 for(let i=0;i<100&&picker.militia;i++){g.navBudget=4;demobilizationAI(g,picker,.1);}
 assert.equal(picker.type,'worker');
 assert.equal(tribe.spears,1);
 assert.equal(picker.jobLock,false);
 g.workBoard.reset();g.workBoard.assign(g,picker);
 assert.equal(picker.node,berries,picker.workReason);
 review();
 assert.equal(picker.node,berries);
 assert.ok(crew.some(u=>u!==picker&&u.sitePreparationId===site.id));
 const amount=berries.amount;
 const start=g.state.time;
 let receipt;
 for(let i=0;i<800&&!receipt;i++){
  g.step(.1);assert.deepEqual(g.simulationErrors,[]);
  receipt=g.state.simulationEvents?.recent.find(e=>e.timeSeconds>start&&e.actorId===picker.id&&e.kind==='cargo_delivered'&&e.resource==='food');
 }
 assert.ok(receipt?.amount>0,JSON.stringify({job:picker.job,order:picker.order,reason:picker.workReason,carry:picker.carry,time:g.state.time}));
 assert.ok(berries.amount<amount);
 assert.equal(tribe.spears,1);
 assert.ok([hall.id,store.id].includes(receipt.storeId));
 console.log('Returned defender',JSON.stringify({actor:picker.id,returnedSpears:tribe.spears,food:receipt.amount,store:receipt.storeId,elapsed:receipt.timeSeconds-start}));
});
