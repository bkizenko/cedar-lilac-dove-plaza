import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {productionSlots,occupiedProductionSlots,PRODUCTION_RECIPES,productionIssue,validProductionState} from '../src/game/production.ts';
import {BUILD_ORDER,BUILDINGS} from '../src/game/constants.ts';
import {recipesAt} from '../src/game/workAtBuilding.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {applyEngineReadQuery} from '../src/game/engineReadModels.ts';
import {siteChoices} from '../src/ui/hearth/settlementProductionModel.ts';
import {productionCatalogue} from '../src/game/productionCatalog.ts';
import {serveBatchOrders,validOrders} from '../src/game/batchOrders.ts';
import {isClothingShelter} from '../src/game/workplaceTypes.ts';
import {runProductionKnowledgeAction} from '../src/game/practiceKnowledge.ts';

test('one clothing blueprint, both legacy and current buildings retain every recipe in both views',()=>{
 const {g}=realmFixture();g.exploredAt=()=>true;
 assert.deepEqual(BUILD_ORDER.filter(isClothingShelter),['tailor']);
 assert.equal(BUILDINGS.tailor.name,'Clothing shelter');
 const recipes=Object.keys(PRODUCTION_RECIPES).filter(id=>isClothingShelter(PRODUCTION_RECIPES[id].workplace));
 assert.ok(['twistCordage','spinYarn','weaveCloth','weaveBasket','feltWool','sewHideClothes','sewFibreClothes'].every(r=>recipes.includes(r)));
 for(const type of ['tailor','fibreWorkshop']){
  const b=g.makeBld(type,-240,type==='tailor'?0:10,0);g.state.buildings.push(b);
  assert.equal(productionSlots(b),2);assert.equal(b.type,type);
  assert.deepEqual(recipesAt(type),recipes);
  assert.deepEqual(siteChoices(g,b).filter(x=>x.recipe).map(x=>x.recipe),recipes);
  assert.deepEqual(applyEngineReadQuery(g,{kind:'recipe-issues',workplaceId:b.id}).issues.map(r=>r.recipe),recipes);
 }
 const catalogue=productionCatalogue(g);
 assert.equal(catalogue.buildings.find(b=>b.id==='tailor').complete,2);
 assert.equal(catalogue.recipes.find(r=>r.id==='weaveCloth').sites.length,2);
 assert.equal(runProductionKnowledgeAction(g,'practice:place:fibreWorkshop').placement,'tailor');
});
test('a real cordage order and sewing share the two paid slots and survive validation',()=>{
 const {g,capPeople}=realmFixture({capResidents:6});
 const b=g.makeBld('tailor',-245,0,0);g.state.buildings.push(b);g.rebuildWalk();g.exploredAt=()=>true;
 const t=g.tribe(0);t.items={plantFibre:20,rawHide:4};for(const u of capPeople)u.order='idle';
 const send=(recipe,more={})=>applyEngineCommand(g,{kind:'begin-production',workplaceId:b.id,recipe,...more});
 const queue=send('twistCordage',{plan:{mode:'batches',amount:1,priority:1}});
 assert.ok(queue.accepted,queue.reason);assert.ok(validOrders(g.state.batchOrders));
 assert.equal(t.items.plantFibre,20);
 serveBatchOrders(g);assert.equal(occupiedProductionSlots(g,b),1,productionIssue(g,'twistCordage',b.id)??'ready');
 assert.equal(t.items.plantFibre,16);
 const sew=send('sewHideClothes');assert.ok(sew.accepted,sew.reason);assert.equal(occupiedProductionSlots(g,b),2);
 assert.equal(t.items.rawHide,2);
 assert.match(productionIssue(g,'spinYarn',b.id),/slots/);
 const stored=JSON.parse(JSON.stringify(g.state));
 assert.equal(validProductionState(stored),true);
 for(const p of stored.production.projects.filter(p=>p.phase==='collecting')){
  assert.ok(p.cacheAnchor.kind==='camp'||p.cacheAnchor.kind==='building'&&stored.buildings.some(b=>b.id===p.cacheAnchor.id));
 }
 assert.equal(validProductionState(g.state),true);
 b.type='fibreWorkshop';assert.equal(validProductionState(g.state),true);
 b.type='potter';assert.equal(validProductionState(g.state),false);
});

import {Game} from '../src/game/sim.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
test('the native save codec keeps paid fibre work in both generations of clothing shelters',()=>{
 const g=new Game();g.reset(42,18,{size:1040,layout:'pangaea'});g.enterIsland();g.vision.fill(2);
 const home=g.campOf(0),t=g.tribe(0);t.items={...t.items,plantFibre:12};
 for(const type of ['tailor','fibreWorkshop']){
  let site;
  for(let r=14;r<56&&!site;r+=5)for(let i=0;i<24&&!site;i++){
   const x=home.x+Math.cos(i*Math.PI/12)*r,z=home.z+Math.sin(i*Math.PI/12)*r;
   if(!g.placementIssue(type,x,z,0))site=g.makeBld(type,x,z,0);
  }
  assert.ok(site);g.state.buildings.push(site);g.rebuildWalk();
  const paid=applyEngineCommand(g,{kind:'begin-production',workplaceId:site.id,recipe:'twistCordage'});
  assert.ok(paid.accepted,paid.reason);assert.equal(occupiedProductionSlots(g,site),1);
 }
 assert.equal(t.items.plantFibre,4);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(copy.tribe(0).items.plantFibre,4);
 const paid=copy.state.production.projects.filter(p=>p.recipe==='twistCordage');
 assert.deepEqual(paid.map(p=>copy.state.buildings.find(b=>b.id===p.workplace).type),['tailor','fibreWorkshop']);
 assert.equal(new Set(paid.map(p=>p.actorId)).size,2);
});
