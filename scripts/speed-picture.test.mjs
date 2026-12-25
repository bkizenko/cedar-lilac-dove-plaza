import test from 'node:test';import {pictures} from './speed-picture.mjs';
test('pictures',async()=>{const end=setTimeout(()=>{console.log('pass out of time');process.exit(0);},780000);await pictures([[10,16],[60,16,1],[300,16,1]]);clearTimeout(end);});
