import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,encodeGameForWorker,validateGameSave,validateGameSnapshotForWrite,decodeGame} from '../src/game/persistence.ts';
import {packSnapshot,unpackSnapshot,packRecords,unpackRecords,SNAPSHOT_PACKING_RULES} from '../src/game/snapshotPacking.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {prepareAutosave} from '../src/game/autosavePayload.ts';
const blank={primary:null,backup:null,protected:null};
const exact=(a,b,path='')=>{if(typeof a==='number'||typeof b==='number'){assert.ok(Object.is(a,b),`${path}: ${a} vs ${b}`);return;}if(a===null||b===null||typeof a!=='object'||typeof b!=='object'){assert.equal(a,b,path);return;}assert.deepEqual(Object.keys(a),Object.keys(b),`${path} key order`);for(const k of Object.keys(a))exact(a[k],b[k],path+'.'+k);};
let game;const world=()=>{if(!game){game=new Game();game.reset(42,18,{size:1040,layout:'pangaea'});game.enterIsland();}return game;};

test('packed autosave transport rebuilds the exact snapshot and identical stored bytes; live state and fog untouched',()=>{
 const g=world(),visionBefore=g.observedVision().slice(),treesBefore=JSON.stringify(g.state.trees);
 const plain={...encodeGame(g),savedAt:1000},raw={...encodeGameForWorker(g),savedAt:1000};
 const p=packSnapshot(raw);
 assert.ok(p.packed,'a fresh world packs');assert.ok(p.packed.lists.trees,'trees are packed');assert.ok(p.transfer.length>0);
 assert.equal(p.snapshot.state.trees,null);assert.ok(g.state.trees.length>=SNAPSHOT_PACKING_RULES.minimumRecords);
 const msg=structuredClone({snapshot:p.snapshot,packed:p.packed},{transfer:p.transfer});
 assert.equal(g.observedVision().length,visionBefore.length,'live fog never detached');assert.deepEqual(g.observedVision(),visionBefore);assert.equal(JSON.stringify(g.state.trees),treesBefore);
 const back=unpackSnapshot(msg.snapshot,msg.packed);
 exact(back,plain);
 assert.equal(serializeStoredSave(back),serializeStoredSave(plain));
 validateGameSnapshotForWrite(back);
 const r=prepareAutosave({id:1,snapshot:back,expected:blank});assert.equal(r.status,'ready');
 const loaded=decodeGame(parseStoredSave(r.serialized));assert.equal(loaded.state.trees.length,g.state.trees.length);assert.deepEqual(loaded.vision,g.observedVision());
});

test('record packing is exact for mixed shapes, key order, missing keys, undefined, -0, NaN, nullable numbers and nested values',()=>{
 const rows=[];for(let i=0;i<300;i++)rows.push({id:i,kind:'tree',x:i*.1,amount:i%3?5:0,regenT:i%5?null:2.5,planted:i%7===0});
 rows.push({kind:'forage',id:900,x:-0,amount:NaN,regenT:Infinity});
 rows.push({id:901,kind:'forage',x:1,amount:2,regenT:null,planted:undefined,wildPlant:{stage:2,seeds:[1,2]}});
 rows.push({id:902,kind:'tree',x:3,amount:-0,regenT:-0});
 const p=packRecords(rows);assert.ok(p);
 const back=unpackRecords(structuredClone(p));
 assert.equal(back.length,rows.length);for(let i=0;i<rows.length;i++)exact(back[i],rows[i],'row'+i);
 assert.ok('planted'in back[301]&&back[301].planted===undefined,'present-but-undefined key kept');assert.ok(!('wildPlant'in back[0]),'absent key stays absent');
});

test('small, non-plain or unpackable lists travel unchanged; old messages without a pack pass through; a bad pack throws',()=>{
 const tiny={state:{trees:[{id:1}],seed:1},vision:[0,1]};const p=packSnapshot(tiny);assert.equal(p.packed,undefined);assert.equal(p.snapshot,tiny);assert.equal(unpackSnapshot(tiny,undefined),tiny);
 class Node{constructor(i){this.id=i;}}assert.equal(packRecords(Array.from({length:300},(_,i)=>new Node(i))),null);
 assert.throws(()=>unpackSnapshot({state:{}},{version:2,lists:{},typed:{}}));
});

test('saves written before packing (plain encodeGame JSON) still validate and load',()=>{
 const g=world(),old=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(old);const loaded=decodeGame(old);assert.equal(loaded.state.seed,g.state.seed);
});
