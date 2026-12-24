// A people's given-name table must finish for any id up to the table limit (it looped forever once a people had used every spelling it can make: New game hung on 'Placing trees and animals').
import test from 'node:test';import assert from 'node:assert/strict';
import {cultureGivenName,setSocietyPhonologies} from '../src/game/cultureNaming.ts';
import {PEOPLE_PHONOLOGY} from '../src/game/peopleNaming.ts';
test('every people names 20000 ids without hanging, names stay unique until its spellings run out',()=>{
  for(const [i,id] of Object.keys(PEOPLE_PHONOLOGY).entries()){
    const seed=900+i;setSocietyPhonologies(seed,{0:id});
    const t=Date.now();const last=cultureGivenName(seed,20000,0);
    assert.ok(Date.now()-t<5000,id+' took too long');assert.ok(last.length>0);
    const first=new Set();for(let k=0;k<3000;k++)first.add(cultureGivenName(seed,k,0));
    assert.equal(first.size,3000,id+' repeated a name in its first 3000');
  }
});
