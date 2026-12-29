// The names of children change from age to age, each people in its own way; nobody living is renamed, and no two of one people share a name.
import test from 'node:test';import assert from 'node:assert/strict';
import {nameOfAge,nameFashion} from '../src/game/naming/ageNames.ts';import {PEOPLE_PHONOLOGY,decodePhonology,phonologySpace,reservedName} from '../src/game/peopleNaming.ts';import {town} from './helpers/future.mjs';import {isRude} from '../src/game/naming/screen.ts';
const base=(p,i)=>decodePhonology(PEOPLE_PHONOLOGY[p],(i*7919+13)%phonologySpace(PEOPLE_PHONOLOGY[p]));
test('four fashions, each its own, in every people',()=>{const seen={};for(const p of Object.keys(PEOPLE_PHONOLOGY))for(const age of [0,4,7,9]){const l=[];for(let i=0;i<120;i++){if(reservedName(base(p,i))||isRude(base(p,i)))continue;const n=nameOfAge(base(p,i),p,age,5,i);assert.match(n,/^[A-Z][a-z]{2,12}$/,p+age+' '+n);assert.ok(!reservedName(n)&&!isRude(n),n);l.push(n);}if(age)console.log(p,age,l.slice(0,7).join(' '));seen[p+age]=new Set(l);assert.ok(seen[p+age].size>45,p+age+' variety '+seen[p+age].size);}
 const same=(a,b)=>[...a].filter(n=>b.has(n)).length/a.size;for(const p of Object.keys(PEOPLE_PHONOLOGY)){assert.ok(same(seen[p+4],seen[p+0])<.1);assert.ok(same(seen[p+7],seen[p+4])<.15);assert.ok(same(seen[p+9],seen[p+7])<.2);}
 const len=(p,a)=>[...seen[p+a]].reduce((n,x)=>n+x.length,0)/seen[p+a].size;for(const p of Object.keys(PEOPLE_PHONOLOGY))assert.ok(len(p,9)<len(p,7)&&len(p,7)<len(p,4),p);assert.equal(nameOfAge('Krauorn','skoldar',2,1,1),'Krauorn');assert.equal(nameFashion(10),3);
});
test('in the game: those born later are named otherwise, the living keep their names, and all differ',()=>{
 const {g}=town(0,4,10),old=g.state.units.map(u=>[u,u.name]);g.tribe(0).age=9;for(let i=0;i<40;i++)g.spawnUnit('worker',i,50,0);for(const [u,n] of old)assert.equal(u.name,n);const all=g.state.units.filter(u=>u.team===0).map(u=>u.name);assert.equal(new Set(all).size,all.length);
});
