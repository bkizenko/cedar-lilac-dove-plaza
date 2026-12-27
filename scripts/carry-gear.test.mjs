import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
const {carryingCapacity}=await import('../src/game/haulage.ts');const {CARRY_GEAR,makeCarryGear,noteFootLoad,knowsBaskets,knowsFrames,hasFrame}=await import('../src/game/carryGear.ts');
for(const team of [0,1])test(`people ${team} who carry on foot learn baskets, then frames, and make their own from their wood`,()=>{
 const {g}=town(team,0),t=g.tribe(team);t.wood=200;t.items={};const u=g.state.units.find(u=>u.team===team&&u.type==='worker'&&u.maturesAt===undefined&&u.hp>0);g.interruptMission(u);u.order='hold';const c=g.campOf(team);for(const o of g.state.units)if(o.team===team&&o!==u){o.order='gather';o.x=c.x+200;}
 u.x=c.x+4;u.z=c.z+4;delete u.haulage;const bare=carryingCapacity(u,'food'),stone=carryingCapacity(u,'stone');makeCarryGear(g);assert.equal(u.basket,undefined);
 u.carry=1;u.carryType='food';for(let i=0;i<CARRY_GEAR.basketLoads;i++)noteFootLoad(g,u);assert.ok(knowsBaskets(t));u.carry=0;u.carryType=null;
 makeCarryGear(g);assert.ok(u.basket);assert.equal(t.wood,200-CARRY_GEAR.basketWood);assert.equal(carryingCapacity(u,'food'),bare*1.5);assert.equal(carryingCapacity(u,'stone'),stone);
 u.carry=1;for(let i=0;i<CARRY_GEAR.frameLoads;i++)noteFootLoad(g,u);assert.ok(!knowsFrames(t),'no frame before metal');t.age=1;u.carry=0;makeCarryGear(g);assert.ok(hasFrame(u));assert.ok(carryingCapacity(u,'stone')>stone*1.3);
 u.carry=1;for(let i=0;i<CARRY_GEAR.frameLasts;i++)noteFootLoad(g,u);assert.ok(!hasFrame(u),'worn out');
});
