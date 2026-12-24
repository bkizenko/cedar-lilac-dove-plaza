// BUG-8: the Test lab age selector must also open that age's content in a methods game.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {testSetAge} from '../src/game/testing.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {methodWorking} from '../src/game/methods/state.ts';
import {readFileSync} from 'node:fs';

function fresh(){const g=new Game();g.reset(77,21,{methodsVersion:1});g.enterIsland();g.testMode=true;return g;}
test('outside test mode nothing changes',()=>{const g=fresh();g.testMode=false;const a=g.tribe(0).age;assert.deepEqual(testSetAge(g,5),[]);assert.equal(g.tribe(0).age,a);});
test('raising the age opens that age content, crops and goods',()=>{
 const g=fresh();assert.ok(g.state.methods,'methods game');
 const before=buildingEraIssue(g,'windmill',0);assert.equal(typeof before,'string');
 const wood=g.tribe(0).wood;
 const opened=testSetAge(g,5);
 assert.ok(opened.length>0);assert.equal(g.tribe(0).age,5);assert.equal(g.state.age,5);
 assert.equal(buildingEraIssue(g,'windmill',0),null);assert.equal(buildingEraIssue(g,'watermill',0),null);
 assert.ok(opened.every(id=>methodWorking(g,0,id)));
 assert.ok(g.tribe(0).wood>=wood+500);assert.ok(g.tribe(0).cultivated.length>0);
});
test('the panel routes the select through testSetAge',()=>{
 const src=readFileSync(new URL('../src/ui/TestPanel.tsx',import.meta.url),'utf8');
 assert.match(src,/testSetAge\(g,Number\(e\.target\.value\)\)/);
});
test('BUG-2: the lab defers and throttles its heavy sections',()=>{
 const src=readFileSync(new URL('../src/ui/TestPanel.tsx',import.meta.url),'utf8');
 assert.match(src,/export const TestPanel=memo\(/);
 assert.match(src,/<Deferred><Diagnostics g=\{g\}\/><\/Deferred>/);
 assert.match(src,/setInterval\(\(\)=>setTick/);
 assert.match(src,/memo\(function LandscapeSections/);
});
test('the selector respects each world’s saved era limit',()=>{
 const g=fresh();
 for(const limit of [5,6,7]){
  if(limit===6)g.state.ladderE=1;
  if(limit===7)g.state.ladderF=1;
  testSetAge(g,99);assert.equal(g.state.age,limit);assert.equal(g.tribe(0).age,limit);
 }
 testSetAge(g,NaN);assert.equal(g.tribe(0).age,7);
});
