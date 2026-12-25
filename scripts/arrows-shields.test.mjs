import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginWeaponWork} from '../src/game/warfare.ts';
import {arrowsOf,QUIVER_RULES,layArrow,fillQuiver} from '../src/game/arms/quiver.ts';
import {hasShield,meetShield,takeShield} from '../src/game/arms/shields.ts';
import {armFromStock,returnArmedWeapon} from '../src/game/armingCall.ts';
import {counterMatchup} from '../src/game/combatCounters.ts';
import {gameSnapshot,validateGameSave,encodeGame,decodeGame} from '../src/game/persistence.ts';
import {reachOf} from '../src/game/armsSkill.ts';
function field(auto=false){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);const s=g.state;
 for(const k of ['units','buildings','trees','forage','stones','copper','iron','fish','wildlife'])s[k]=[];
 g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;const h=g.makeBld('townhall',38,0,0);h.build=1;h.hp=h.maxHp;s.buildings.push(h);
 for(const t of s.tribes)if(t.id)t.alive=false;Object.assign(g.tribe(0),{food:6000,wood:200,stone:60,spears:0,bows:0,blades:0,items:{}});s.autoWorkEnabled=auto;if(auto)s.fullAutonomy=true;s.raidT=1e9;s.conflict='quiet';s.weather='clear';s.weatherT=1e6;s.paused=false;g.rebuildWalk();g.vision.fill(2);while(g.isNight())s.time+=5;return g;
}
const man=(g,type,x,z,team=0)=>{const u=g.spawnUnit(type,x,z,team);if(type!=='worker')u.militia=true;delete u.maturesAt;u.ageT=1800*25;u.y=4;u.order=type==='worker'?'idle':'hold';return u;};
const run=(g,sec,each)=>{for(let i=0;i<sec*4;i++){g.state.encounter=undefined;g.vision.fill(2);g.step(.25);if(each?.())break;}assert.deepEqual(g.simulationErrors,[]);};
test('a stick and a stone make a dozen arrows, a hide and boards a shield, at an ordinary bench',()=>{
 const g=field(),t=g.tribe(0);for(let i=0;i<4;i++)man(g,'worker',30+i*2,8);const wood=t.wood,stone=t.stone;
 assert.ok(beginWeaponWork(g,'arrows'));assert.equal(t.wood,wood-1);assert.equal(t.stone,stone-1);t.items.rawHide=1;assert.ok(beginWeaponWork(g,'shield'));assert.equal(t.items.rawHide,0);assert.equal(t.wood,wood-3);validateGameSave(gameSnapshot(g));
 run(g,120,()=>t.items.arrows>=12&&t.items.hideShield>=1);assert.equal(t.items.arrows,12);assert.equal(t.items.hideShield,1);
 t.items.flint=1;const s2=t.stone;assert.ok(beginWeaponWork(g,'arrows'));assert.equal(t.stone,s2);assert.equal(t.items.flint,0);
});
test('who takes up a bow fills the quiver from the stores, who takes a spear a shield, and both come back',()=>{
 const g=field(),t=g.tribe(0),a=man(g,'worker',30,8),b=man(g,'worker',32,8);Object.assign(t,{bows:1});t.items={arrows:30,woodShield:1};
 assert.ok(armFromStock(g,a));assert.equal(a.type,'archer');assert.equal(arrowsOf(a),24);assert.equal(t.items.arrows,6);t.spears=1;assert.ok(armFromStock(g,b));assert.ok(hasShield(b));assert.equal(t.items.woodShield,0);validateGameSave(gameSnapshot(g));
 returnArmedWeapon(g,a);returnArmedWeapon(g,b);assert.equal(t.items.arrows,30);assert.equal(t.items.woodShield,1);assert.equal(b.shield,undefined);
});
test('a quiver runs dry: knife in hand with the enemy near, then the fallen arrows, then the store',()=>{
 const g=field(),t=g.tribe(0),a=man(g,'archer',60,0);g.tribe(3).hostile=true;g.tribe(3).alive=true;a.arrows=2;a.stationOnArrival=true;a.militia=false;const e=man(g,'spearman',60,14,3);e.hp=e.maxHp=1e5;e.speed=0;e.dmg=0;e.order='hold';
 run(g,8);assert.equal(arrowsOf(a),0);assert.ok(a.bowAside&&a.range<3,'knife out');assert.ok(decodeGame(encodeGame(g)));
 e.hp=0;g.state.fallenArrows=[{x:66,z:3,n:7,at:g.state.time}];run(g,14,()=>arrowsOf(a)>=7);assert.ok(arrowsOf(a)>=7&&!a.bowAside&&a.range>=20,`${a.workReason} ${arrowsOf(a)}`);
 a.arrows=1;g.state.fallenArrows=[];t.items.arrows=40;run(g,40,()=>arrowsOf(a)>=24);assert.equal(arrowsOf(a),24);assert.equal(t.items.arrows,17);
});
test('shots that go wide lie on the ground; some that hit are spoiled',()=>{
 const g=field();for(let i=0;i<200;i++)layArrow(g,(i%20)*3,20+Math.floor(i/20)*3,false);const miss=g.state.fallenArrows.reduce((n,p)=>n+p.n,0);g.state.fallenArrows=[];for(let i=0;i<200;i++)layArrow(g,(i%20)*3,20+Math.floor(i/20)*3,true);const hit=g.state.fallenArrows.reduce((n,p)=>n+p.n,0);assert.ok(miss>110&&miss<170&&hit>40&&hit<100,`${miss} ${hit}`);
});
test('a shield covers its bearer from the front, wears out, and is useless with a bow',()=>{
 const g=field(),u=man(g,'spearman',40,5),b=man(g,'archer',42,5);assert.ok(!hasShield(u));assert.ok(takeShield({woodShield:1},u));assert.ok(!takeShield({woodShield:1},b));
 let n=0;while(u.shield&&n<500){meetShield(u,false,false);n++;}assert.ok(n>60&&n<140,`${n} blows`);
 const f=o=>({role:'spear',speed:5,armoured:false,ranged:false,cohesion:0,morale:1,advancing:true,...o});assert.ok(counterMatchup(f({role:'archer',ranged:true}),f({shield:true})).multiplier<.6*counterMatchup(f({role:'archer',ranged:true}),f({})).multiplier);
});
test('a practised bowman shoots farther',()=>{const g=field(),a=man(g,'archer',40,5),b=man(g,'archer',44,5);b.combatXP=150;assert.ok(reachOf(b)>reachOf(a)*1.15);});
test('a village on its own keeps its bowmen in arrows and its spearmen in shields',()=>{
 const g=field(true),t=g.tribe(0);for(let i=0;i<14;i++)man(g,'worker',26+i%7*3,8+Math.floor(i/7)*3);const a=man(g,'archer',40,8),s=man(g,'spearman',42,8);a.arrows=0;t.age=1;
 run(g,300,()=>arrowsOf(a)>=12&&hasShield(s));assert.ok(arrowsOf(a)>=12&&hasShield(s),JSON.stringify([arrowsOf(a),s.shield,t.items.arrows,g.state.units.filter(u=>u.weaponWork).map(u=>u.weaponWork.kind)]));
});
test('in winter everybody takes a turn at the training ground, and goes back to the same work',async()=>{
 const {applyEngineCommand}=await import('../src/game/engineDispatch.ts'),{trainingReport}=await import('../src/game/arms/winterTraining.ts');
 const g=field(),s=g.state,b=g.makeBld('trainingGround',60,20,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);g.rebuildWalk();
 const people=Array.from({length:20},(_,i)=>{const u=man(g,'worker',34+i%7*3,10+Math.floor(i/7)*3);u.job=i<6?'food':'wood';return u;});
 run(g,20);assert.ok(people.every(u=>!u.drilling),'not in spring');
 for(let i=0;i<4000&&g.clockState().season!=='Winter';i++)s.time+=5;while(g.isNight())s.time+=2;run(g,20);assert.ok(people.every(u=>!u.drilling),'not unless told');
 assert.equal(applyEngineCommand(g,{kind:'winter-training',on:true}).accepted,true);let most=0;run(g,40,()=>{const n=people.filter(u=>u.drilling);most=Math.max(most,n.length);assert.ok(n.every(u=>u.drilling.job!=='food'));});
 assert.ok(most>=4&&most<=7,`${most} at once`);validateGameSave(gameSnapshot(g));run(g,130);
 const r=trainingReport(g);assert.ok(r.discipline>.02,JSON.stringify(r));const done=people.filter(u=>!u.drilling&&(u.discipline??0)>.05);assert.ok(done.length>0&&done.every(u=>u.type==='worker'&&!u.militia&&u.job==='wood'),done.map(u=>`${u.job} ${u.workReason}`).join());
});
