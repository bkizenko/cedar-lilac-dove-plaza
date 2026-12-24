import test from 'node:test';import assert from 'node:assert/strict';
import {TieredSaveStorage,POINTER_PREFIX} from '../src/game/saveStore.ts';
function fakeLocal(quota=Infinity){const m=new Map();return{m,get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem(k,v){const used=[...m].reduce((a,[kk,vv])=>kk===k?a:a+vv.length,0);if(used+v.length>quota){const e=new Error('quota');e.name='QuotaExceededError';throw e;}m.set(k,v);},removeItem:k=>{m.delete(k);}};}
function fakeIdb({failPut=false,failGet=false}={}){const m=new Map();return{m,async get(k){if(failGet)throw new Error('read boom');return m.get(k);},async put(k,v){if(failPut)throw new Error('write boom');m.set(k,v);},async delete(k){m.delete(k);}};}
const big='x'.repeat(5000);
test('small values stay in localStorage byte for byte, no IndexedDB use',async()=>{const l=fakeLocal(),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1000);s.setItem('k','small');await s.flush();assert.equal(l.m.get('k'),'small');assert.equal(i.m.size,0);assert.equal(s.getItem('k'),'small');});
test('old plain saves load unchanged',()=>{const l=fakeLocal();l.m.set('dawn-of-empire-v17','{"old":1}');const s=new TieredSaveStorage(()=>l,fakeIdb(),1000);assert.equal(s.getItem('dawn-of-empire-v17'),'{"old":1}');});
test('oversized value goes to IndexedDB, pointer written after commit, reads see newest',async()=>{const l=fakeLocal(),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1000);s.setItem('k',big);assert.equal(s.getItem('k'),big);assert.equal(l.m.get('k'),undefined);await s.flush();assert.equal(l.m.get('k'),POINTER_PREFIX+5000);assert.equal(i.m.get('k'),big);assert.equal(s.getItem('k'),big);});
test('quota error on a small write overflows to IndexedDB instead of failing',async()=>{const l=fakeLocal(50),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1e9);s.setItem('k','y'.repeat(200));await s.flush();assert.equal(s.getItem('k'),'y'.repeat(200));assert.ok(l.m.get('k').startsWith(POINTER_PREFIX));});
test('reload: hydrate restores pointed-to value; before hydrate the pointer text is returned (never null)',async()=>{const l=fakeLocal(),i=fakeIdb(),a=new TieredSaveStorage(()=>l,i,1000);a.setItem('k',big);await a.flush();const b=new TieredSaveStorage(()=>l,i,1000);assert.ok(b.getItem('k').startsWith(POINTER_PREFIX));assert.equal(b.status().failures.at(-1).kind,'idb-missing-value');await b.hydrate();assert.equal(b.getItem('k'),big);});
test('idb-write-failed: value readable this session, localStorage keeps previous durable value',async()=>{const l=fakeLocal(),s=new TieredSaveStorage(()=>l,fakeIdb({failPut:true}),1000);l.m.set('k','durable');s.setItem('k',big);await s.flush();assert.equal(s.getItem('k'),big);assert.equal(l.m.get('k'),'durable');assert.equal(s.status().failures[0].kind,'idb-write-failed');});
test('idb-unavailable: quota error is rethrown, never swallowed',()=>{const l=fakeLocal(50),s=new TieredSaveStorage(()=>l,null,1e9);assert.throws(()=>s.setItem('k','y'.repeat(200)),{name:'QuotaExceededError'});assert.equal(s.status().failures[0].kind,'idb-unavailable');});
test('idb-read-failed on hydrate is named and the pointer is kept',async()=>{const l=fakeLocal(),i=fakeIdb(),a=new TieredSaveStorage(()=>l,i,1000);a.setItem('k',big);await a.flush();const b=new TieredSaveStorage(()=>l,fakeIdb({failGet:true}),1000);await b.hydrate();assert.equal(b.status().failures[0].kind,'idb-read-failed');assert.ok(b.getItem('k').startsWith(POINTER_PREFIX));});
test('shrinking back to a small value returns the key to localStorage and clears IndexedDB',async()=>{const l=fakeLocal(),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1000);s.setItem('k',big);await s.flush();s.setItem('k','tiny');await s.flush();assert.equal(l.m.get('k'),'tiny');assert.equal(i.m.has('k'),false);assert.equal(s.getItem('k'),'tiny');});
test('update confirmation reads actual durable tier rather than session mirror and rejects missing or changed bytes',async()=>{
 const l=fakeLocal(),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1000);
 s.setItem('k',big);await s.flush();assert.equal(await s.verifyDurable('k',big),true);
 i.m.set('k','z'.repeat(big.length));assert.equal(s.getItem('k'),big);assert.equal(await s.verifyDurable('k',big),false);
 i.m.delete('k');assert.equal(await s.verifyDurable('k',big),false);
 s.setItem('k','small');await s.flush();assert.equal(await s.verifyDurable('k','small'),true);assert.equal(await s.verifyDurable('k','other'),false);
});

test('boot reads the active slots and catalogue but leaves large archived campaigns on disk until chosen',async()=>{
 const l=fakeLocal(),i=fakeIdb(),key='dawn-of-empire-v17',first=key+':world:first';
 const a=new TieredSaveStorage(()=>l,i,20);
 for(let j=0;j<64;j++)a.setItem(key+':world:'+j,big);
 a.setItem(key,big);a.setItem(first,big+'a');a.setItem(key+':worlds','x'.repeat(55));
 await a.flush();
 const b=new TieredSaveStorage(()=>l,i,20);
 let reads=0;const get=i.get;i.get=k=>{reads++;return get(k);};
 await b.hydrate();assert.equal(reads,2);assert.equal(b.getItem(key),big);
 assert.equal(await b.readArchive(first),big+'a');assert.equal(reads,3);
 assert.equal(b.status().idbKeys.length,2);assert.equal(b.status().failures.length,0);
 i.m.delete(first);await assert.rejects(b.readArchive(first),/current world is safe/);
 assert.equal(b.getItem(key),big);
});

import {quarantineSlots,restoreKeptSlots} from '../src/game/bootRestore.ts';
test('failed IndexedDB recovery copy leaves the original available after restart',async()=>{
 const l=fakeLocal(),i=fakeIdb({failPut:true}),s=new TieredSaveStorage(()=>l,i,1000);
 l.m.set('K',big);
 const result=quarantineSlots(s,'K',[{slot:'primary',slotKey:'K'}],'interrupted',1);
 assert.deepEqual(result,{kept:0,unsafe:['primary']});
 await s.flush();
 const reboot=new TieredSaveStorage(()=>l,i,1000);await reboot.hydrate();
 assert.equal(reboot.getItem('K'),big);
});
test('unhydrated storage pointer cannot be copied or detached during recovery',async()=>{
 const l=fakeLocal(),i=fakeIdb(),s=new TieredSaveStorage(()=>l,i,1000);
 s.setItem('K',big);await s.flush();
 const boot=new TieredSaveStorage(()=>l,i,1000);
 const result=quarantineSlots(boot,'K',[{slot:'primary',slotKey:'K'}],'read failed',1);
 assert.deepEqual(result,{kept:0,unsafe:['primary']});
 await boot.flush();await boot.hydrate(['K']);assert.equal(boot.getItem('K'),big);
 assert.equal(restoreKeptSlots(boot,'K'),0);
});
test('a page closed between the two writes still finds the newer village',async()=>{const l=fakeLocal(),i=fakeIdb(),big='{"a":"'+'x'.repeat(50)+'"}';l.m.set('k',POINTER_PREFIX+12);i.m.set('k',big);
 const s=new TieredSaveStorage(()=>l,i,10);await s.hydrate(['k']);assert.equal(s.getItem('k'),big);});
