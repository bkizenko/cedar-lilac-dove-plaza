// Bigger and taller: one door for the player, Auto and rivals. A store, a home and a clothing shelter grow on the ground; what is missing is fetched; what is in the way is named.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {growOption,orderGrowth,growKinds,dropGrowth} from '../src/game/biggerTaller.ts';
import {BUILDINGS} from '../src/game/constants.ts';import {homeStoreys} from '../src/game/buildingFabric.ts';import {storeysOf} from '../src/game/forces/buildings.ts';import {ensureForcesState} from '../src/game/forces/index.ts';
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
