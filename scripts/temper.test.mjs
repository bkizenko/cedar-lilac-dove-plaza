// Peoples differ in how many they keep at arms, at what odds they march, and how much they lay by.
import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {ARMS_SHARE,armsShare,boldOdds,temperOf} from '../src/game/temper.ts';
test('food to spare feeds an army, a threat raises it, hunger sends it home, and a fierce people keeps far more than a mild one',()=>{
 const mild={bold:.1,wary:.5},fierce={bold:.9,wary:.5};assert.ok(armsShare(fierce,600,0)>armsShare(mild,600,0)*2);assert.ok(armsShare(fierce,1500,0)>armsShare(fierce,400,0)+.08);
 assert.ok(armsShare(mild,600,1)>armsShare(mild,600,0)+.05,'even the mild arm when threatened');assert.ok(armsShare({bold:.3,wary:.9},600,1)>armsShare({bold:.3,wary:.1},600,1),'the careful more');assert.ok(armsShare(fierce,100,0)<armsShare(fierce,400,0));
 assert.ok(armsShare({bold:1,wary:1},1e4,1)<=ARMS_SHARE.most);assert.ok(boldOdds(fierce)<0&&boldOdds(mild)>0);
});
test('no two worlds have the same neighbours',()=>{const all=[];for(const seed of [3,11,57,203,811]){const {g}=town(0,3);g.state.seed=seed;for(const id of [1,2]){g.state.time+=40;all.push(temperOf(g,id).bold);}}assert.ok(Math.max(...all)-Math.min(...all)>.25,all.map(n=>n.toFixed(2)).join(' '));});
