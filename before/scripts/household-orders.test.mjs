import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {householdOrder} from '../src/game/householdOrders.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {serveBatchOrders} from '../src/game/batchOrders.ts';
import {paidItemInputs} from '../src/game/production.ts';
import {paidInputUnits} from '../src/game/productionOwnership.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {campAnchor} from '../src/game/campAnchor.ts';

const plan={mode:'batches',amount:1,priority:1};
const send=(g,c)=>applyEngineCommand(g,c,{selectedUnitIds:[]});
function fresh(){
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();
 g.state.autoWorkEnabled=false;g.tribe(0).items={};
 for(const u of g.state.units.filter(u=>u.team===0)){u.jobLock=false;u.order='hold';}
 return g;
}
function site(g,type){
 const h=campAnchor(g,0),p=g.findOpenSpot(h.x+16,h.z,type,0);
 const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);g.rebuildWalk();return b;
}
test('a craft visit explains the first missing workplace and never changes stock or selection',()=>{
 const g=fresh(),before=JSON.stringify(g.state);
 const pottery=householdOrder(g,'pottery');
 assert.equal(pottery.missing.type,'hearth');assert.equal(pottery.survey.kind,'survey-clay');
 assert.equal(householdOrder(g,'lightClothes').missing.type,'tailor');
 assert.equal(householdOrder(g,'skinClothes').missing.type,'tailor');
 assert.equal(before,JSON.stringify(g.state));
});
test('one pottery order respects the available chain, saved amount and pre-existing intermediates',()=>{
 const g=fresh();site(g,'hearth');
 assert.equal(householdOrder(g,'pottery').missing.type,'dryrack');
 site(g,'dryrack');const v=householdOrder(g,'pottery');
 assert.deepEqual(v.steps.map(s=>s.name),['Shape','Dry','Fire']);
 assert.equal(send(g,v.command(plan)).accepted,true);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.deepEqual(householdOrder(copy,'pottery').plan,plan);
 copy.tribe(0).items={dryWare:4};
 assert.deepEqual(householdOrder(copy,'pottery').steps.map(s=>s.name),['Fire']);
 assert.equal(send(copy,householdOrder(copy,'pottery').command(null)).accepted,true);
 assert.equal(g.state.batchOrders.length,1);assert.equal(copy.state.batchOrders.length,0);
});
test('a tunic order uses only surveyed fibre and never takes a locked resident',()=>{
 const g=fresh();site(g,'tailor');
 const v=householdOrder(g,'lightClothes');
 assert.equal(send(g,v.command(plan)).accepted,true);
 serveBatchOrders(g);assert.ok(!g.state.units.some(u=>u.fibreWork));
 assert.ok(send(g,v.survey).accepted);
 for(const u of g.state.units)u.jobLock=true;
 g.state.time+=3;serveBatchOrders(g);assert.ok(!g.state.units.some(u=>u.fibreWork));
 for(const u of g.state.units)u.jobLock=false;
 g.state.time+=3;serveBatchOrders(g);
 assert.equal(g.state.units.filter(u=>u.fibreWork).length,1);
 assert.equal(g.tribe(0).items.lightClothes??0,0);
 assert.equal(g.state.batchOrders.length,1);
});

test('household tunics use proven woven cloth before loose fibre and preserve the paid recipe on reload',()=>{
 const g=fresh();site(g,'tailor');
 const t=g.tribe(0);t.items={cloth:1,plantFibre:4};
 const order=()=>householdOrder(g,'lightClothes');
 assert.equal(order().command(plan).recipe,'sewFibreClothes');
 const proof={batches:2,failedBatches:0,usefulOutputs:4,firstAt:0,lastAt:0,makers:[g.state.units.find(u=>u.team===0).id]};
 t.productionPractice={spinYarn:proof,weaveCloth:{...proof}};
 assert.equal(order().command(plan).recipe,'sewLightClothes');
 assert.deepEqual(order().materials,[{label:'Woven cloth',have:1,need:1}]);
 assert.equal(send(g,order().command({...plan,amount:2})).accepted,true);
 serveBatchOrders(g);
 const p=g.state.production.projects.find(p=>p.recipe==='sewLightClothes');
 assert.equal(p?.singleCloth,true);assert.equal(t.items.cloth,0);assert.equal(t.items.plantFibre,4);
 assert.deepEqual(order().steps.map(s=>s.name),['Spin','Weave','Sew']);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const resumed=copy.state.production.projects.find(q=>q.id===p.id);
 assert.equal(resumed.singleCloth,true);assert.equal(copy.tribe(0).items.cloth,0);
 assert.equal(paidInputUnits(resumed),1);assert.deepEqual(paidItemInputs(resumed),{cloth:1});
 // Simulate the same project in an older save, already charged two cloth and one cord.
 delete resumed.singleCloth;
 Object.assign(copy.state.production.metrics.consumed,{cloth:2,cordage:1});
 const legacy=decodeGame(JSON.parse(JSON.stringify(encodeGame(copy))));
 const older=legacy.state.production.projects.find(q=>q.id===resumed.id);
 assert.equal(paidInputUnits(older),3);assert.deepEqual(paidItemInputs(older),{cloth:2,cordage:1});
 assert.equal(legacy.tribe(0).items.cloth,0);assert.equal(legacy.tribe(0).items.cordage??0,0);
});
