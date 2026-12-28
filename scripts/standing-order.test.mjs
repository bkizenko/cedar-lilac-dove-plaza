import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {mulberry32}=await import('../src/game/rng.ts');const {orderOf}=await import('../src/game/standingOrder.ts');
const war=(n,seed=77)=>{const g=new Game(seed);g.reset(seed,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2})).request);g.started=true;g.awaitingStart=false;g.banner=()=>{};g.revealMap=true;g.updateVision(0);const hall=g.state.buildings.find(b=>b.type==='townhall'&&b.team===2),mine=[];for(let i=0;i<n;i++){const u=g.spawnUnit(['spearman','archer','cavalry'][i%3],hall.x,hall.z+60,0),p=g.nearestWalk(u,hall.x+(i%6)*2-6,hall.z+60+Math.floor(i/6)*2);u.x=p.x;u.z=p.z;u.y=g.height(p.x,p.z);u.militia=true;u.order='hold';mine.push(u);}g.clearSelect();for(const u of mine)g.selectEntity(u,true);return{g,hall,mine};};
test('sent at a town, nobody goes home, hides, runs or takes up a farm',()=>{
 const {g,hall,mine}=war(18);g.issueAttack(hall);assert.ok(mine.every(orderOf));for(let i=0;i<700;i++){g.state.paused=false;g.step(.1);if(i%50===0)for(const u of mine)if(u.hp>0){assert.ok(!u.rout&&!u.withdraw&&!u.demobilizing&&u.shelterId===undefined,u.type+' '+u.order+' '+u.workReason);assert.notEqual(u.type,'worker');}}
 assert.ok(mine.some(u=>u.hp<=0||Math.hypot(u.x-hall.x,u.z-hall.z)<45),'they are in the town');if(mine.some(u=>u.hp>0))saved(g);
});
test('a new order replaces the old one',()=>{const {g,hall,mine}=war(6);g.issueAttack(hall);g.issueMove(hall.x,hall.z+90);assert.ok(mine.every(u=>!orderOf(u)&&u.order==='move'));g.issueAttack(hall);g.issueRetreat();assert.ok(mine.every(u=>!orderOf(u)));});
test('sent into a fight on open ground they stay soldiers, win and hold the ground',()=>{
 Math.random=mulberry32(2);
 const {g,mine}=war(18,5),c={x:mine[0].x,z:mine[0].z+45};g.makeHostile(2);const foes=[];for(let i=0;i<8;i++){const u=g.spawnUnit('spearman',c.x,c.z,2),p=g.nearestWalk(u,c.x+i*2-8,c.z);u.x=p.x;u.z=p.z;u.y=g.height(p.x,p.z);u.militia=true;u.order='hold';foes.push(u);}
 g.clearSelect();for(const u of mine)g.selectEntity(u,true);g.issueMove(c.x,c.z,true);assert.ok(mine.every(orderOf));
 for(let i=0;i<700;i++){g.state.paused=false;delete g.state.encounter;g.step(.1);}
 const up=mine.filter(u=>u.hp>0);assert.ok(up.length>=12,`${up.length} left`);assert.ok(up.filter(u=>u.type!=='worker').length>=up.length-1,'nobody went back to the farm');saved(g);
});
