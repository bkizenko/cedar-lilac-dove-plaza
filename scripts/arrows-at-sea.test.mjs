import test from 'node:test';import assert from 'node:assert/strict';
import {plainField,buildField,beginFight,rosterOf,usualEnemy} from '../src/game/battleField.ts';import {TIMES,armyOf,ageOfArmies} from '../src/game/battleTimes.ts';import {mulberry32} from '../src/game/rng.ts';
const fight=(era,seconds)=>{Math.random=mulberry32(5);const T=TIMES[era],n=Object.fromEntries(T.ships.map((k,j)=>[k,T.fleet[j]])),s=plainField();s.place='sea';s.enemy=usualEnemy('sea');s.armies=[armyOf(n,2),armyOf(n,2)];s.age=ageOfArmies(s.armies);const g=buildField(s),r=rosterOf(g);beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();
 const alive=t=>g.state.units.filter(u=>u.boat&&u.hp>0&&(u.team===0)===t).length,ships=t=>g.state.boats.filter(b=>b.hp>0&&(b.team===0)===t).length;let end=0;const from=[alive(true),alive(false)];for(let i=0;i<seconds*20&&!end;i++){g.step(1/20);if(!ships(true)||!ships(false)||!alive(true)||!alive(false))end=i/20;}return{from,to:[alive(true),alive(false)],end};};
// Arrows used to fly through whoever stood on a deck: a fight at sea in the Middle Ages never ended.
test('arrows and boarders decide a fight at sea',()=>{const r=fight(1,60);assert.ok(r.to[0]+r.to[1]<r.from[0]+r.from[1]-15,JSON.stringify(r));});
test('gun ships fight it out',()=>{const r=fight(3,260);assert.ok(r.end>20,JSON.stringify(r));});
