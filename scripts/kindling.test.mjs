// A torch does not light a house at a touch: it takes time, more hands are quicker, damp is slower, and what is left alone goes out.
import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');
const {kindle,kindlingOf,kindleSeconds,KINDLING}=await import('../src/game/forces/kindling.ts');const {isBurning}=await import('../src/game/forces/fire.ts');
const world=()=>{const g=new Game(11);g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:3})).request);g.started=true;g.awaitingStart=false;g.banner=()=>{};const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');const b=g.makeBld('hut',h.x+24,h.z,1);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return{g,b};};
const takes=n=>{const {g,b}=world();let t=0;for(;t<90&&!isBurning(g,b.id);t+=.1){g.state.time+=.1;for(let i=0;i<n;i++)kindle(g,9000+i,b,.1);}return t;};
test('one torch needs a while, four are much quicker, forty are no miracle',()=>{const one=takes(1),four=takes(4),many=takes(40);console.log({one,four,many});assert.ok(one>8&&one<30);assert.ok(four<one*.45);assert.ok(many>1&&many<four);});
test('damp takes longer; what nobody tends goes out and starts again from nothing',()=>{const {g,b}=world(),dry=kindleSeconds(g,b);(g.state.forces??={}).wet=.3;assert.ok(kindleSeconds(g,b)>dry);
 g.state.forces.wet=0;for(let i=0;i<30;i++){g.state.time+=.1;kindle(g,1,b,.1);}const at=kindlingOf(g,b.id).at;assert.ok(at>.1&&at<.6);g.state.time+=KINDLING.smoulder-1;assert.equal(kindlingOf(g,b.id).at,at,'still smouldering');g.state.time+=12;assert.equal(kindlingOf(g,b.id),undefined);assert.ok(!isBurning(g,b.id));});
