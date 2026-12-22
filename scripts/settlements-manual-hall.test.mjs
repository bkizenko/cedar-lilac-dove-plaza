import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {stockSnapshot,stockSpent,undoPlacement} from '../src/ui/commandUndo.ts';
import {tickCommunities} from '../src/game/communities.ts';
import {foundHearth} from '../src/game/settlements/foundingCard.ts';
import {settlementProgress} from '../src/game/settlements/view.ts';
import {fundConstructionPlans} from '../src/game/construction.ts';

import {Game} from '../src/game/sim.ts';
import {coreStartOptions,DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {pioneerSite} from '../src/game/settlements/volunteers.ts';
import {pendingSitePreparation,reviewSitePreparations,FOUNDING_STALL_SECONDS} from '../src/game/sitePreparation.ts';

function place(g,x=260,z=170){
 g.vision.fill(2);g.exploredAt=()=>true;g.state.autoWorkEnabled=false;
 assert.ok(g.placeBuilding('townhall',x,z),g.state.banner);
 return g.state.buildings.at(-1);
}
const residents=(g,b)=>g.state.units.filter(u=>u.homeHall===b.id);
test('ordinary placement sends a reachable named family once, protects orders, and Undo restores its actual origin',()=>{
 const {g,far,farPeople}=realmFixture();
 const [station,locked,selected,worker,child]=farPeople;
 station.stationOnArrival=true;locked.jobLock=true;selected.selected=true;
 child.parents=[worker.id];child.maturesAt=g.state.time+300;
 const start=stockSnapshot(g),hall=place(g);
 const spent=stockSpent(start,stockSnapshot(g));
 assert.equal(hall.settlerOrigin,far.id);assert.equal(spent.wood,60);
 assert.equal(residents(g,hall).length,4);
 assert.equal(child.homeHall,hall.id);assert.equal(child.order,'move');assert.equal(child.buildOrder,undefined);
 assert.ok([station,locked,selected].every(u=>u.homeHall===far.id&&u.order==='hold'&&!u.constructionQueue));
 assert.equal(g.state.units.filter(u=>u.buildOrder===hall.id).length,3);
 assert.match(settlementProgress(g)[0].label,/4 settlers/);
 tickCommunities(g,31);assert.equal(residents(g,hall).length,4);
 const saved=decodeGame(encodeGame(g));
 const restored=saved.state.buildings.find(b=>b.id===hall.id);
 assert.equal(restored.settlerOrigin,far.id);assert.equal(residents(saved,restored).length,4);
 assert.ok(undoPlacement(g,{buildingId:hall.id,spent,placedAt:0}).accepted);
 assert.equal(residents(g,far).length,8);assert.equal(g.tribe(0).wood,start.wood);
 assert.ok(!g.state.units.some(u=>u.buildOrder===hall.id||u.constructionQueue?.sites.includes(hall.id)));
 assert.equal(settlementProgress(g).length,0);
});
test('temporarily busy families retry even in a legacy world without charters. Older halls do not recruit',()=>{
 const {g,cap,far,capPeople,farPeople}=realmFixture({farResidents:0});
 delete g.state.settlements;
 for(const u of capPeople)u.jobLock=true;
 const hall=place(g,-260,180);
 assert.equal(hall.settlerOrigin,0);assert.equal(residents(g,hall).length,0);
 for(const u of capPeople)u.jobLock=false;
 tickCommunities(g,31);assert.equal(hall.settlerOrigin,cap.id);
 assert.equal(residents(g,hall).length,2);assert.equal(residents(g,cap).length,2);
 assert.equal(residents(g,far).length,farPeople.length);assert.equal(g.state.settlements,undefined);
});
test('unfunded manual hall charges once. A later charter uses only its chosen crew',()=>{
 const {g,capPeople,far}=realmFixture();g.tribe(0).wood=0;
 const hall=place(g);
 assert.equal(hall.plannedCost.wood,60);assert.equal(residents(g,hall).length,3);
 assert.equal(g.state.units.filter(u=>u.buildOrder===hall.id).length,1);
 g.tribe(0).wood=100;fundConstructionPlans(g,hall);fundConstructionPlans(g,hall);
 assert.equal(g.tribe(0).wood,40);assert.equal(hall.plannedCost,undefined);
 g.tribe(0).wood=300;
 const party=capPeople.slice(0,2).map(u=>u.id);
 const result=foundHearth(g,{x:-260,z:-175},'town',{party});assert.ok(result.ok,result.reason);
 const other=g.state.buildings.find(b=>b.id===result.hall);
 assert.equal(other.settlerOrigin,undefined);
 assert.deepEqual(residents(g,other).map(u=>u.id),party);
 assert.equal(residents(g,far).length,5);
});

test('a distant surveyed site on native desert terrain is physically built by its new residents with Auto off',()=>{
 const g=new Game(),seed=134;
 const options=coreStartOptions({...DEFAULT_START_OPTIONS,seed,preset:'desert',size:1040});
 g.reset(seed,21,{...newWorldArgs(options).request,settlementsVersion:1});
 g.enterIsland();const home=g.campOf(0),cap=g.makeBld('townhall',home.x,home.z,0);
 g.state.buildings.push(cap);
 Object.assign(g.tribe(0),{wood:500,stone:300,stoneStage:2});
 g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();
 const site=pioneerSite(g,cap);
 assert.ok(site&&Math.hypot(site.x-cap.x,site.z-cap.z)>220);
 const count=g.state.units.length;
 const hall=place(g,site.x,site.z),crew=residents(g,hall);
 assert.ok(crew.length>=2,g.state.banner);
 assert.ok(crew.every(u=>Math.hypot(u.x-hall.x,u.z-hall.z)>180));
 assert.equal(g.state.units.length,count);
 for(let i=0;i<1500&&!g.finished(hall);i++){
  g.state.time+=.2;g.navBudget=30;
  for(const u of crew)g.workerAI(u,.2);
 }
 assert.ok(g.finished(hall),JSON.stringify(crew.map(u=>[u.order,u.workReason,Math.round(Math.hypot(u.x-hall.x,u.z-hall.z))])));
 assert.equal(hall.settlerOrigin,undefined);
 assert.ok(crew.some(u=>g.buildingWorkReached(u,hall)));
 assert.equal(residents(g,hall).length,crew.length);
});

test('a manual woodland hall keeps its clearing and party after the charter timeout until the player cancels',()=>{
 const {g,far}=realmFixture();
 g.state.trees.push({kind:'tree',maxAmt:60,x:262,z:172,amount:60,id:g.id()});
 const logs=g.tribe(0).wood,hall=place(g);
 assert.ok(pendingSitePreparation(hall));
 assert.ok(residents(g,hall).some(u=>u.sitePreparationId===hall.id));
 g.state.time+=FOUNDING_STALL_SECONDS+1;
 reviewSitePreparations(g,true);
 assert.ok(hall.hp>0&&pendingSitePreparation(hall));
 assert.equal(g.tribe(0).wood,logs-60);assert.equal(residents(g,hall).length,3);
 assert.ok(g.state.units.filter(u=>u.sitePreparationId===hall.id).every(u=>u.homeHall===hall.id));
 g.state.selBld=hall;g.recycleSelected();
 assert.equal(hall.hp,0);assert.equal(g.tribe(0).wood,logs);
 assert.equal(residents(g,far).length,8);
 assert.ok(!g.state.units.some(u=>u.homeHall===hall.id||u.sitePreparationId===hall.id||u.constructionQueue?.sites.includes(hall.id)));
});

test('interrupted idle founders resume their own uncleared hall without taking new residents',()=>{
 const {g}=realmFixture();const hall=place(g);
 const crew=residents(g,hall);
 assert.ok(crew.length>=2);
 for(const u of crew){g.interruptMission(u);u.order='hold';u.jobLock=true;u.node=null;u.constructionQueue={sites:[hall.id],paused:true};}
 g.state.autoWorkEnabled=true;
 tickCommunities(g,31);
 assert.equal(residents(g,hall).length,crew.length);
 assert.ok(crew.some(u=>u.buildOrder===hall.id||u.sitePreparationId===hall.id));
});
