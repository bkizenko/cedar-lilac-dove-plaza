import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_RESTORE_CHARS,updateRestoreIssue} from '../src/game/bootRestore.ts';
import {CIV_IDS,matId} from '../src/scene/civStyles.ts';
import {generateCivBuilding} from '../src/scene/civBuildings.ts';
test('oversize slots keep the village open at update',()=>{
 assert.equal(updateRestoreIssue(MAX_RESTORE_CHARS),'');
 assert.match(updateRestoreIssue(MAX_RESTORE_CHARS+1),/Export/);
});
test('structural bands stay earth toned across cultures',()=>{
 for(const c of CIV_IDS)for(const era of [0,2,4]){
 const s=generateCivBuilding(c,'house',{seed:103,era,wealth:.8,wear:.2,footprint:{w:10,d:9}});
 for(const k of ['trim','accent']){
 const hex=s.materials[matId(c,k)].hex;
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 assert.ok(b<=r||b<g,c+' '+k+' '+hex);
 }
 }
});
