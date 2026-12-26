// The end every people works for: leave this world, or rule it. The same for all, and the game goes on after either.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,saved} from './helpers/future.mjs';
import {destinyOf,nearTo,raceNow,freeOthers,DESTINY} from '../src/game/strategy/destiny.ts';
import {chooseStar,LAST,NEARER,PLAIN_CRAFT,nearness} from '../src/game/strategy/imagine.ts';
import {futureState} from '../src/game/eras/future.ts';
import {found,COLONY} from '../src/game/eras/solar/colony.ts';
const who=(o={})=>({pop:30,food:40,land:40,room:60,wild:10,beds:40,ore:10,metal:10,wares:20,arms:.5,tools:.6,walls:.2,renown:.5,towns:2,smith:true,over:-1,alive:true,bold:.5,broken:0,far:.4,trust:[.5,.5],grudge:[0,0],pact:[false,false],met:[true,true],seat:[true,true],quiet:0,hold:.7,fallen:0,store:.6,water:.4,road:.4,cash:0,prized:.5,river:true,tin:2,tinOre:4,...o});
test('once machines make it thinkable only two roads are left, and what a ruler loves decides',()=>{
 const w={last:true,p:[{id:1,...who({reach:.4})},{id:2,...who()}]},mind={futures:200,ahead:6,blur:.2},heart=o=>({free:.8,safe:.6,people:.4,might:.4,plenty:.4,renown:.3,honour:.4,rule:.6,win:1.5,...o});
 const warrior=chooseStar(w,0,heart({might:9,people:.01,renown:.01,honour:.01,plenty:.01}),PLAIN_CRAFT,mind,7),dreamer=chooseStar(w,0,heart({might:.01,people:4,renown:4,honour:4}),PLAIN_CRAFT,mind,7);
 assert.equal(warrior.star,'dominion');assert.equal(dreamer.star,'escape');assert.ok(LAST.includes(warrior.star)&&LAST.includes(dreamer.star));
 const early=chooseStar({...w,last:undefined},0,heart({}),PLAIN_CRAFT,mind,7);assert.ok(NEARER.includes(early.star));assert.ok(nearness({p:[{id:1,...who({reach:1})},{id:2,...who()}]},0,'escape')>nearness(w,0,'escape'));
});
test('the race shows everybody we know, each on its own road, and living on other worlds brings the stars nearer',()=>{
 const f=town(1,9,30),{g}=f;const before=nearTo(g,1,'leave');for(const w of ['moon','mars']){const c=found(g,1,w,12,{...COLONY.load},4);c.loops={air:.97,water:.97,soil:.97};}assert.ok(nearTo(g,1,'leave')>before+.1);
 const l=raceNow(g,()=>true);assert.ok(l.some(r=>r.team===0)&&l.some(r=>r.team===1));assert.equal(raceNow(g,()=>false).length,1,'nobody is shown before we know them');assert.ok(l.every(r=>r.near>=0&&r.near<=1));
});
test('the first to leave is remembered, once, and the game goes on',()=>{
 const f=town(1,9,30),{g}=f;futureState(g.state).stars=[{team:1,at:g.state.time,people:24,name:'Long Dawn'}];run(g,DESTINY.look+5,()=>!!g.state.destiny?.length);assert.deepEqual(g.state.destiny.map(r=>[r.team,r.how]),[[1,'leave']]);
 assert.ok(g.state.lifeHistory.some(h=>/the first people to do it/.test(h.text)));const at=g.state.time;run(g,DESTINY.look*2+5,()=>g.state.time>at+DESTINY.look*2);assert.equal(g.state.destiny.length,1);assert.equal(g.state.ended,null);assert.equal(saved(g).state.destiny.length,1);assert.ok(raceNow(g,()=>true)[0].first);assert.equal(destinyOf(g,1),'leave');
});
test('a people that never had neighbours has not conquered anybody; one with free neighbours has not either',()=>{const f=town(0,6,20),{g}=f;assert.ok(freeOthers(g,0).length===0||nearTo(g,0,'rule')<1);const g2=town(1,6,20).g;assert.ok(nearTo(g2,1,'rule')<1);});
