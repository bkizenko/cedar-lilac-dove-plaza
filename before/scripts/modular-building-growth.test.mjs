import {Game} from "../src/game/sim.ts";
import test from 'node:test';import assert from 'node:assert/strict';
import {BUILDINGS} from '../src/game/constants.ts';
import {buildingHousingPlaces,homeStoreys,fabricatedWings,fabricUpgradeLimit,maxHomeStoreys} from '../src/game/buildingFabric.ts';
import {tierSlots,tierEfficiency,localStoreCapacity} from '../src/game/buildingTraits.ts';
import {productionSlots} from '../src/game/production.ts';
import {craftingBenches} from '../src/game/crafting.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
import {specBounds} from '../src/scene/buildingParts.ts';
const receipt=(mode,targetEra=4)=>({mode,targetEra});
const b=(type,upgrades=[])=>({type,w:BUILDINGS[type].w,d:BUILDINGS[type].d,fabric:{upgrades}});
test('finished floors and wings multiply real beds, without a planned wing',()=>{
 const home=b('house',[receipt('rebuild'),receipt('rebuild'),receipt('rebuild'),receipt('extend')]),base=BUILDINGS.house.pop;
 assert.equal(homeStoreys(home),4);assert.equal(buildingHousingPlaces(home),(base+Math.floor(base/2))*4);
 home.renovation={mode:'extend'};assert.equal(buildingHousingPlaces(home),(base+Math.floor(base/2))*4);
 assert.equal(maxHomeStoreys(2),3);assert.equal(maxHomeStoreys(5),6);assert.ok(fabricUpgradeLimit('house')>=5);
});
test('paid workshop annexes grant extra slots, production buffers and efficiency',()=>{
 const shop=b('workshop',[receipt('extend'),receipt('extend'),receipt('extend')]),base=b('workshop');
 assert.equal(fabricatedWings(shop),3);assert.equal(tierSlots(shop),3);
 assert.equal(productionSlots(shop),productionSlots(base)+3);assert.equal(craftingBenches(shop),craftingBenches(base)+3);
 assert.ok(tierEfficiency(shop)>tierEfficiency(base));assert.ok(localStoreCapacity(shop).outputs>localStoreCapacity(base).outputs);
});
test('six-storey home grows upwards and keeps the same base and entrance',()=>{
 const input={type:'house',worldSeed:123,id:5,era:4,footprint:{w:7,d:7}},one=carvedBuildingSpec({...input,storeys:1}),six=carvedBuildingSpec({...input,storeys:6});
 assert.ok(one&&six);assert.deepEqual(six.footprint,one.footprint);assert.deepEqual(six.entry,one.entry);
 const a=specBounds(one),c=specBounds(six);
 assert.ok(c.maxY-a.maxY>9);assert.ok(Math.abs(c.minY-a.minY)<.01);
});
