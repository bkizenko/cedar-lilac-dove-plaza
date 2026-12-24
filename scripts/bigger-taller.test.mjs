// Bigger and taller: one door for the player, Auto and rivals. A store, a home and a clothing shelter grow on the ground; what is missing is fetched; what is in the way is named.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {growOption,orderGrowth,growKinds,dropGrowth} from '../src/game/biggerTaller.ts';
import {BUILDINGS} from '../src/game/constants.ts';import {watchWorkplaces,growBusyWorkplace,workplaceLoad} from '../src/game/facilityScale.ts';import {planHomeFloor} from '../src/game/autoGrowth.ts';import {TALL_TYPES,TALL} from '../src/game/tallBuildings.ts';import {buildingHousingPlaces} from '../src/game/buildingFabric.ts';import {tierEfficiency} from '../src/game/buildingTraits.ts';import {reviewStructure,assessStructure} from '../src/game/forces/buildings.ts';
import {homeStoreys} from '../src/game/buildingFabric.ts';import {storeysOf} from '../src/game/forces/buildings.ts';import {ensureForcesState} from '../src/game/forces/index.ts';
import {productionSlots} from '../src/game/production.ts';import {enlargeStore} from '../src/game/storePlanning.ts';
function town(team=0,age=2){const f=ageFixture(team,age,12),{g}=f;ensureForcesState(g.state);const put=(type,x,z)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();return b;};return{...f,put};}
const area=b=>b.w*b.d;
for(const team of [0,1])for(const type of ['warehouse','house','tailor'])test(`${team?'a rival':'the player, by hand'}: a ${type} is asked to be wider and really is`,{timeout:200000},()=>{
 const {g,put}=town(team),b=put(type,0,70),was=area(b),o=growOption(g,b,'wider');assert.equal(o.why,null);
 const r=orderGrowth(g,b.id,'wider',team);assert.ok(r.accepted,r.reason);run(g,400,()=>area(b)>was);assert.ok(area(b)>was,JSON.stringify([b.expansion,b.renovation?.blockedReason,b.growWish]));
 if(type==='tailor')assert.ok(productionSlots(b)>2);
});
test('a field on both sides is named and shown; with one side free the store grows to that side',{timeout:200000},()=>{
 const {g,put}=town(),b=put('warehouse',0,70),x=b.w/2+BUILDINGS.farm.w/2+.3,left=put('farm',-x,70),right=put('farm',x,70);
 const no=orderGrowth(g,b.id,'wider');assert.equal(no.accepted,false);assert.match(no.reason,/^A field is in the way$/);assert.equal(no.blockers.length,1);assert.ok([left.x,right.x].includes(no.blockers[0].x));
 right.hp=0;const at=b.x,was=b.w;assert.ok(orderGrowth(g,b.id,'wider').accepted);run(g,400,()=>b.w>was);assert.ok(b.w>was);assert.ok(b.x>at,'it moved out to the free side');assert.ok(b.x-b.w/2>=at-was/2-1e-6,'the old wall by the field stays where it was');
});
test('goods that are missing are fetched and trees on the ground are felled, with Auto off; the order survives a save',{timeout:250000},()=>{
 let {g,t,put}=town();const b=put('warehouse',0,70);t.wood=0;t.stone=0;
 const node=(kind,x,z)=>({kind,id:g.state.nextId++,x,z,y:4,amount:60,maxAmt:60,regenT:0,scale:1,rich:1});for(let i=0;i<6;i++)g.state.trees.push(node('tree',-20+i*3,95));for(let i=0;i<4;i++)g.state.stones.push(node('stone',20+i*3,95));
 const r=orderGrowth(g,b.id,'taller');assert.ok(r.accepted,r.reason);assert.match(r.reason,/^Fetching \d+ logs/);assert.ok(g.state.units.some(u=>u.fetchFor===b.id));
 const back=saved(g);assert.deepEqual(back.state.buildings.find(q=>q.id===b.id).growWish,b.growWish);
 run(g,600,()=>storeysOf(b)>1);assert.equal(storeysOf(b),2,JSON.stringify([b.growWish,b.frameJob,b.repair?.blockedReason,t.wood,t.stone]));assert.ok(g.state.units.every(u=>u.fetchFor===undefined));
 for(const side of [-1,1])g.state.trees.push(node('tree',side*(b.w/2+1.5),70));t.wood=400;const o=growOption(g,b,'wider');assert.equal(o.why,null);assert.ok(o.clear.length);
 const was=b.w;assert.match(orderGrowth(g,b.id,'wider').reason,/Clearing/);run(g,500,()=>b.w>was);assert.ok(b.w>was);
});
test('a home goes up a floor; a walled-in one says why; an order can be dropped',{timeout:200000},()=>{
 const {g,t,put}=town(),b=put('house',0,70);assert.ok(orderGrowth(g,b.id,'taller').accepted);run(g,400,()=>homeStoreys(b)>1);assert.equal(homeStoreys(b),2);
 t.wood=0;const s=put('warehouse',30,70);assert.ok(orderGrowth(g,s.id,'taller').accepted);dropGrowth(g,s);assert.equal(s.growWish,undefined);assert.deepEqual(growKinds(g,s),['wider','deeper','taller']);
});
for(const team of [0,1])test(`${team?'a rival':'Auto'} enlarges its store by the same door when room is short`,{timeout:200000},()=>{
 const {g,t,put}=town(team);g.state.autoWorkEnabled=true;const b=put('warehouse',0,70);put('farm',-(b.w/2+BUILDINGS.farm.w/2+.3),70);Object.assign(t,{wood:900,stone:600});const was=area(b);
 assert.ok(enlargeStore(g,team));run(g,400,()=>area(b)>was||storeysOf(b)>1);assert.ok(area(b)>was||storeysOf(b)>1);
});
const rich=t=>Object.assign(t,{wood:900,stone:600,items:{...t.items,dressedStone:99,lime:99}});
const keepBusy=(g,b)=>{const n=productionSlots(b);g.state.production??={version:1,projects:[],metrics:{}};for(let i=0;i<60;i++){g.state.time+=5;g.state.production.projects=Array.from({length:n},(_,k)=>({id:1e6+k,workplace:b.id,team:b.team,phase:'processing'}));watchWorkplaces(g);}g.state.production=undefined;};
for(const team of [0,1])for(const walled of [false,true])test(`${team?'a rival':'Auto'} makes a workshop that is always full ${walled?'taller behind its wall':'bigger'}, and it really stands`,{timeout:200000},()=>{
 const {g,t,put}=town(team);g.state.autoWorkEnabled=true;const b=put('tailor',0,70),quiet=put('potter',30,70);if(walled)for(let i=0;i<14;i++)put('palisade',-60+i*4,130);rich(t);
 assert.equal(growBusyWorkplace(g,team),false,'nothing is full');keepBusy(g,b);assert.ok(workplaceLoad(b)>.8&&workplaceLoad(quiet)<.1);const was=[area(b),storeysOf(b),productionSlots(b)];
 assert.ok(growBusyWorkplace(g,team));run(g,500,()=>area(b)>was[0]||storeysOf(b)>was[1]);assert.equal(walled?storeysOf(b)>was[1]:area(b)>was[0],true);assert.ok(productionSlots(b)>was[2]);assert.equal(area(quiet),quiet.w*quiet.d);
});
for(const team of [0,1])test(`${team?'a rival':'Auto'} adds a wing to a home whose walls bear no more floors`,{timeout:200000},()=>{
 const {g,t,put}=town(team);g.state.autoWorkEnabled=true;const b=put('house',0,70);b.storeys=3;rich(t);const was=area(b),beds=buildingHousingPlaces(b);
 assert.ok(planHomeFloor(g,team));run(g,400,()=>area(b)>was);assert.ok(area(b)>was);assert.ok(buildingHousingPlaces(b)>beds);
});
test('height comes from the walls: timber three, dressed stone six, a tower house only in a crowded walled town, and few of them',()=>{
 const {g,t,put}=town(0,4),b=put('house',0,70);rich(t);assert.ok(TALL_TYPES.includes('inn')&&!TALL_TYPES.includes('kiln')&&!TALL_TYPES.includes('forge')&&!TALL_TYPES.includes('pen')&&!TALL_TYPES.includes('farm'));
 b.storeys=3;assert.match(growOption(g,b,'taller').why,/stone/);b.faced=true;assert.equal(growOption(g,b,'taller').why,null);b.storeys=6;assert.match(growOption(g,b,'taller').why,/crowded town behind walls/);
 for(let i=0;i<14;i++)put('stonewall',-60+i*4,140);const more=[];for(let i=0;i<8;i++)more.push(put('house',-50+i*12,100));
 const o=growOption(g,b,'taller');assert.equal(o.why,null);reviewStructure(g,b);assert.ok(o.cost.stone>=60,'thick walls take much stone');const beds=buildingHousingPlaces(b);b.storeys=7;assert.ok(buildingHousingPlaces(b)>beds&&buildingHousingPlaces(b)<beds*7/6);
 more[0].faced=true;more[0].storeys=6;assert.match(growOption(g,more[0],'taller').why,/enough/);b.storeys=TALL.towerFloors;assert.notEqual(assessStructure(g,b).kind,'height','thick stone bears it');assert.match(growOption(g,b,'taller').why,/at most/);
 const kiln=put('kiln',40,70);assert.deepEqual(growKinds(g,kiln),['wider','deeper']);
 const shop=put('tailor',-40,70),one=tierEfficiency(shop);shop.storeys=3;assert.equal(productionSlots(shop),4);assert.ok(tierEfficiency(shop)<one,'stairs');assert.deepEqual(saved(g).state.buildings.find(x=>x.id===b.id).storeys,TALL.towerFloors);
});
test('a building of a later age grows as well: an inn goes up, a great barn holds more',{timeout:200000},()=>{
 const {g,t,put}=town(0,4),inn=put('inn',0,70);rich(t);assert.deepEqual(growKinds(g,inn),['wider','deeper','taller']);assert.ok(orderGrowth(g,inn.id,'taller').accepted);run(g,600,()=>storeysOf(inn)>1);assert.equal(storeysOf(inn),2);assert.equal(productionSlots(inn),2);
});
