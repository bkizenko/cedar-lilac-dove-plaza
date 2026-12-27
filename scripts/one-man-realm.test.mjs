// A realm that rests on one ruler: raided and without law or governors it breaks at his death; in quiet it only wavers.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,run,extraHall,settle} from './civs-fixture.mjs';
import {rulerGone,restsOnOne,shakenWish} from '../src/game/oneManRealm.ts';
function two(seed){const g=world(seed),s=g.state,R=rivals(g).find(id=>s.buildings.some(b=>b.team===id&&b.type==='townhall'&&b.hp>0)),cap=s.buildings.find(b=>b.team===R&&b.type==='townhall'&&b.hp>0);for(const u of s.units)if(u.team===R&&u.hp>0)u.homeHall=cap.id;settle(g,R,cap,3);const far=extraHall(g,R);settle(g,R,far,5);run(g,35);return{g,R,far};}
test('quiet borders: the towns waver but stay',()=>{seeded(41,()=>{const {g,R,far}=two(4);assert.equal(restsOnOne(g,R),1);assert.equal(rulerGone(g,R),'wavers');assert.equal(far.team,R);assert.ok(shakenWish(g,R)>0);});});
test('raided at home again and again: the far town goes its own way',()=>{seeded(41,()=>{const {g,R,far}=two(4);g.state.raidMemory={[R]:[{by:3,at:g.state.time,n:8}]};assert.equal(rulerGone(g,R),'broke');assert.notEqual(g.state.buildings.find(b=>b.id===far.id).team,R);});});
