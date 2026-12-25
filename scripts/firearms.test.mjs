import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {FIREARMS,FIREARM_KINDS,gunOf,gunOfAge,takeGun} from '../src/game/arms/firearms.ts';
import {cloudsOf,gunHit,shoot,throughSmoke} from '../src/game/arms/gunfire.ts';
import {arrowsOf,fillQuiver} from '../src/game/arms/quiver.ts';
import {beginFight,bodyOf,buildField,kindName,kindsAt,plainField,rosterOf} from '../src/game/battleField.ts';
import {worthOf} from '../src/game/arms/quality.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
function field(){const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);for(const k of ['units','buildings','trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;g.state.paused=false;g.state.weather='clear';enableCombatDoctrine(g);g.rebuildWalk();return g;}
const man=(g,type,x,z,team=0,gun)=>{const u=g.spawnUnit(type,x,z,team);u.militia=true;u.maturesAt=0;u.order='hold';u.ageT=1800*25;if(gun)takeGun(u,gun,0);return u;};
const pull=(g,u,t,n)=>{let hits=0;for(let i=0;i<n;i++){g.state.time+=9;const hp=t.hp;u.arrows=24;u.cd=0;shoot(g,u,t);if(t.hp<hp)hits++;}return hits;};
test('every gun can be picked in its age, has a body to carry it, and later ones shoot better',()=>{
 for(const k of FIREARM_KINDS){const f=FIREARMS[k];assert.ok(kindsAt(f.age).includes(k)&&!kindsAt(f.age-1).includes(k));assert.equal(bodyOf(k),f.body);assert.ok(kindName(k)&&f.says);}
 assert.ok(!kindsAt(3).some(k=>FIREARMS[k]));const at=(k,d)=>gunHit(FIREARMS[k],.4,d);
 assert.ok(at('handCannon',10)<at('matchlock',10)&&at('matchlock',10)<at('rifledMusket',10)&&at('rifledMusket',30)<at('boltRifle',30));
 for(const k of FIREARM_KINDS)assert.ok(at(k,FIREARMS[k].reach)<.4,`${k}: most shots at the end of its reach miss`);
 assert.equal(gunOfAge('arquebusier',4),'handCannon');assert.equal(gunOfAge('rifleman',7,3),'boltRifle');
});
test('most shots miss, rain stops the match but not the cartridge, and shots run out',()=>{
 const g=field(),u=man(g,'arquebusier',0,0,0,'matchlock'),t=man(g,'spearman',0,15,3);t.hp=t.maxHp=1e6;const dry=pull(g,u,t,300);assert.ok(dry>20&&dry<130,`${dry} of 300`);
 g.state.weather='storm';const wet=pull(g,u,t,300);assert.ok(wet<dry*.55,`${wet} in the storm, ${dry} dry`);
 const r=man(g,'rifleman',3,0,0,'boltRifle'),was=pull(g,r,t,200);assert.ok(was>60,`${was} of 200`);
 u.arrows=1;for(let i=0;i<8;i++){g.state.time+=9;u.cd=0;if(u.range>=8)shoot(g,u,t);}assert.equal(arrowsOf(u),0);assert.ok(u.range<8,'sword in hand');
 g.tribe(0).items={gunpowder:2};fillQuiver(g,u);assert.equal(arrowsOf(u),24);assert.equal(g.tribe(0).items.gunpowder,0);validateGameSave(gameSnapshot(g));
});
test('nobody fires through a friend, powder leaves smoke that blinds, and it clears',()=>{
 const g=field(),u=man(g,'arquebusier',0,0,0,'flintlock'),t=man(g,'spearman',0,15,3),friend=man(g,'spearman',0,6);t.hp=t.maxHp=1e6;u.arrows=24;shoot(g,u,t);assert.equal(u.arrows,24,'held fire');
 friend.x=20;for(let i=0;i<8;i++){g.state.time+=.6;u.cd=0;shoot(g,u,t);}assert.ok(cloudsOf(g).length>3);g.state.time+=.5;assert.ok(throughSmoke(g,u,t)<.95);g.state.time+=40;assert.equal(throughSmoke(g,u,t),1);
});
test('old gunners get the usual gun of their age, and a side arm with the enemy upon them',()=>{
 const g=field();g.tribe(0).age=6;const u=man(g,'arquebusier',0,0);assert.equal(gunOf(g,u)?.name,FIREARMS.flintlock.name);assert.equal(u.range,FIREARMS.flintlock.reach);
});
test('a battle with guns on both sides runs to blows in every age that has them',{timeout:170000},()=>{
 for(const [age,a,b] of [[5,'matchlock','flintlock'],[7,'boltRifle','machineGun']]){const set=plainField();set.age=age;set.armies[0].groups=[{type:a,count:12},{type:'pikeman',count:8}];set.armies[1].groups=[{type:b,count:12},{type:'pikeman',count:8}];
  const g=buildField(set),r=rosterOf(g);beginFight(g,set);for(let i=0;i<350;i++){g.state.paused=false;g.step(.1);}
  assert.deepEqual(g.simulationErrors,[]);const hurt=l=>l.filter(u=>u.hp<u.maxHp).length;assert.ok(hurt(r.mine)+hurt(r.theirs)>5,`${age}: ${hurt(r.mine)} ${hurt(r.theirs)}`);}
});
test('the bang shakes horses and raw people more than seasoned foot',()=>{
 const after=(type,xp)=>{const g=field(),u=man(g,'rifleman',0,0,0,'rifledMusket'),t=man(g,type,0,18,3);g.tribe(3).hostile=true;t.hp=t.maxHp=1e6;t.combatXP=xp;for(let i=0;i<6;i++){g.state.time+=6;u.cd=0;u.arrows=24;shoot(g,u,t);}return t.nerve??1;};
 const horse=after('cavalry',0),raw=after('spearman',0),old=after('spearman',150);assert.ok(horse<raw&&raw<old&&old>.9,`${horse} ${raw} ${old}`);
});
test('gunners who hold their ground fire like everyone else: loads spent, smoke made, first gun named',()=>{
 const g=field();g.tribe(0).age=5;g.tribe(3).hostile=true;const u=man(g,'arquebusier',0,0),t=man(g,'spearman',0,15,3);t.speed=0;t.hp=t.maxHp=1e6;u.stationOnArrival=true;g.vision.fill(2);
 for(let i=0;i<200;i++){g.state.time+=.1;g.combatAI(u,.1);}assert.equal(u.firearm,'matchlock');assert.ok(arrowsOf(u)<24&&arrowsOf(u)>=19,`${arrowsOf(u)} left after 20 s`);assert.ok(cloudsOf(g).length>0);
});
test('matchlocks in the open put many of the pikemen out of it before they are reached',{timeout:120000},()=>{
 const old=Math.random;let s0=97;Math.random=()=>(s0=(s0*16807)%2147483647)/2147483647;try{const s=plainField();s.age=5;s.enemy='attack';s.armies[0].groups=[{type:'matchlock',count:40}];s.armies[1].groups=[{type:'pikeman',count:40}];const g=buildField(s),r=rosterOf(g);beginFight(g,s);
 const out=()=>r.theirs.filter(u=>u.hp<=u.maxHp*.2||u.rout||u.prisoner).length;for(let i=0;i<400;i++){g.state.paused=false;g.step(.1);if(r.mine.some(u=>r.theirs.some(o=>o.hp>0&&!o.rout&&Math.hypot(u.x-o.x,u.z-o.z)<3)))break;}assert.ok(out()>=8,`${out()} of 40`);}finally{Math.random=old;}
});
test('who has shot everything away walks to the cart behind the line and comes back with more; arms differ from man to man',{timeout:60000},()=>{
 const s=plainField();s.age=3;s.enemy='still';s.armies[0].groups=[{type:'archer',count:8}];s.armies[1].groups=[{type:'spearman',count:4}];const g=buildField(s),r=rosterOf(g),p=g.state.piles.find(p=>p.team===0);assert.equal(p.arrows,192);const u=r.mine[3],at=[u.x,u.z];u.arrows=0;for(let i=0;i<500&&(arrowsOf(u)<24||Math.hypot(u.x-at[0],u.z-at[1])>3);i++){g.state.paused=false;g.step(.1);}
 assert.ok(arrowsOf(u)>=20&&p.arrows<=168,`${arrowsOf(u)} ${p.arrows}`);assert.ok(Math.hypot(u.x-at[0],u.z-at[1])<4,'back in place');
 const w=r.mine.map(u=>worthOf(u,'weapon'));assert.ok(Math.max(...w)-Math.min(...w)>.05&&w.every(n=>n>.7&&n<1.25));
});
