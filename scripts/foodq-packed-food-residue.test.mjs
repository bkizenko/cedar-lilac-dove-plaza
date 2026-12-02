// FOODQ: consuming a journey pack to empty must never leave a negative float residue ("Simulation unit N: Invalid physical food quantity").
import test from 'node:test';import assert from 'node:assert/strict';
import {consumePackedFood,packedFoodNourishment} from '../src/game/packedFoodCustody.ts';
import {EXPEDITION_FOOD_CATALOGUE as C} from '../src/game/expeditionProvisions.ts';
import {sampleNoun} from '../src/game/cultivation.ts';
const o={team:0,anchorKind:'camp',x:0,z:0,loadedAt:0};
test('eating a mixed-lot pack down never throws or goes negative',()=>{
 for(let s=1;s<2000;s++){const r=s*7919%1000/100+.3,a=r*.37,b=r*.41,c=r*.22;
  const p={food:a+b+c,foodUsed:0,foodCustody:{version:1,legacyUnits:0,lots:[{kind:'berries',units:a,origin:o},{kind:'pulses',units:b,origin:{...o,x:1}},{kind:'tubers',units:c,origin:{...o,x:2}}]}};
  for(let i=0;i<400;i++){consumePackedFood(p,.07*r,C);assert.ok(p.food>=0);}
  assert.ok(packedFoodNourishment(p,C)>=0);
 }
});
test('sample wording is singular modifier',()=>{assert.equal(sampleNoun('tubers'),'tuber');assert.equal(sampleNoun('pulses'),'pulse');assert.equal(sampleNoun('grain'),'grain');});
