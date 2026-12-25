import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import {AwayWorld,WorldAway} from '../src/game/worldAway.ts';
import {TEMPORARY} from '../src/game/worldFeed.ts';
import {encodeGame,validateGameSave} from '../src/game/persistence.ts';
import {speedWorld} from './speed-world.mjs';
const post=x=>v8.deserialize(v8.serialize(x));
/** Page and worker in one process; messages are copied and arrive when `turn` is called. */
function pair(people=14){
 const g=speedWorld(1040,people),toWorld=[],toPage=[],jobs=[];let clock=0;const log={steps:0,changed:0,sfx:0,failed:null};
 const world=new AwayWorld({post:m=>toPage.push(post(m))},f=>jobs.push(f),()=>clock);const page=new WorldAway(g,m=>toWorld.push(post(m)),{steps:()=>log.steps++,changed:()=>log.changed++,heard:h=>log.sfx+=h.sfx.length,failed:m=>{log.failed=m;}});
 const world1=()=>{while(toWorld.length)world.receive(toWorld.shift());if(jobs.length)jobs.shift()();},page1=()=>{while(toPage.length)page.receive(toPage.shift());};
 return{g,page,world,log,toWorld,toPage,picture(n=1,late=false){for(let i=0;i<n;i++){clock+=17;if(!late)page1();page.beat(1/60);world1();}},drain(){for(let i=0;i<50&&(toWorld.length||toPage.length||jobs.length);i++){page1();world1();}},page1,world1};
}
const flat=g=>{const lists=new Map();for(const [k,v] of Object.entries(g.state))if(Array.isArray(v)&&v.every(e=>e&&typeof e.id==='number'))for(const e of v)lists.set(e,k+e.id);
 const go=(v,top)=>typeof v==='number'?Math.fround(v):typeof v!=='object'||!v?v:!top&&lists.has(v)?'@'+lists.get(v):Array.isArray(v)?v.map(x=>go(x)):v instanceof Map||v instanceof Set?[...v].map(x=>go(x)):ArrayBuffer.isView(v)?Array.from(v):Object.fromEntries(Object.entries(v).filter(([k,x])=>x!==undefined&&k!=='selected').sort(([a],[b])=>a<b?-1:1).map(([k,x])=>[k,go(x)]));
 return Object.fromEntries(Object.entries(g.state).filter(([k,v])=>v!==undefined&&!['selBld','placing','placeIssue'].includes(k)).map(([k,v])=>[k,Array.isArray(v)?v.map(e=>go(e,true)):go(v)]));};
const equal=(p,label)=>{const a=flat(p.world.game),b=flat(p.g);for(const k of new Set([...Object.keys(a),...Object.keys(b)]))assert.deepEqual(b[k],a[k],label+': '+k);};
test('the world runs elsewhere, the page follows, and what the player does happens in both',async()=>{
 const p=pair();p.picture(3);assert.equal(p.page.ready,true);assert.equal(p.log.failed,null);const t0=p.g.state.time;p.g.state.speed=4;p.page.touch();p.picture(90);
 assert.ok(p.g.state.time>t0+2,'time goes on: '+(p.g.state.time-t0));assert.ok(p.log.steps>20);assert.equal(p.world.game.state.speed,4);
 // A building in the hand becomes a building in the world, under a number the world gives it.
 const home=p.g.campOf(0),spot=p.g.findPlaceSpot('hut',home.x+14,home.z+10,0);assert.ok(spot);p.g.tribe(0).wood+=200;p.page.touch();p.picture(1);
 const wood=p.g.tribe(0).wood,b=p.g.makeBld('hut',spot.x,spot.z,0);p.g.state.buildings.push(b);p.g.tribe(0).wood-=20;p.g.state.selBld=b;const u=p.g.state.units.find(u=>u.team===0);u.selected=true;u.order='hold';assert.ok(b.id>=TEMPORARY);p.page.touch();
 p.picture(1,true);assert.ok(p.world.game.state.buildings.some(x=>x.x===b.x&&x.z===b.z),'it stands over there');p.picture(40);
 assert.ok(b.id<TEMPORARY,'it has its real number');assert.equal(p.g.state.buildings.filter(x=>x.x===b.x&&x.z===b.z).length,1);assert.equal(p.g.state.selBld,b,'and is still the one that is picked');assert.equal(u.selected,true);assert.ok(p.g.tribe(0).wood<wood+1);
 // Pause holds at once and on both sides.
 p.g.state.paused=true;p.page.touch();p.picture(3);const at=p.world.game.state.time;p.picture(20);assert.equal(p.world.game.state.time,at);
 const settled=p.page.settle();p.drain();await settled;equal(p,'settled');validateGameSave(JSON.parse(JSON.stringify(encodeGame(p.g))));
});
test('the world goes on here while it opens over there, and nothing of that is lost',async()=>{
 const p=pair();assert.equal(p.page.opening,true);const t=p.g.state.time;for(let i=0;i<40;i++)p.g.step(1/30);const home=p.g.campOf(0),spot=p.g.findPlaceSpot('hut',home.x+14,home.z+10,0),b=p.g.makeBld('hut',spot.x,spot.z,0);p.g.state.buildings.push(b);
 p.picture(3);assert.equal(p.page.ready,true);assert.equal(p.page.opening,false);assert.ok(p.world.game.state.time>=p.g.state.time-1e-3&&p.g.state.time>t+1);assert.ok(p.world.game.state.buildings.some(x=>x.id===b.id));p.picture(10);p.g.state.paused=true;p.page.touch();p.picture(3);const s=p.page.settle();p.drain();await s;equal(p,'after the hand-over');
});
test('an old message does not undo a new order, and goods that came in meanwhile are not lost',()=>{
 const p=pair();p.picture(3);p.picture(30);const w=p.world.game,u=p.g.state.units.find(u=>u.team===0);
 w.tribe(0).stone+=50;w.state.units.find(x=>x.id===u.id).workReason='somewhere else';for(let i=0;i<25&&!p.toPage.some(m=>m.t==='changes');i++)p.picture(1,true);
 u.workReason='as I said';p.g.tribe(0).stone+=7;const page=p.g.tribe(0).stone;p.page.touch();p.page1();assert.equal(u.workReason,'as I said');p.g.state.paused=true;p.page.touch();p.drain();p.picture(60);
 assert.equal(w.state.units.find(x=>x.id===u.id).workReason,'as I said');assert.ok(Math.abs(w.tribe(0).stone-(page+50))<5,`${w.tribe(0).stone} against ${page}+50`);assert.ok(Math.abs(p.g.tribe(0).stone-w.tribe(0).stone)<.01);
});
test('a world that comes home in the middle of an act names the new things itself',()=>{
 const p=pair();p.picture(3);p.picture(20);const home=p.g.campOf(0),spot=p.g.findPlaceSpot('hut',home.x+14,home.z+10,0),b=p.g.makeBld('hut',spot.x,spot.z,0);p.g.state.buildings.push(b);p.page.touch();p.page.release();assert.ok(b.id<TEMPORARY);assert.equal(new Set(p.g.state.buildings.map(x=>x.id)).size,p.g.state.buildings.length);validateGameSave(JSON.parse(JSON.stringify(encodeGame(p.g))));
});
test('the world keeps its own time through a slow picture, and stands still when the page falls silent or holds it',()=>{
 let clock=0;const out=[],jobs=[],waits=[],g=speedWorld(1040,6),world=new AwayWorld({post:m=>out.push(m)},f=>jobs.push(f),()=>clock,(f,ms)=>waits.push([clock+ms,f])),page=new WorldAway(g,m=>world.receive(post(m)));const turn=()=>{while(out.length)page.receive(post(out.shift()));};turn();turn();assert.equal(page.ready,true);g.state.speed=1;page.touch();
 const go=ms=>{for(const end=clock+ms;clock<end;){clock+=5;for(let i=waits.length-1;i>=0;i--)if(waits[i][0]<=clock)waits.splice(i,1)[0][1]();for(let k=jobs.length;k>0;k--)jobs.shift()();}};
 page.beat(1/60);const a=world.game.state.time;go(1000);const ran=world.game.state.time-a;assert.ok(ran>.85&&ran<1.1,'one picture took a second, the world a second: '+ran);
 go(3000);const quiet=world.game.state.time;go(2000);assert.equal(world.game.state.time,quiet);page.beat(1/60);go(100);assert.ok(world.game.state.time>quiet);page.beat(0);const held=world.game.state.time;go(500);assert.ok(world.game.state.time-held<.07);
});
test('when the worker fails the page has a whole world and goes on by itself',()=>{
 const p=pair();p.picture(3);p.picture(40);p.world.game.step=()=>{throw Error('broken');};p.picture(5);assert.match(p.log.failed,/broken/);const t=p.g.state.time,id=p.g.id();assert.ok(id<TEMPORARY);for(let i=0;i<20;i++)p.g.step(1/30);assert.ok(p.g.state.time>t);assert.equal(p.g.simulationErrors.length,0);validateGameSave(JSON.parse(JSON.stringify(encodeGame(p.g))));
});
