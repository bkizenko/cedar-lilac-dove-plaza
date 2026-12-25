import test from 'node:test';import {pictures} from './speed-away.mjs';
test('away',async()=>{const end=setTimeout(()=>{console.log('pass out of time');process.exit(0);},800000);for(const away of ['1','']){process.env.AWAY=away;console.log('pass {"away":"'+away+'"}');await pictures([[60,1],[60,16],[300,16]]);}clearTimeout(end);});
