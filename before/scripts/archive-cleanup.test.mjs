import test from 'node:test';
import assert from 'node:assert/strict';
import {SAVE_KEY} from '../src/game/constants.ts';
import {reviewArchives,keepThree,savedWorlds} from '../src/game/savedWorlds.ts';
function setup(){
 const values=new Map([[SAVE_KEY,'live'],[SAVE_KEY+':protected','old']]);
 const list=[2,9,3,7,3].map((n,i)=>{
  const id=String(i),units=Array.from({length:n},()=>({team:0,hp:1,type:'worker'}));
  units.push({team:1,hp:1,type:'worker'},{team:0,hp:0,type:'worker'});
  values.set(SAVE_KEY+':world:'+id,JSON.stringify({state:{units,seed:i},extra:i===0?'x'.repeat(1000):''}));
  return {id,name:'village',seed:i,time:i,savedAt:i,source:'campaign'};
 });
 values.set(SAVE_KEY+':worlds',JSON.stringify(list));
 return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),readArchive:async k=>values.get(k)??null,removeItem:k=>values.delete(k),flush:async()=>{},verifyDurable:async(k,v)=>values.get(k)===v};
}
test('Ranks by population and newest tie, removes only the other archives',async()=>{
 const s=setup(),p=await reviewArchives('people',s);
 assert.deepEqual(p.rows.slice(0,3).map(w=>w.id),['1','3','4']);
 assert.equal((await reviewArchives('bytes',s)).rows[0].id,'0');
 assert.equal(await keepThree(p,s),2);assert.deepEqual(savedWorlds(s).map(w=>w.id),['1','3','4']);
 assert.equal(s.getItem(SAVE_KEY),'live');assert.equal(s.getItem(SAVE_KEY+':protected'),'old');assert.equal(s.values.size,6);
});
test('A stale preview or an unconfirmed write cannot delete any payloads',async()=>{
 const s=setup(),p=await reviewArchives('recent',s);
 s.setItem(SAVE_KEY+':worlds',JSON.stringify(savedWorlds(s).reverse()));
 await assert.rejects(keepThree(p,s));assert.equal(s.values.size,8);
 s.verifyDurable=async()=>false;
 await assert.rejects(keepThree(await reviewArchives('recent',s),s));assert.equal(s.values.size,8);
});
