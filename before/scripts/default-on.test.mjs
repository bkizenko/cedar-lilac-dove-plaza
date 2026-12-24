import test from 'node:test';import assert from 'node:assert/strict';
import {DEFAULT_START_OPTIONS,defaultStartOptions,sanitizeStartOptions,newWorldArgs,coreStartOptions,loadStartOptions,saveStartOptions,START_OPTIONS_KEY,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)};};
test('default New game carries the full flag set through newWorldArgs',()=>{
 assert.equal(DEFAULT_START_OPTIONS.fullHearthwild,true);
 const r=newWorldArgs(defaultStartOptions('new')).request;
 for(const [k,v] of Object.entries(FULL_HEARTHWILD_FLAGS))assert.equal(r[k],v,k);
 assert.equal(r.shipsVersion,1);assert.equal(r.ladderFVersion,1);
});
test('classic flags only via the test lab; visible New game and tutorial are always full',()=>{
 const r=newWorldArgs({...defaultStartOptions('new'),fullHearthwild:false}).request;
 assert.deepEqual(r,{preset:'island',size:1040,difficulty:'normal',skin:{mode:'preset',skinId:'civ:skoldar'},flowFieldVersion:1,tideVersion:2});
 const large=newWorldArgs({...defaultStartOptions('new'),preset:'random',size:1560,fullHearthwild:false}).request;
 assert.deepEqual(large,{preset:'random',size:1560,difficulty:'normal',skin:{mode:'preset',skinId:'civ:skoldar'},flowFieldVersion:1,tideVersion:2});
 assert.equal(newWorldArgs(defaultStartOptions('tutorial')).request.fireVersion,1);
 const stale={...DEFAULT_START_OPTIONS,fullHearthwild:false,sharedRoutes:false,seaTides:false,wildCraft:false};
 assert.equal(newWorldArgs(coreStartOptions(stale,false)).request.ladderFVersion,1,'stale unticked record cannot force classic outside the lab');
 assert.equal(coreStartOptions(stale,true).fullHearthwild,false);
 assert.equal(newWorldArgs(coreStartOptions(stale,false)).request.tideVersion,2);assert.equal(coreStartOptions(stale,false).wildCraft,true);
});
test('sanitize round-trips and an old stored default (no key) becomes on; explicit off is kept',()=>{
 const st=mem();saveStartOptions(DEFAULT_START_OPTIONS,st);assert.deepEqual(loadStartOptions(st),DEFAULT_START_OPTIONS);
 const {fullHearthwild,...old}=DEFAULT_START_OPTIONS;
 st.setItem(START_OPTIONS_KEY,JSON.stringify(old));assert.equal(loadStartOptions(st).fullHearthwild,true);
 saveStartOptions({...DEFAULT_START_OPTIONS,fullHearthwild:false},st);assert.equal(loadStartOptions(st).fullHearthwild,false);
 assert.equal(sanitizeStartOptions({fullHearthwild:'x'}).fullHearthwild,true);
});
