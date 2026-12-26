import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clearYaw} from '../src/game/clearView.ts';
import {Engine} from '../src/game/engine.ts';
import {every,stopEvery,restBeat,drawTogether} from '../src/game/restClock.ts';

test('the first look turns away from a tree that stands before the eye, and stays put when nothing hides the people',()=>{
 const at={x:0,z:0};assert.equal(clearYaw(at,[],0,.38,58),0);
 const yaw=clearYaw(at,[{x:0,z:14},{x:2,z:30}],0,.38,58);assert.notEqual(yaw,0);
 for(const t of [{x:0,z:14},{x:2,z:30}]){const along=t.x*Math.sin(yaw)+t.z*Math.cos(yaw),side=Math.abs(t.x*Math.cos(yaw)-t.z*Math.sin(yaw));assert.ok(along<1.5||side>5,'out of the way');}
 assert.equal(clearYaw(at,[{x:0,z:-20}],0,.38,58),0,'a tree behind the people hides nobody');
});
test('the first step really sends people: most for food, some for wood, nobody who is busy or a child',async()=>{
 const u=(id,order='hold',more={})=>({id,team:0,hp:10,type:'worker',order,...more}),units=[u(1),u(2),u(3,'idle'),u(4),u(5),u(6,'gather'),{...u(7),team:1}],e=Object.create(Engine.prototype);
 e.world={state:{units,time:1},stepOpen:false,clearSelect(){}};e.sent=[];e.dispatch=async(c,s)=>{e.sent.push([c.job,s.selectedUnitIds.length]);return{accepted:true};};e.presentationNotice=t=>{e.said=t;};e.pushHud=()=>{};
 await e.gatherFirst();assert.deepEqual(e.sent,[['wood',2],['food',3]]);assert.match(e.said,/3 gather food, 2 cut wood/);
});
test('the first screen keeps its own colours, whatever people is behind it',()=>{
 const css=readFileSync(new URL('../src/ui/startScreen.css',import.meta.url),'utf8');for(const v of ['--hw-text','--hw-gold-2','--color-parchment'])assert.match(css,new RegExp(`\\.hw-start\\{[^}]*${v}:#`));
});
test('clocks of the panels strike together between two steps, in one drawing',()=>{
 const said=[];let drawings=0;drawTogether(work=>{drawings++;work();});
 const a=every(()=>said.push('a'),100),b=every(()=>said.push('b'),100);a.at=b.at=-1;
 assert.equal(restBeat(()=>said.push('numbers')),true);assert.deepEqual(said,['numbers','a','b']);assert.equal(drawings,1);
 stopEvery(b);a.at=-1;restBeat();assert.deepEqual(said.slice(3),['a']);
 stopEvery(a);assert.equal(restBeat(),false,'nothing due, nothing drawn');drawTogether(null);
});
