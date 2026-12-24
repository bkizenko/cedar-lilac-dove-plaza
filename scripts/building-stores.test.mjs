import test from 'node:test';import assert from 'node:assert/strict';
import{nativeDairyVillage}from'./helpers/native-dairy-village.mjs';import{decodeGame,encodeGame,validateGameSave}from'../src/game/persistence.ts';
import{buildingStore,bufferOutput,noteRecipe,takeBatchInputs,availableInput,tickBuildingStores,buildingStoreReport,validBuildingStores}from'../src/game/buildingStores.ts';
import{localStoreCapacity}from'../src/game/buildingTraits.ts';import{craftSiteReport}from'../src/game/craftSiteReport.ts';
let opening;const fixture=()=>{opening??=nativeDairyVillage();const g=decodeGame(structuredClone(opening.save));const b=g.state.buildings.find(b=>b.type==='hearth'&&g.finished(b));return{g,b};};
const total=(g,k)=>(g.tribe(0).items?.[k]||0)+g.state.buildingStores?.stores.reduce((n,s)=>n+(s.inputs[k]||0)+(s.outputs[k]||0),0)||0;
test('output buffer fills to capacity, rest goes to village; drain by carrier conserves goods',()=>{const{g,b}=fixture();const cap=localStoreCapacity(b).outputs;assert.ok(cap>0);
 const kept=bufferOutput(g,b,'bone',cap+5);assert.equal(kept,cap);assert.equal(buildingStoreReport(g,b).cue,'full');
 g.tribe(0).items.bone=(g.tribe(0).items.bone||0)+5;const before=total(g,'bone');
 for(let i=0;i<20;i++){g.state.time+=2.1;tickBuildingStores(g);}
 assert.equal(buildingStore(g,b.id)?.outputs.bone||0,0);assert.equal(total(g,'bone'),before);assert.equal(buildingStoreReport(g,b).cue,'ok');});
test('perishables are never buffered',()=>{const{g,b}=fixture();assert.equal(bufferOutput(g,b,'rawMeat',3),0);assert.equal(bufferOutput(g,b,'flour',3),0);});
test('input staging takes from village store and production reads the buffer first',()=>{const{g,b}=fixture();noteRecipe(g,b,'cookMeat');const items=g.tribe(0).items;items.rawMeat=0;
 const st=buildingStore(g,b.id,true);st.inputs.bone=2;items.bone=1;
 assert.equal(availableInput(g,b,'bone'),3);assert.equal(takeBatchInputs(g,b,'bone',2),0,'fully from buffer');assert.equal(st.inputs.bone||0,0);
 st.inputs.bone=1;assert.equal(takeBatchInputs(g,b,'bone',3),2,'remainder from village');});
test('staging moves goods village -> buffer and reports starved when missing',()=>{const{g,b}=fixture();noteRecipe(g,b,'cookMeat');const items=g.tribe(0).items;items.bone=0;items.rawMeat=0;
 assert.ok(['starved','ok'].includes(buildingStoreReport(g,b).cue));items.clay=0;
 const st=buildingStore(g,b.id);const before=total(g,'bone');for(let i=0;i<5;i++){g.state.time+=2.1;tickBuildingStores(g);}assert.equal(total(g,'bone'),before);assert.ok(st);});
test('report shows stock; save round trip keeps buffers; old save loads with empty buffers',()=>{const{g,b}=fixture();bufferOutput(g,b,'bone',2);
 const r=craftSiteReport(g,b);assert.equal(r.localStore.stockedOutputs.bone,2);
 const g2=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(buildingStore(g2,b.id)?.outputs.bone,2);
 const old=structuredClone(opening.save);delete old.buildingStores;const g3=decodeGame(old);assert.equal(g3.state.buildingStores,undefined);assert.equal(buildingStoreReport(g3,b).outputsHeld,0);
 assert.equal(validBuildingStores({buildingStores:{version:1,stores:[{id:1,inputs:{bogus:1},outputs:{}}]},buildings:[]}),false);});

test('captured workshop stock stays at the site through reload until the new owner can haul it', async () => {
  const {prepareOwnedHandover} = await import('../src/game/communityHandover.ts');
  let {g, b} = fixture();
  const store = buildingStore(g, b.id, true);
  store.inputs.cordage = 3;
  assert.equal(bufferOutput(g, b, 'bone', 3), 3);
  g.tribe(0).items.bone = 7;
  g.tribe(0).items.cordage = 9;
  (g.tribe(1).items ??= {}).bone = 11;
  g.tribe(1).items.cordage = 13;
  const plan = prepareOwnedHandover(g, 0, 1, {
    siteIds: [b.id], residentIds: [], boatIds: [], occupationId: 0
  });
  assert.equal(plan.accepted, true, plan.reason);
  g.commitCommunityState(plan.state);
  const checkpoint = encodeGame(g);
  validateGameSave(checkpoint);
  g = decodeGame(checkpoint);
  assert.equal(g.state.buildings.find(site => site.id === b.id).team, 1);
  const goods = team => {
    const {bone, cordage} = g.tribe(team).items;
    return {bone, cordage};
  };
  const workers = team => g.state.units.filter(u => u.team === team && u.hp > 0 && u.type === 'worker');
  const nextReview = () => {
    g.state.time += 2.1;
    tickBuildingStores(g);
  };
  assert.ok(workers(0).some(u => u.order === 'hold' && u.carry === 0));
  assert.ok(workers(1).length > 0);
  for (const u of workers(1)) u.order = 'move';
  nextReview();
  assert.deepEqual(goods(0), {bone: 7, cordage: 9}, 'the former owner cannot haul the captured stock');
  assert.deepEqual(goods(1), {bone: 11, cordage: 13}, 'no new owner carrier is available');
  assert.equal(buildingStore(g, b.id).inputs.cordage, 3);
  assert.equal(buildingStore(g, b.id).outputs.bone, 3);

  for (const u of workers(0)) u.order = 'move';
  for (const u of workers(1)) u.order = 'hold';
  for (let i = 0; i < 4; i++) nextReview();
  assert.deepEqual(goods(0), {bone: 7, cordage: 9});
  assert.deepEqual(goods(1), {bone: 14, cordage: 16});
  const after = encodeGame(g);
  validateGameSave(after);
  g = decodeGame(after);
  nextReview();
  assert.deepEqual(goods(1), {bone: 14, cordage: 16}, 'strict reload cannot pay out the same stock again');
  assert.deepEqual(buildingStore(g, b.id)?.inputs ?? {}, {});
  assert.deepEqual(buildingStore(g, b.id)?.outputs ?? {}, {});
});

function checkpoint(g) {
  const saved = encodeGame(g);
  validateGameSave(saved);
  return decodeGame(saved);
}

function stageWorkshopStock(g, site) {
  buildingStore(g, site.id, true).inputs.cordage = 2;
  assert.equal(bufferOutput(g, site, 'bone', 2), 2);
  Object.assign(g.tribe(0).items, {bone: 7, cordage: 9});
}

function storedGoods(g) {
  const {bone, cordage} = g.tribe(0).items;
  return {bone, cordage};
}

function reviewStores(g) {
  g.state.time += 2.1;
  tickBuildingStores(g);
}

test('deliberately recycling a standing workplace returns only its stock once through reload', () => {
  let {g, b} = fixture();
  stageWorkshopStock(g, b);
  g.state.selBld = b;
  g.recycleSelected();
  assert.equal(b.hp, 0);
  assert.equal(b.dismantled, true);
  g = checkpoint(g);
  reviewStores(g);
  assert.deepEqual(storedGoods(g), {bone: 9, cordage: 11});
  assert.equal(buildingStore(g, b.id), undefined);
  reviewStores(g);
  assert.deepEqual(storedGoods(g), {bone: 9, cordage: 11});
});

test('destruction and clearance of reclaimed debris do not refund trapped workshop stock', async () => {
  const {enableRuins, RUIN_RULES, tickRuins} = await import('../src/game/ruinsWorld.ts');
  const {applyEngineCommand} = await import('../src/game/engineDispatch.ts');
  let {g, b} = fixture();
  const workshop = g.makeBld('workshop', b.x + 35, b.z, 0);
  const hall = g.makeBld('townhall', b.x - 35, b.z, 0);
  g.state.buildings.push(workshop, hall);
  stageWorkshopStock(g, workshop);
  assert.equal(bufferOutput(g, workshop, 'skinClothes', 1), 1);
  enableRuins(g);
  workshop.hp = 0;
  tickRuins(g, 21);
  const ruin = g.state.ruins.sites.find(r => r.src === workshop.id);
  assert.ok(ruin, 'actual destroyed workshop produces a linked ruin');
  g = checkpoint(g);
  reviewStores(g);
  assert.deepEqual(storedGoods(g), {bone: 7, cordage: 9});
  assert.equal(buildingStore(g, workshop.id).outputs.bone, 2);
  assert.equal(buildingStore(g, workshop.id).inputs.cordage, 2);
  const {wardrobe} = await import('../src/game/hideClothing.ts');
  assert.equal(wardrobe(g).packed, 0, 'trapped garments are unavailable');

  g.state.time = ruin.fell + ruin.years * RUIN_RULES.yearSeconds;
  const cleared = applyEngineCommand(g, {kind: 'clear-debris', buildingId: hall.id, ruinId: ruin.id}, {selectedUnitIds: []});
  assert.equal(cleared.accepted, true, cleared.reason);
  assert.equal(g.state.buildings.find(site => site.id === workshop.id).dismantled, true);
  g = checkpoint(g);
  reviewStores(g);
  assert.deepEqual(storedGoods(g), {bone: 7, cordage: 9});
  assert.equal(buildingStore(g, workshop.id).outputs.skinClothes, 1);
});

test('legacy buffered stock with a missing site stays recorded without crediting a society', () => {
  let {g, b} = fixture();
  stageWorkshopStock(g, b);
  g.state.buildings = g.state.buildings.filter(site => site.id !== b.id);
  g = checkpoint(g);
  reviewStores(g);
  g = checkpoint(g);
  assert.deepEqual(storedGoods(g), {bone: 7, cordage: 9});
  assert.deepEqual(buildingStore(g, b.id).inputs, {cordage: 2});
  assert.deepEqual(buildingStore(g, b.id).outputs, {bone: 2});
});
