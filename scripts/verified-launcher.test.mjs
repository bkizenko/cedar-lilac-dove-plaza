import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifiedGameURL} from './open-local-game.mjs';
const health=release=>({service:'hearthwild-play',release});
test('launcher waits through a hot switch and opens only matching server on the integrated origin',async()=>{
 let i=0;assert.equal(await verifiedGameURL('latest',()=>health(i++?'latest':'old'),()=>{}),'http://127.0.0.1:8126/?release=latest');
 assert.equal(i,2);
});
test('refuses stale or unrelated servers',async()=>{
 for(const server of [null,{release:'new'},health('old')])await assert.rejects(verifiedGameURL('new',()=>server,()=>{}),/No (older build|other game)/);
});
