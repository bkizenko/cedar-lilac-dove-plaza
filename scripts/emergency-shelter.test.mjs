import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {emergencyResponse} from '../src/game/defense.ts';
function fixture(){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[];
 g.vision.fill(2);g.state.time=200;g.state.paused=false;g.state.conflict='quiet';
 const hut=g.makeBld('hut',0,38,0);g.state.buildings.push(hut);g.rebuildWalk();
 const u=g.spawnUnit('worker',10,38,0);u.hp=u.maxHp*.2;
 const enemy=g.spawnUnit('spearman',18,38,3);enemy.order='hold';return {g,hut,u,enemy};
}
test('wounded resident physically reaches an entrance before sheltering, without healing or teleporting',()=>{
 const {g,hut,u,enemy}=fixture(),hp=u.hp;
 const start={x:u.x,z:u.z};emergencyResponse(g,u,.1);
 assert.equal(u.shelterId,undefined);assert.ok(Math.hypot(u.x-start.x,u.z-start.z)<1);
 assert.ok(g.walkable(u.tx,u.tz),'destination is a walkable entrance, not solid centre');
 for(let i=0;i<600&&!u.shelterId;i++){g.state.time+=.1;emergencyResponse(g,u,.1);}
 assert.equal(u.shelterId,hut.id);assert.equal(u.hp,hp);assert.equal(u.order,'hold');
 enemy.target=u;emergencyResponse(g,u,.1);assert.equal(enemy.target,null,'concealed occupants stop existing pursuit');
 assert.notEqual(g.acquireTarget(enemy,50),u,'normal enemy targeting excludes occupants');
 hut.hp=0;u.shelterId=undefined;emergencyResponse(g,u,.1);assert.equal(u.shelterId,undefined);assert.match(u.workReason,/escaping|blocked/);
});
test('full or unreachable shelter never hides a resident remotely',()=>{
 const {g,hut,u}=fixture();
 for(let i=0;i<5;i++){const p=g.spawnUnit('worker',0,38,0);p.shelterId=hut.id;}
 emergencyResponse(g,u,.1);assert.equal(u.shelterId,undefined);assert.match(u.workReason,/escaping|blocked/);
 g.state.units=g.state.units.filter(p=>p===u||p.team===3);g.interactionSpot=()=>null;
 emergencyResponse(g,u,.1);assert.equal(u.shelterId,undefined);assert.match(u.workReason,/escaping|blocked/);
});
test('sheltered residents rejoin normal work after the alarm expires',()=>{
 const {g,hut,u,enemy}=fixture();const entrance=g.interactionSpot(u,hut);u.x=entrance.x;u.z=entrance.z;
 emergencyResponse(g,u,.1);assert.equal(u.shelterId,hut.id);
 enemy.hp=0;g.state.time+=11;u.shelterId=undefined;
 assert.equal(emergencyResponse(g,u,.1),false);assert.equal(u.emergency,undefined);assert.equal(u.order,'idle');
});
test('real Game.step preserves occupied shelter and releases survivors when its building is destroyed',()=>{
 const {g,hut,u,enemy}=fixture();
 for(const key of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[key]=[];
 g.state.encounter=undefined;g.state.contacts=[3];g.state.weather='clear';g.state.weatherT=10000;
 g.dayPhase=()=>.5;g.visibleAt=()=>true;g.state.ended=null;g.tribe(0).food=150;
 const entrance=g.interactionSpot(u,hut);u.x=entrance.x;u.z=entrance.z;u.y=g.height(u.x,u.z);
 const hp=u.hp;
 for(let i=0;i<20;i++){
  g.step(.1);assert.equal(u.shelterId,hut.id,`frame ${i}: shelter remains occupied`);
  assert.notEqual(g.acquireTarget(enemy,50),u);assert.equal(u.hp,hp,'emergency shelter itself does not heal');
 }
 assert.deepEqual(g.simulationErrors,[]);
 // Damage the physical shelter through the normal combat path, not a shelter flag.
 g.applyCombatDamage(3,hut,hut.hp+1);assert.equal(hut.hp,0);
 g.step(.1);
 assert.equal(u.shelterId,undefined);assert.ok(g.state.units.includes(u)&&u.hp>0);
 assert.equal(g.acquireTarget(enemy,50),u,'survivor is exposed again after the shelter falls');
 assert.match(u.workReason,/escaping|blocked/);
});

test('food crisis releases safe workers behind armed defenders but protects children and responds to a breakthrough',async()=>{
 const {g,u,enemy}=fixture();
 const {callVillageDefense}=await import('../src/game/defense.ts');
 g.tribe(0).food=0;g.tribe(0).foodLots={};
 enemy.x=38;enemy.z=38;
 u.x=0;u.hp=u.maxHp*.4;u.job='food';u.order='gather';
 const fit=g.spawnUnit('worker',1,38,0);fit.job='food';fit.order='gather';
 const child=g.spawnUnit('worker',2,38,0);child.maturesAt=400;
 const guards=[36,37].map(x=>g.spawnUnit('spearman',x,38,0));
 for(const v of guards){v.order='attack';v.target=enemy;}
 const alarm=()=>callVillageDefense(g,{x:15,z:38},[enemy],false);
 alarm();
 assert.ok(!u.emergency&&!fit.emergency);
 assert.equal(child.emergency.defending,false);
 assert.equal(emergencyResponse(g,fit,.1),false);
 guards[0].hp=0;alarm();assert.equal(fit.emergency.defending,true);
 enemy.x=6;alarm();assert.equal(u.emergency.defending,false);
 u.hp=u.maxHp;emergencyResponse(g,u,.1);assert.equal(u.emergency.defending,true);assert.equal(u.order,'attack');
});

test('a manual horn still calls a distant food worker and a severe casualty still takes shelter',async()=>{
 const {g,u,enemy}=fixture();
 const {callVillageDefense}=await import('../src/game/defense.ts');
 g.tribe(0).food=0;g.tribe(0).foodLots={};enemy.x=44;
 const fit=g.spawnUnit('worker',0,38,0);fit.job='food';
 callVillageDefense(g,u,[enemy],true);
 assert.equal(fit.emergency.defending,true);assert.equal(u.emergency.defending,false);
 assert.equal(emergencyResponse(g,u,.1),true);
});

test('one raider cannot pin eighteen wounded adults at the hall while stores empty',async()=>{
 const {g,u,enemy}=fixture();
 const {tickVillageDefense}=await import('../src/game/defense.ts');
 g.state.campSites=[{team:0,x:0,z:38}];
 const hall=g.makeBld('townhall',-9,38,0);hall.build=1;hall.hp=hall.maxHp;
 g.state.buildings.push(hall);g.rebuildWalk();g.workBoard.reset();
 g.tribe(0).food=0;g.tribe(0).foodLots={};enemy.x=15;enemy.z=38;enemy.order='attack';
 const adults=Array.from({length:18},(_,i)=>g.spawnUnit('worker',6+i%3,35+i%6,0));
 const child=g.spawnUnit('worker',7,37,0);child.maturesAt=500;
 for(const v of adults)v.hp=v.maxHp*.42;
 tickVillageDefense(g);
 for(const v of [...adults,child,u])emergencyResponse(g,v,.1);
 const responders=adults.filter(v=>v.order==='attack'&&v.target===enemy);
 assert.equal(responders.length,4);
 assert.notEqual(child.order,'attack');assert.notEqual(u.order,'attack');
 const second=g.spawnUnit('spearman',16,38,3);second.order='attack';
 g.state.time+=1;tickVillageDefense(g);
 for(const v of responders){emergencyResponse(g,v,.1);assert.notEqual(v.order,'attack');}
 second.hp=0;enemy.hp=0;g.state.time+=12;
 for(const v of adults){assert.equal(emergencyResponse(g,v,.1),false);assert.equal(v.shelterId,undefined);}
});

test('Full Auto in a famine can meet three remaining raiders with four reachable adults each',async()=>{
 const {g,u,enemy}=fixture();
 const {tickVillageDefense}=await import('../src/game/defense.ts');
 g.state.fullAutonomy=true;g.state.campSites=[{team:0,x:0,z:38}];
 const hall=g.makeBld('townhall',-9,38,0);hall.build=1;hall.hp=hall.maxHp;
 g.state.buildings.push(hall);g.rebuildWalk();g.workBoard.reset();
 g.tribe(0).food=0;g.tribe(0).foodLots={};
 const foes=[enemy,g.spawnUnit('spearman',16,38,3),g.spawnUnit('spearman',17,39,3)];
 for(const f of foes)f.order='attack';
 const adults=Array.from({length:18},(_,i)=>g.spawnUnit('worker',6+i%3,35+i%6,0));
 const child=g.spawnUnit('worker',7,37,0);child.maturesAt=500;
 for(const v of adults)v.hp=v.maxHp*.42;
 tickVillageDefense(g);
 for(const v of [...adults,child,u])emergencyResponse(g,v,.1);
 for(const f of foes)assert.equal(adults.filter(v=>v.order==='attack'&&v.target===f).length,4);
 assert.notEqual(child.order,'attack');assert.notEqual(u.order,'attack');
});
