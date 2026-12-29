/** The one line that says what a people is heading for. */
import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {goalNow}=await import('../src/game/goalNow.ts');
const start=age=>{const g=new Game(77);g.reset(77,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);return g;};
test('every age has its goal in a few words, with something to do and a share done',()=>{
 for(const age of [0,1,2,3,4,5,6,7,8,9,10]){const g=start(age);g.tribe(0).age=age;const v=goalNow(g);assert.ok(v,`age ${age}`);assert.ok(v.near>=0&&v.near<=1);assert.ok(`${v.goal} ${v.how??''}`.length<95,`${v.goal} ${v.how}`);if(age<6)assert.equal(v.kind,'age');else assert.ok(['leave','rule'].includes(v.kind));console.log(age,v.goal,'|',v.how,'|',v.near.toFixed(2),v.ahead??'');}
});
test('nobody hears of a people that is ahead but not known',()=>{const g=start(1);for(const t of g.state.tribes)if(t.id===1||t.id===2)t.age=4;assert.equal(goalNow(g).ahead,undefined);});
