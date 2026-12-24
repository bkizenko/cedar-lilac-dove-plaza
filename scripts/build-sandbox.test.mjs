// The small ground behind /?sandbox=build: hills, a river, houses, people who build, nothing else.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {beginEraUpgrade} from '../src/game/housing.ts';import {homeStoreys} from '../src/game/homeFloors.ts';
import {buildGround,finishAll,sandboxRiver,BUILD_GROUND,GROUNDS,DEFAULT_BUILD,readSettings,settingsQuery,applyLook,describeBuild,sandboxHeight} from '../src/game/buildSandbox.ts';
import {planDrawnWall,layDrawnWall} from '../src/game/drawnWall.ts';
test('build-sandbox: it is made fast, has slopes and water, and its people build a drawn wall',{timeout:120000},()=>{
 const at=performance.now(),g=buildGround();assert.ok(performance.now()-at<20000);
 assert.equal(g.world.size,BUILD_GROUND.size);assert.ok(g.height(-62,-48)>g.height(-20,0)+8,'a hill');assert.ok(!g.walkable(sandboxRiver(0),0),'a river');assert.ok(g.walkable(-10,10));
 const plan=planDrawnWall(g,'palisade','box',{x:-34,z:-26},{x:28,z:32},1);assert.equal(plan.issue,null);const {laid}=layDrawnWall(g,plan,0);assert.ok(laid.length>20);
 for(let i=0;i<900;i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);
 assert.ok(g.state.buildings.some(b=>b.type==='palisade'&&b.build>=1),'somebody built a piece');assert.equal(g.state.units.filter(u=>u.team!==0).length,0);
 finishAll(g);assert.ok(g.state.buildings.every(b=>b.build>=1));
});
test('build-sandbox: a home asked for one more floor has it at once when everything is finished',{timeout:60000},()=>{
 const g=buildGround(),b=g.state.buildings.find(b=>b.type==='house'),was=homeStoreys(b);const r=beginEraUpgrade(g,b.id,'rebuild');assert.ok(r.accepted,r.reason);
 for(let i=0;i<100&&!b.renovation?.paid;i++){g.state.paused=false;g.step(.1);}finishAll(g);assert.equal(b.renovation,undefined);assert.ok(homeStoreys(b)>was);
 for(let i=0;i<50;i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);
});
test('build-sandbox: the page never touches a saved village',()=>{
 const e=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');assert.match(e,/allowed:\(\)=>this\.ownerReady&&!this\.sandbox/);assert.match(e,/allowed:\(\)=>!this\.disposed&&!this\.sandbox/);assert.match(e,/if\(this\.titleOpen\|\|this\.sandbox\)return;/);
});
test('build-sandbox: every ground, the settings in the address, looks changed in place, and the text to paste',{timeout:120000},()=>{
 const other={ground:'coast',age:4,people:'aureline',houses:'stone',goods:'little'};assert.deepEqual(readSettings(settingsQuery(other)),other);assert.deepEqual(readSettings('?sandbox=build&ground=moon&age=99&people=nobody'),DEFAULT_BUILD);
 for(const ground of GROUNDS){for(const [x,z] of [[0,0],[-22,6],[14,22]])assert.ok(sandboxHeight(x,z,ground)>BUILD_GROUND.water+1,ground+' is dry at the houses');}
 assert.ok(Math.abs(sandboxHeight(-30,0,'flat')-sandboxHeight(30,40,'flat'))<.01);assert.ok(sandboxHeight(0,-40,'slope')>sandboxHeight(0,40,'slope')+5);assert.ok(sandboxHeight(0,80,'coast')<BUILD_GROUND.water);
 const g=buildGround({...DEFAULT_BUILD,ground:'flat'}),n=g.state.buildings.length;applyLook(g,{...DEFAULT_BUILD,...other,ground:'flat'});assert.equal(g.state.buildings.length,n);assert.equal(g.tribe(0).age,4);assert.ok(g.state.buildings.filter(b=>b.type==='house').every(b=>b.faced));
 const h=g.state.buildings.find(b=>b.type==='house').maxHp;applyLook(g,{...DEFAULT_BUILD,ground:'flat'});assert.ok(g.state.buildings.find(b=>b.type==='house').maxHp<h);
 const text=describeBuild(g,other,'http://x/',{x:1,z:2,dist:70,yaw:0,pitch:.8});assert.match(text,/\?sandbox=build&ground=coast&age=4/);assert.match(text,/house 4: /);assert.ok(text.length<900);
 for(let i=0;i<50;i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);
});
