/** Engines under the carts: fitted at the stores, faster and roomier, thirsty, the same for every people. */
import test from 'node:test';import assert from 'node:assert/strict';
import {field} from './combat-arena.mjs';
import {carryingCapacity,loadedHaulSpeed,recordHaulDelivery} from '../src/game/haulage.ts';
import {LORRIES,lorriesWanted,lorryName,motorRuns} from '../src/game/lorries.ts';
import {lorryShapes,LORRY} from '../src/scene/lorryModels.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
for(const team of [0,1])test(`people ${team}: a cart becomes a lorry at the stores, burns fuel, is pushed without it`,()=>{
 const g=field(),t=g.tribe(team);t.age=6;const u=g.spawnUnit('worker',0,0,team);delete u.maturesAt;u.haulage='cart';u.carryType='wood';u.carry=4;Object.assign(t.items??={},{engineSet:1,steel:3,motorFuel:1});
 recordHaulDelivery(g,u);assert.equal(u.motor,undefined,'not before the Electric age');const load=carryingCapacity(u,'wood'),pace=loadedHaulSpeed(u);
 t.age=7;assert.equal(lorriesWanted(g,team),1);recordHaulDelivery(g,u);assert.ok(motorRuns(u));assert.deepEqual([t.items.engineSet,t.items.steel,t.items.motorFuel],[0,0,0]);assert.equal(lorriesWanted(g,team),0);
 assert.ok(carryingCapacity(u,'wood')>load*2.2);assert.ok(loadedHaulSpeed(u)>pace*1.5);
 for(let i=0;i<LORRIES.trips;i++)recordHaulDelivery(g,u);assert.equal(motorRuns(u),false);assert.ok(loadedHaulSpeed(u)<=1);t.items.motorFuel=2;recordHaulDelivery(g,u);assert.ok(motorRuns(u));
 t.age=10;t.items.motorFuel=0;for(let i=0;i<40;i++)recordHaulDelivery(g,u);assert.ok(motorRuns(u),'current from the Solar age on');
});
test('each age has its own, built in detail; a save keeps them and drops nonsense',()=>{
 assert.equal(new Set([7,8,9,10].map(lorryName)).size,4);for(const k of Object.keys(LORRY)){const n=(lorryShapes[k]().getAttribute('position').count+lorryShapes[k+'Paint']().getAttribute('position').count)/3;assert.ok(n>900&&n<9000,`${k} ${n}`);}
 const g=field();g.tribe(0).age=8;const u=g.spawnUnit('worker',0,0,0);delete u.maturesAt;u.haulage='cart';u.motor=5;const v=g.spawnUnit('worker',3,0,0);delete v.maturesAt;v.motor=5;g.step(1/3);
 for(const t of g.state.tribes)t.age=Math.min(t.age,5);const snap=JSON.parse(JSON.stringify(gameSnapshot(g))),s=snap.state??snap;assert.equal(s.units.find(q=>q.id===u.id).motor,5);validateGameSave(snap);
});
test('two lorries on one way come to drive one behind the other, and both arrive',()=>{
 const g=field();g.tribe(0).age=8;g.state.tribes.forEach(t=>t.age=8);const two=[0,1].map(i=>{const u=g.spawnUnit('worker',-20+i*.3,0,0);delete u.maturesAt;u.haulage='cart';u.motor=9;return u;});g.moveUnits?.(two,30,0);for(const u of two)if(u.order!=='move'){u.order='move';u.tx=30;u.tz=0;}
 let near=9,seen=0;const far=[-99,-99];for(let i=0;i<30*30;i++){g.step(1/30);const [a,b]=two;two.forEach((u,j)=>{far[j]=Math.max(far[j],u.x);});if(i>45&&[a,b].every(u=>Math.hypot(u.vx,u.vz)>.4)){near=Math.min(near,Math.hypot(a.x-b.x,a.z-b.z));seen++;}}
 assert.ok(seen>30,'they drove '+seen);assert.ok(near>2.1,'nearest '+near.toFixed(2));for(const x of far)assert.ok(x>22,'arrived '+x.toFixed(1));
});
