import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {openGame,encodeGame,validateGameSave,lastMends} from '../src/game/persistence.ts';
test('villages saved by the older version open and save again',()=>{const bad={};let n=0,mended=0;
 for(const l of readFileSync('tmp-saves.jsonl','utf8').split('\n')){if(!l)continue;const r=JSON.parse(l);if(!r.gz)continue;n++;const raw=JSON.parse(gunzipSync(Buffer.from(r.gz,'base64')).toString());
  try{validateGameSave(raw);}catch(e){bad['strict '+(e.reason??e.message)]=(bad['strict '+(e.reason??e.message)]??0)+1;}
  try{const g=openGame(raw);if(lastMends.list.length)mended++;for(let i=0;i<8;i++)g.step(.25);validateGameSave(JSON.parse(JSON.stringify(encodeGame(g))));}catch(e){bad['after '+(e.reason??e.message)]=(bad['after '+(e.reason??e.message)]??0)+1;}}
 console.log('saves',n,'mended',mended,JSON.stringify(bad));assert.deepEqual(bad,{});});
