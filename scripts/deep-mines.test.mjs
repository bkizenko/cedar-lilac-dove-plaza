// Worked-out pits give ore again where a people has engines; elsewhere they stay empty.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {deepen,shaftPace,DEEP_MINES} from '../src/game/deepMines.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function world(age,items){const g=new Game();g.reset(4204,3);g.enterIsland();const n=g.state.iron[0],b=g.makeBld('townhall',n.x+60,n.z,1);b.build=1;g.state.buildings.push(b);Object.assign(g.tribe(1),{age,alive:true,items});for(const t of g.state.tribes)if(t.id!==1)t.items={};n.amount=0;return{g,n};}
test('no engines, no shaft; with engines the pit fills to what it held and no further, faster in later ages, and is saved',()=>{
 for(const [age,items] of [[5,{steamEngine:2}],[6,{}]]){const {g,n}=world(age,items);deepen(g,1000);assert.equal(n.amount,0);}
 const {g,n}=world(6,{steamEngine:1});for(let i=0;i<40;i++)deepen(g,25);assert.ok(n.amount>0&&n.amount<=n.maxAmt);assert.ok(Number.isInteger(n.amount));for(let i=0;i<400;i++)deepen(g,30);assert.equal(n.amount,n.maxAmt);
 const slow=shaftPace(g,n);g.tribe(1).age=9;assert.ok(shaftPace(g,n)>slow);assert.ok(DEEP_MINES.perThousand[10]>DEEP_MINES.perThousand[7]);assert.equal(shaftPace(g,{x:n.x+900,z:n.z}),0);
 g.tribe(1).age=5;assert.ok(decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));
});
test('engines at the face: a load takes less time, more so in later ages, and only with engines',async()=>{
 const {drillPace,DRILLS}=await import('../src/game/deepMines.ts');const {g}=world(6,{steamEngine:1});assert.equal(drillPace(g,1),DRILLS[6]);g.state.time+=10;g.tribe(1).age=9;assert.equal(drillPace(g,1),DRILLS[9]);g.state.time+=10;g.tribe(1).items={};assert.equal(drillPace(g,1),1);g.state.time+=10;g.tribe(1).age=4;g.tribe(1).items={steamEngine:3};assert.equal(drillPace(g,1),1);
});
test('power saws come with small engines, from age 7',async()=>{
 const {sawPace,SAWS}=await import('../src/game/deepMines.ts');const {g}=world(8,{engineSet:1});assert.equal(sawPace(g,1),SAWS[8]);g.tribe(1).items={};assert.equal(sawPace(g,1),1);g.tribe(1).age=6;g.tribe(1).items={engineSet:2};assert.equal(sawPace(g,1),1);
});
test('a deposit two hundred and fifty metres off is out of reach for smiths and in reach for people with lorries',async()=>{
 const {reachOf}=await import('../src/game/ladder/ground.ts');assert.ok(reachOf(3)<250);assert.ok(reachOf(6)>reachOf(5));assert.ok(reachOf(7)>=300);
});
