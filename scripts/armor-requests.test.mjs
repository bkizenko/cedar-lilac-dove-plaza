import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {ARMOR_RULES,wornArmor} from '../src/game/armor.ts';
import {requestArmor,reviewArmorRequests,armorRequestAI} from '../src/game/armorRequests.ts';
import {beginProduction,productionAI} from '../src/game/production.ts';
import {serveBatchOrders,stockForOrder} from '../src/game/batchOrders.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {applyEngineReadQuery} from '../src/game/engineReadModels.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
function fixture(){
 const g=new Game();g.reset(42);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.state.forage=[];g.world.heights.fill(4);g.state.autoWorkEnabled=false;
 const cache=g.makeBld('warehouse',0,0,0),tailor=g.makeBld('tailor',12,0,0);for(const b of [cache,tailor]){b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 const maker=g.spawnUnit('worker',-4,0,0),soldier=g.spawnUnit('spearman',-36,0,0),other=g.spawnUnit('archer',-30,8,0);
 for(const u of [maker,soldier,other]){u.order='hold';u.jobLock=false;u.selected=false;u.y=g.travelHeight(u.x,u.z);}
 const t=g.tribe(0);t.age=g.state.age=3;t.food=1000;t.foodLots={provisions:1000};t.items={cloth:ARMOR_RULES.cloth,cordage:ARMOR_RULES.cordage};g.rebuildWalk();
 return{g,cache,tailor,maker,soldier,other,t};
}
function paid(g,maker,tailor){
 assert.ok(beginProduction(g,'sewPaddedArmor',tailor.id,maker.id),g.state.banner);
 const p=g.state.production.projects.at(-1);
 for(let i=0;i<3000&&p.phase!=='complete';i++){g.state.time+=.1;g.navBudget=40;productionAI(g,maker,.1);}
 assert.equal(p.phase,'complete',p.blockedReason);return g.state.armor.assets.at(-1);
}
function collect(g,u){for(let i=0;i<1000&&!wornArmor(g,u);i++){g.state.time+=.1;g.navBudget=40;armorRequestAI(g,u,.1);reviewArmorRequests(g);}}
test('remote armor requisition walks to the same paid asset; two residents cannot reserve one piece',()=>{
 const {g,maker,tailor,soldier,other,t}=fixture(),asset=paid(g,maker,tailor);
 assert.ok(applyEngineCommand(g,{kind:'request-armor',unitIds:[soldier.id,other.id]}).accepted);
 reviewArmorRequests(g);
 assert.equal(soldier.armorCollectId,asset.id);assert.equal(other.armorCollectId,undefined);assert.equal(wornArmor(g,soldier),undefined);
 assert.equal(t.items.cloth,0);assert.equal(t.items.cordage,0);assert.equal(g.state.armor.assets.length,1);
 const x=soldier.x;armorRequestAI(g,soldier,.1);assert.notEqual(soldier.x,x);
 const raw=encodeGame(g);validateGameSave(raw);const restored=decodeGame(raw),u=restored.state.units.find(u=>u.id===soldier.id);
 assert.equal(u.armorCollectId,asset.id);collect(restored,u);
 assert.equal(wornArmor(restored,u).id,asset.id);assert.equal(restored.state.armor.assets.length,1);assert.ok(restored.state.units.find(u=>u.id===other.id).armorRequested);validateGameSave(encodeGame(restored));
});
test('one request creates one actual unpaid order, then fully paid production supplies armor instead of granting it',()=>{
 const {g,maker,tailor,soldier,t}=fixture();
 assert.ok(applyEngineCommand(g,{kind:'request-armor',unitIds:[soldier.id]}).accepted);
 reviewArmorRequests(g);assert.equal(g.state.batchOrders.length,1);assert.equal(g.state.batchOrders[0].armorFor,soldier.id);assert.equal(t.items.cloth,ARMOR_RULES.cloth);assert.equal(g.state.armor,undefined);
 for(let i=0;i<3;i++){g.state.time+=2;reviewArmorRequests(g);}assert.equal(g.state.batchOrders.length,1);
 serveBatchOrders(g);const p=g.state.production.projects.at(-1);assert.equal(p.recipe,'sewPaddedArmor');assert.equal(t.items.cloth,0);assert.equal(t.items.cordage,0);
 const crafter=g.state.units.find(u=>u.id===p.actorId);for(let i=0;i<3000&&p.phase!=='complete';i++){g.state.time+=.1;g.navBudget=40;productionAI(g,crafter,.1);}
 assert.equal(p.phase,'complete',p.blockedReason);
 assert.equal(stockForOrder(g,'sewPaddedArmor'),1);g.state.time+=2;reviewArmorRequests(g);collect(g,soldier);
 assert.ok(wornArmor(g,soldier));assert.equal(stockForOrder(g,'sewPaddedArmor'),0);assert.equal(g.state.armor.assets.length,1);assert.equal(g.state.batchOrders.length,0);assert.equal(g.state.production.projects.filter(p=>p.recipe==='sewPaddedArmor').length,1);
});
test('a fighting soldier keeps the combat order; unpaid cancellation removes its linked order without charge',()=>{
 const {g,soldier,t}=fixture();soldier.order='attackmove';
 assert.ok(requestArmor(g,0,[soldier.id]).accepted);reviewArmorRequests(g);assert.equal(soldier.order,'attackmove');assert.equal(soldier.armorCollectId,undefined);
 assert.equal(applyEngineReadQuery(g,{kind:'armor-choice',unitId:soldier.id}).request,'Waiting until free');
 assert.ok(requestArmor(g,0,[soldier.id],true).accepted);assert.equal(g.state.batchOrders.length,0);assert.equal(t.items.cloth,ARMOR_RULES.cloth);assert.equal(soldier.order,'attackmove');
});
test('request refuses a foreign unit, and a lost cache cannot create or teleport armor',()=>{
 const {g,maker,tailor,cache,soldier}=fixture(),asset=paid(g,maker,tailor);
 const enemy=g.spawnUnit('spearman',-30,0,1);assert.equal(applyEngineCommand(g,{kind:'request-armor',unitIds:[enemy.id]}).accepted,false);
 requestArmor(g,0,[soldier.id]);reviewArmorRequests(g);assert.equal(soldier.armorCollectId,asset.id);cache.hp=0;g.state.walkDirty=true;
 armorRequestAI(g,soldier,.1);assert.equal(wornArmor(g,soldier),undefined);assert.equal(soldier.armorCollectId,undefined);assert.equal(g.state.armor.assets.length,1);
});

test('the normal Game.step path executes remote pickup without direct calls to the request executor',()=>{
 const {g,maker,tailor,soldier}=fixture(),asset=paid(g,maker,tailor);
 assert.ok(applyEngineCommand(g,{kind:'request-armor',unitIds:[soldier.id]}).accepted);
 g.state.paused=false;let walking=false;
 for(let i=0;i<500&&!wornArmor(g,soldier);i++){g.step(.1);walking||=soldier.armorCollectId===asset.id;assert.deepEqual(g.simulationErrors,[]);}
 assert.ok(walking,'observed actual collect assignment');assert.equal(wornArmor(g,soldier)?.id,asset.id);assert.equal(soldier.armorRequested,undefined);
 validateGameSave(encodeGame(g));
});
test('a request missing cordage schedules real paid cordage from the finite fibre stock',()=>{
 const {g,soldier,t}=fixture();const hearth=g.makeBld('hearth',-15,12,0);hearth.build=1;hearth.hp=hearth.maxHp;g.state.buildings.push(hearth);g.rebuildWalk();
 t.items.cordage=0;t.items.plantFibre=4;
 requestArmor(g,0,[soldier.id]);reviewArmorRequests(g);
 assert.equal(g.state.batchOrders.length,1);serveBatchOrders(g);
 const p=g.state.production?.projects.find(p=>p.recipe==='twistCordage'||p.recipe==='twistCordageHand');
 assert.ok(p,'actual precursor batch started');assert.equal(t.items.plantFibre,0);assert.equal(g.state.armor,undefined);assert.equal(g.state.batchOrders.length,1,'armor still waits for real cordage');
});

test('cancelling a linked unpaid batch from the craft panel also cancels its request',()=>{
 const {g,soldier,tailor,t}=fixture();requestArmor(g,0,[soldier.id]);reviewArmorRequests(g);assert.equal(g.state.batchOrders.length,1);
 assert.ok(applyEngineCommand(g,{kind:'begin-production',workplaceId:tailor.id,recipe:'sewPaddedArmor',cancelQueued:true}).accepted);
 assert.equal(soldier.armorRequested,undefined);g.state.time+=3;reviewArmorRequests(g);assert.equal(g.state.batchOrders.length,0);assert.equal(t.items.cloth,ARMOR_RULES.cloth);
});
