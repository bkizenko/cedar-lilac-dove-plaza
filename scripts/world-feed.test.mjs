import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import {WorldFeed,WorldMirror,FEED_RULES} from '../src/game/worldFeed.ts';
import {encodeGame,openGame} from '../src/game/persistence.ts';
import {speedWorld,run} from './speed-world.mjs';
const post=x=>v8.deserialize(v8.serialize(x)),now=()=>Number(process.hrtime.bigint()/1000n)/1000;
/** Everything the original holds, by value; things of a list met inside another thing by name only. */
const read=g=>{const home=new Map();for(const [k,v] of Object.entries(g.state))if(Array.isArray(v)&&v.every(e=>e&&typeof e.id==='number'))for(const e of v)home.set(e,k+e.id);
 const go=(v,top)=>{if(typeof v==='number')return Math.fround(v);if(typeof v!=='object'||!v)return v;if(!top&&home.has(v))return '@'+home.get(v);if(Array.isArray(v))return v.map(x=>go(x));if(v instanceof Map||v instanceof Set)return [...v].map(x=>go(x));if(ArrayBuffer.isView(v))return Array.from(v);return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined&&typeof x!=='function').sort(([a],[b])=>a<b?-1:1).map(([k,x])=>[k,go(x)]));};
 return Object.fromEntries(Object.entries(g.state).filter(([,v])=>v!==undefined).map(([k,v])=>[k,Array.isArray(v)?v.map(e=>go(e,true)):go(v)]));};
test('a copy that is only told what changed holds the same world',()=>{
 const g=speedWorld(1040,24),feed=new WorldFeed(g),mirror=new WorldMirror(openGame(JSON.parse(JSON.stringify(encodeGame(g)))));mirror.apply(post(feed.changes()));mirror.place(post(feed.poses()));
 const first=mirror.game.state.units[0],size=[],ms=[];let i=0;
 const check=label=>{const a=read(g),b=read(mirror.game);for(const k of new Set([...Object.keys(a),...Object.keys(b)]))assert.deepEqual(b[k],a[k],label+': '+k);};
 check('at the start');
 for(;i<160;i++){run(g,0);g.state.speed=16;g.step(1/30);mirror.place(post(feed.poses()));if(i%5===4){const c=feed.changes(),b=v8.serialize(c),t=now();mirror.apply(v8.deserialize(b));ms.push(now()-t);size.push(b.length/1024);}
  if(i===60){const u=g.state.units.find(u=>u.team===0);u.hp=0;}
  if(i%40===39){for(let k=0;k<FEED_RULES.driftPasses;k++)mirror.apply(post(feed.changes()));mirror.place(post(feed.poses()));check('step '+i);}}
 assert.equal(mirror.game.state.units.find(u=>u.id===first.id)??first,first,'the same person is the same object');
 console.log('pass '+JSON.stringify({kb:Math.max(...size.slice(1)).toFixed(0),ms:Math.max(...ms.slice(1)).toFixed(1),whole:(v8.serialize(g.state).length/1024).toFixed(0)}));
});

test('ships and herds move with every step, not only when everything is looked at',()=>{
 const g=speedWorld(1040,24);g.state.boats=[{id:g.id(),team:0,x:1,y:2,z:3,facing:.5,hp:50}];const feed=new WorldFeed(g),mirror=new WorldMirror(openGame(JSON.parse(JSON.stringify(encodeGame(speedWorld(1040,24))))));mirror.apply(post(feed.changes()));mirror.place(post(feed.poses()));
 const b=g.state.boats[0],c=mirror.game.state.boats[0];assert.equal(c.x,1);b.x=7;b.facing=1;mirror.place(post(feed.poses()));assert.equal(c.x,7);assert.equal(c.facing,1);assert.equal(feed.changes().lists.boats,undefined,'a place is not told twice');
});
