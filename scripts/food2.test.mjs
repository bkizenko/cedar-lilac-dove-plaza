// FOOD2: all-societies food rule for landing parties.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world} from './civs-fixture.mjs';
import {landArrival} from '../src/game/civs/landing.ts';
import {ARRIVAL_BEHAVIOURS} from '../src/game/civs/behaviour.ts';
import {foodDemand,reserveSeconds} from '../src/game/settlement.ts';
import {secondsToSpring} from '../src/game/foodPlan.ts';

test('a party that lands in winter carries provisions to last until spring; a spring landing keeps its base stores',()=>{
 const g=seeded(21,()=>world(2)),s=g.state;
 s.time=1400; // winter of year 1 (1800 s years)
 const res=landArrival(g,{id:7,at:s.time-450,side:'e',kind:'landSeekers',lands:s.time});
 assert.ok(res,'landed');
 const t=g.tribe(res.team),base=ARRIVAL_BEHAVIOURS.landSeekers.stores.food;
 assert.ok(t.food>base,`winter provisions beyond the base ${base}: ${t.food}`);
 assert.ok(reserveSeconds(g,res.team)>=secondsToSpring(g),`lasts to spring: ${reserveSeconds(g,res.team)} vs ${secondsToSpring(g)}`);
 assert.equal(res.carried.food,t.food,'the report says what they carried');
 const g2=seeded(21,()=>world(2)),r2=landArrival(g2,{id:7,at:-450,side:'e',kind:'landSeekers',lands:0});
 assert.equal(g2.tribe(r2.team).food,base,'spring landing: base stores');
});
