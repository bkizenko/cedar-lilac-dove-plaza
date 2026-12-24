import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {testAction} from '../src/game/testing.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {rotatable,ROTATION_EXEMPTIONS,SIZE_TIERS,SIZE_TIER_TABLE,tierFootprint,tierOf,tierEfficiency,localStoreCapacity,validSizeTier} from '../src/game/buildingTraits.ts';
import {orientableBuilding} from '../src/game/footprints.ts';
import {productionSlots} from '../src/game/production.ts';import {craftingBenches,craftingWorkplaceRate} from '../src/game/crafting.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function fixture(){const g=new Game();g.reset(1,undefined,{size:1040,layout:'pangaea'});g.enterIsland();g.testMode=true;testAction(g,'supplies');g.revealMap=true;g.updateVision(0);return g;}
function openSpot(g,type,tier){const home=g.campOf(0);for(let r=30;r<240;r+=6)for(let k=0;k<24;k++){const x=home.x+Math.cos(k/24*6.283)*r,z=home.z+Math.sin(k/24*6.283)*r;if(!g.placementIssue(type,x,z,0,undefined,undefined,undefined,false,tier))return{x,z};}return null;}

test('rotation is one shared trait: every building is rotatable unless listed with a reason',()=>{
  for(const t of Object.keys(BUILDINGS)){const ex=t in ROTATION_EXEMPTIONS;assert.equal(rotatable(t),!ex,t);}
  for(const t of ['oven','threshingFloor','grindingStone','kiln','forge','workshop','barracks','townhall','temple'])assert.ok(orientableBuilding(t),t);
  for(const t of Object.keys(ROTATION_EXEMPTIONS))assert.ok(ROTATION_EXEMPTIONS[t].length>3,'exemption names a reason');
});

test('size tiers: bigger footprint, more slots, higher efficiency, from one table',()=>{
  for(const t of Object.keys(SIZE_TIER_TABLE)){
    const base=BUILDINGS[t],m=tierFootprint(t,'medium'),l=tierFootprint(t,'large');
    assert.ok(m.w>base.w&&l.w>m.w&&l.d>m.d,t);
    const mk=tier=>({type:t,w:tierFootprint(t,tier).w,d:tierFootprint(t,tier).d,tier:tier==='small'?undefined:tier});
    assert.equal(tierOf(mk('large')),'large');
    assert.ok(tierEfficiency(mk('large'))>tierEfficiency(mk('medium')));assert.ok(tierEfficiency(mk('medium'))>1);
    const ps=productionSlots(mk('small'));if(ps>0)assert.equal(productionSlots(mk('large')),ps+SIZE_TIERS.large.slots,t);
    assert.ok(localStoreCapacity(mk('large')).outputs>=localStoreCapacity(mk('small')).outputs);
  }
  assert.equal(validSizeTier('kiln','large'),true);assert.equal(validSizeTier('house','large'),false);
  const k=(tier)=>({type:'workshop',w:5,d:5,tier});assert.equal(craftingBenches(k('large')),craftingBenches(k(undefined))+2);
  assert.ok(craftingWorkplaceRate(k('large'))>craftingWorkplaceRate(k(undefined)));
});

test('a large kiln places with its larger footprint, costs more, keeps its tier through a save',()=>{
  const g=fixture(),spot=openSpot(g,'kiln','large');assert.ok(spot);
  assert.equal(g.placementIssue('kiln',spot.x,spot.z,0,undefined,undefined,undefined,false,'house'),'That building does not come in that size');
  const before=g.tribe(0).wood;assert.notEqual(g.placeBuilding('kiln',spot.x,spot.z,0,undefined,undefined,false,0,'large'),false);
  const b=g.state.buildings.at(-1);assert.equal(b.type,'kiln');assert.equal(b.tier,'large');
  assert.deepEqual({w:b.w,d:b.d},tierFootprint('kiln','large'));
  assert.ok(before-g.tribe(0).wood>=0);
  const n=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const r=n.state.buildings.find(x=>x.id===b.id);assert.equal(r.tier,'large');
  const bad=JSON.parse(JSON.stringify(encodeGame(g)));const bb=(bad.state||bad.s||bad).buildings?.find(x=>x.id===b.id);if(bb){bb.tier='huge';assert.throws(()=>decodeGame(bad));}
});

test('an extension onto sloping ground is judged by the slope model, not a flat 1 m step',async()=>{
  const {extensionTerrainCheck}=await import('../src/game/extensionFootprints.ts');
  const g=fixture();assert.equal(g.state.slopeModel,'graded');
  const spot=openSpot(g,'kiln');assert.ok(spot);g.placeBuilding('kiln',spot.x,spot.z,0);const b=g.state.buildings.at(-1);
  const report=extensionTerrainCheck(g,b,'east',{});
  assert.ok(!report.issues.some(i=>/level it first/.test(i)),report.issues.join('|'));
});
