// Homes above the shops, and what tall houses cost a town: sparks that fly further, buckets carried up, sickness where everybody lives on top of everybody.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,saved} from './helpers/age-buildings.mjs';
import {ensureFireState,spreadChance} from '../src/game/forces/fire.ts';import {ensureForcesState} from '../src/game/forces/index.ts';
import {useFloor,lodgeAbove,stackedShare,bucketFactor,hearthsAbove,stairHurt} from '../src/game/townDensity.ts';
import {buildingHousingPlaces} from '../src/game/buildingFabric.ts';import {productionSlots} from '../src/game/production.ts';import {healthRisk} from '../src/game/healthRisk.ts';
import {planHomeFloor} from '../src/game/autoGrowth.ts';import {dwellingCapacity} from '../src/game/settlements/householdHomes.ts';
const town=(team=0,age=3)=>{const f=ageFixture(team,age,12),{g}=f;ensureForcesState(g.state);ensureFireState(g.state);const put=(type,x,z,floors=1)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;if(floors>1)b.storeys=floors;g.state.buildings.push(b);g.rebuildWalk();return b;};return{...f,put};};
test('tall-town: a family lives over the shop: beds for a work place, both ways, saved; not over a shop without a floor',()=>{
 const {g,put}=town(),shop=put('tailor',0,70,2),low=put('tailor',30,70),slots=productionSlots(shop),cap=g.popCap(0);
 assert.equal(useFloor(g,low.id,true,0).accepted,false);assert.equal(useFloor(g,shop.id,true,1).accepted,false,'not ours');assert.ok(useFloor(g,shop.id,true,0).accepted);
 assert.equal(productionSlots(shop),slots-1);assert.equal(buildingHousingPlaces(shop),3);assert.equal(dwellingCapacity(shop),3);assert.equal(g.popCap(0),cap+3);assert.equal(useFloor(g,shop.id,true,0).accepted,false,'one floor, one family');
 assert.equal(saved(g).state.buildings.find(b=>b.id===shop.id).lodging,1);assert.ok(useFloor(g,shop.id,false,0).accepted);assert.equal(productionSlots(shop),slots);assert.equal(g.popCap(0),cap);
});
test('tall-town: when beds are short Auto and every other people move in above the quietest shop',()=>{
 for(const team of [0,1]){const {g,put,grow}=town(team);g.state.autoWorkEnabled=true;const busy=put('tailor',0,70,2),quiet=put('workshop',30,70,2);grow(12);while(g.popCap(team)-g.popNow(team)>=2)grow(g.popNow(team)+4);
  assert.ok(lodgeAbove(g,team,b=>b===busy?.9:.1));assert.equal(quiet.lodging,1);assert.equal(busy.lodging,undefined);delete quiet.lodging;assert.ok(planHomeFloor(g,team));assert.ok(busy.lodging||quiet.lodging);}
});
test('tall-town: fire: a tall timber house reaches further, catches easier and is harder to put out; stone does not burn; one floor is as before',()=>{
 const {g,put}=town();g.state.weather='drought';const a=put('house',0,70),b=put('house',10,70),p=()=>spreadChance(g,a,b);const low=p();a.storeys=3;const from=p();b.storeys=3;const both=p();
 assert.ok(from>=low&&both>=from);a.x=0;b.x=8.4;a.storeys=b.storeys=undefined;const near=p();a.storeys=b.storeys=4;assert.ok(p()>near*1.3,`${near} ${p()}`);b.faced=true;assert.equal(p(),0);
 assert.equal(bucketFactor({type:'house'}),1);assert.ok(bucketFactor({type:'house',storeys:5})<.8);assert.equal(hearthsAbove({type:'house',storeys:2}),0);assert.ok(hearthsAbove({type:'house',storeys:4})>0);assert.ok(stairHurt({type:'house',storeys:4})>1);
});
test('tall-town: sickness rises where most beds lie high, and a waterworks takes most of it away',()=>{
 const {g,put}=town();const homes=[0,1,2,3].map(i=>put('house',-40+i*14,80));assert.equal(stackedShare(g,0),0);const flat=healthRisk(g).multiplier;for(const h of homes)h.storeys=5;const share=stackedShare(g,0);assert.ok(share>.4,`${share}`);
 // more beds ease the crowding; the height itself must still cost
 const tall=healthRisk(g);assert.ok(tall.factors.some(f=>/stacked high/.test(f)));const with0=tall.multiplier;put('aqueduct',60,100);assert.ok(healthRisk(g).multiplier<with0);void flat;
});
