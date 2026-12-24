// Owner, 2026-12-24 11:37: "I can't start a new world". A new game must never be refused without the reason and a way on.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const {Engine}=await import('../src/game/engine.ts');
const keep=(over={})=>{const e=Object.create(Engine.prototype),notes=[];for(const[k,value]of Object.entries({checkpointService:{save:async()=>({status:'superseded',reason:'A newer durable checkpoint exists'})},currentLifecycle:()=>true,presentationNotice:m=>notes.push(m)
 ,...over}))Object.defineProperty(e,k,{value,configurable:true});return{e,notes,t:{game:{testMode:false}}};};
test('a passing clash with an autosave is tried again, then the reason is told',async()=>{
 let n=0;const {e,t}=keep({checkpointService:{save:async()=>{n++;return{status:'superseded',reason:'A newer durable checkpoint exists'};}}});
 const why=await e.keepOutgoing(t);assert.equal(n,3);assert.match(why,/could not be stored first: A newer durable checkpoint exists/);
});
test('the start screen shows that reason and offers the file and a start',()=>{
 const app=readFileSync(new URL('../src/ui/GameApp.tsx',import.meta.url),'utf8'),start=readFileSync(new URL('../src/ui/StartScreen.tsx',import.meta.url),'utf8');
 assert.match(app,/newWorldIssue/);assert.match(app,/exportGame\(e\.game\); begin\(blocked\.mode, blocked\.opts, true\)/);assert.match(start,/data-start-anyway/);
});
