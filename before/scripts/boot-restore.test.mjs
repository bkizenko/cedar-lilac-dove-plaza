// BOOTRESTORE: a stored village that cannot be restored must never trap the player on the error screen, never be deleted, and never loop.
import test from 'node:test';import assert from 'node:assert/strict';
import {decideRestore,beginRestoreAttempt,clearRestoreAttempt,finishRestoredBoot,quarantineSlots,restoreKeptSlots,readKeptIndex,restoreFailedLine,MAX_RESTORE_CHARS,BOOT_MARK_KEY} from '../src/game/bootRestore.ts';
const mem=(init={})=>{const m=new Map(Object.entries(init));return{m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,v);},removeItem:k=>{m.delete(k);}};};
const base={skipRestore:false,present:true,interrupted:false,chars:1000,loadable:true,reasons:[]};
const SLOTS=[{slot:'primary',slotKey:'K'},{slot:'backup',slotKey:'K:bak'},{slot:'protected',slotKey:'K:protected'}];
test('decision: restore only when present, clean, small and loadable; every other case lands on a fresh start',()=>{
 assert.equal(decideRestore(base).action,'restore');
 assert.deepEqual(decideRestore({...base,present:false}),{action:'fresh',quarantine:false,failure:null});
 const un=decideRestore({...base,loadable:false,reasons:['primary: unknown startSiteVersion']});
 assert.equal(un.action,'fresh');assert.equal(un.quarantine,true);assert.match(un.failure,/no saved copy could be read \(primary: unknown/);
 assert.match(decideRestore({...base,interrupted:true}).failure,/did not finish/);
 assert.match(decideRestore({...base,chars:MAX_RESTORE_CHARS+1}).failure,/too large/);
 const sk=decideRestore({...base,skipRestore:true,loadable:false});assert.equal(sk.action,'fresh');assert.equal(sk.failure,null);assert.equal(sk.quarantine,true);
 assert.match(restoreFailedLine('x'),/^Restore failed: x/);
});
test('boot marker: a start that never cleared it is reported once, then a clean start is clean',()=>{
 const s=mem();
 assert.equal(beginRestoreAttempt(s,1),false);          // first start, marker set
 assert.equal(beginRestoreAttempt(s,2),true);           // previous start hung: interrupted
 clearRestoreAttempt(s);assert.equal(s.getItem(BOOT_MARK_KEY),null);
 assert.equal(beginRestoreAttempt(s,3),false);
});
test('quarantine copies, verifies, then clears; never deletes; repeats add nothing; Try again puts the newest back',()=>{
 const s=mem({K:'primary-from-newer-build','K:bak':'old backup','K:protected':'old backup'});
 const q=quarantineSlots(s,'K',SLOTS,'newer build',10);
 assert.equal(q.kept,3);assert.deepEqual(q.unsafe,[]);
 for(const k of ['K','K:bak','K:protected'])assert.equal(s.getItem(k),null);
 const idx=readKeptIndex(s,'K');assert.equal(idx.length,3);
 for(const e of idx)assert.notEqual(s.getItem(e.key),null);
 assert.equal(quarantineSlots(s,'K',SLOTS,'again',11).kept,0);assert.equal(readKeptIndex(s,'K').length,3);
 assert.equal(restoreKeptSlots(s,'K'),3);assert.equal(s.getItem('K'),'primary-from-newer-build');assert.equal(s.getItem('K:bak'),'old backup');
 assert.equal(readKeptIndex(s,'K').length,3,'kept copies stay after Try again');
 assert.equal(restoreKeptSlots(s,'K'),0,'does not overwrite occupied slots');
});
test('quarantine never clears a slot whose copy cannot be verified',()=>{
 const s=mem({K:'v'});const bad={...s,setItem:(k,v)=>{if(k.includes(':kept:'))return;s.setItem(k,v);}};
 const q=quarantineSlots(bad,'K',SLOTS,'r',1);assert.equal(q.kept,0);assert.deepEqual(q.unsafe,['primary']);assert.equal(s.getItem('K'),'v');
});

test('a completed boot clears its own marker on immediate navigation or timeout, never a newer one',()=>{
 for(const mode of ['pagehide','delay','superseded']){
   const s=mem(),page=new EventTarget();
   let timer;
   page.setTimeout=(f,ms)=>{assert.equal(ms,2000);timer=f;return 1;};
   page.clearTimeout=id=>{assert.equal(id,1);timer=null;};
   assert.equal(beginRestoreAttempt(s,100),false);
   finishRestoredBoot(s,100,page);
   assert.equal(s.getItem(BOOT_MARK_KEY),'100');
   if(mode==='superseded')beginRestoreAttempt(s,200);
   if(mode==='delay')timer();else page.dispatchEvent(new Event('pagehide'));
   assert.equal(timer,null);
   assert.equal(s.getItem(BOOT_MARK_KEY),mode==='superseded'?'200':null);
   beginRestoreAttempt(s,300);
   page.dispatchEvent(new Event('pagehide'));
   assert.equal(s.getItem(BOOT_MARK_KEY),'300');
 }
});
