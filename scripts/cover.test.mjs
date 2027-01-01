import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {takeGun} from '../src/game/arms/firearms.ts';
import {shoot} from '../src/game/arms/gunfire.ts';
import {coverFrom,smallness,tellStance,tickCover,gettingUp} from '../src/game/arms/cover.ts';
import {reachOf} from '../src/game/armsSkill.ts';
import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
import {nearestEnemy,orderAssault} from '../src/game/battle.ts';
import {noteShotAt} from '../src/game/strike.ts';
function field(){const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);for(const k of ['units','buildings','trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;g.state.walkDirty=true;g.tribe(3).hostile=true;return g;}
const man=(g,type,x,z,team=0,gun)=>{const u=g.spawnUnit(type,x,z,team);u.militia=true;u.maturesAt=0;u.order='hold';u.ageT=1800*25;if(gun)takeGun(u,gun,0);return u;};
const pull=(g,u,t,n)=>{let hits=0;for(let i=0;i<n;i++){g.state.time+=9;const hp=t.hp;u.arrows=24;u.cd=0;shoot(g,u,t);if(t.hp<hp)hits++;}return hits;};
const tree=(x,z)=>({id:9000,x,z,amount:100,kind:'tree',type:'tree'});
test('whoever lies down is hit less, whoever has a trunk before him less still, and only from that side',()=>{
 const g=field(),u=man(g,'rifleman',0,0,0,'boltRifle'),t=man(g,'rifleman',0,30,3,'boltRifle');t.hp=t.maxHp=1e6;const up=pull(g,u,t,400);t.posture='prone';const down=pull(g,u,t,400);
 g.state.trees=[tree(0,29)];g.state.time+=40;const hid=pull(g,u,t,400);assert.ok(down<up*.75&&hid<down*.8,`${up} ${down} ${hid}`);
 assert.ok(coverFrom(g,t,0,0)>0);assert.equal(coverFrom(g,t,0,60),0);assert.equal(smallness(t,3),1);
});
test('riflemen under fire lie down by themselves, bowmen and muskets do not, and all get up for blows and for orders',()=>{
 const g=field(),r=man(g,'rifleman',0,0,0,'boltRifle'),b=man(g,'archer',10,0),q=man(g,'arquebusier',20,0,0,'matchlock'),foe=man(g,'rifleman',0,30,3,'boltRifle');
 for(const u of [r,b,q])noteShotAt(g,u,foe.id);tickCover(g);assert.equal(r.posture,'prone');assert.equal(b.posture,undefined);assert.equal(q.posture,'kneel');
 validateGameSave(gameSnapshot(g));r.order='move';assert.ok(gettingUp(g,r));g.state.time+=1.2;assert.ok(!gettingUp(g,r));assert.equal(r.posture,undefined);
 r.order='hold';man(g,'spearman',0,4,3);g.state.time+=1;tickCover(g);assert.equal(r.posture,undefined);
});
test('told to get down they stay down until told to get up',()=>{
 const g=field(),r=man(g,'rifleman',0,0,0,'boltRifle'),s=man(g,'spearman',5,0);assert.equal(tellStance([r,s],'down'),2);tickCover(g);assert.equal(r.posture,'prone');assert.equal(s.posture,'kneel');g.state.time+=60;tickCover(g);assert.equal(r.posture,'prone');
 tellStance([r,s],'up');g.state.time+=1;tickCover(g);assert.equal(r.posture,undefined);assert.equal(s.posture,undefined);
});
const volley=(g,high,n,shape)=>{const u=[];for(let i=0;i<10;i++)u.push(man(g,'archer',i*1.2-6,0));const foes=[];for(let i=0;i<shape;i++)foes.push(man(g,'spearman',(i%6)*1.2-3,38+Math.floor(i/6)*1.2,3));for(const f of foes)f.hp=f.maxHp=1e6;
 let top=0;for(let k=0;k<n;k++)for(const a of u){a.lofting=high||undefined;a.arrows=24;g.state.time+=.11;g.fireArrow(a,foes[(k+a.id)%foes.length]);for(let s=0;s<60&&g.state.projectiles.length;s++){g.updateProjectiles(.1);for(const p of g.state.projectiles)top=Math.max(top,p.y-4);}}
 return{top,hits:foes.filter(f=>f.hp<1e6).length,harm:foes.reduce((s,f)=>s+1e6-f.hp,0),u};};
test('a high volley climbs, carries farther, and pays against a crowd but not against one man',()=>{
 const a=volley(field(),false,70,24),b=volley(field(),true,70,24),c=volley(field(),false,300,1),d=volley(field(),true,300,1);console.log('flat',a.top,a.harm,'high',b.top,b.harm,'one',c.harm,d.harm);
 assert.ok(b.top>10&&a.top<8,`${a.top} ${b.top}`);assert.ok(b.harm>a.harm*.8&&b.harm<a.harm*2.2,`${a.harm} ${b.harm}`);assert.ok(d.harm<c.harm);
 const x=b.u[0];x.lofting=undefined;const r=reachOf(x);x.lofting=true;assert.ok(reachOf(x)>r*1.2);
});
test('in a real fight among trees riflemen lie down and go for cover on both sides, and bowmen shoot high at a mass',{timeout:170000},()=>{
 const sum={a:0,b:0,c:0};for(const [age,kind] of [[7,'boltRifle'],[7,'boltRifle'],[7,'boltRifle'],[3,'archer']]){const set=plainField();set.age=age;for(const s of [0,1])set.armies[s].groups=[{type:kind,count:16},...(kind==='archer'?[{type:'spearman',count:16}]:[])];
  const g=buildField(set),r=rosterOf(g);const mid=[...r.mine,...r.theirs].reduce((a,u)=>({x:a.x+u.x/(r.mine.length+r.theirs.length),z:a.z+u.z/(r.mine.length+r.theirs.length)}),{x:0,z:0});for(let i=0;i<140;i++)g.state.trees.push({...tree(mid.x+((i*37)%90)-45,mid.z+((i*53)%110)-55),id:9000+i});beginFight(g,set);orderAssault(g,r.mine,nearestEnemy(g,r.mine)??r.theirs[0]);let prone=[0,0],cover=[0,0],high=0;
  for(let i=0;i<500;i++){g.state.paused=false;g.step(.1);for(const u of g.state.units){const s=u.team===0?0:1;if(u.posture)prone[s]++;if(u.workReason==='Taking cover')cover[s]++;if(u.lofting)high++;}}
  const left=l=>l.filter(u=>u.hp>0).length;console.log(age,kind,'down',prone,'cover',cover,'high',high,'left',left(r.mine),left(r.theirs));assert.deepEqual(g.simulationErrors,[]);
  if(age===7){sum.a+=prone[0];sum.b+=prone[1];sum.c+=cover[0]+cover[1];}else assert.ok(high>50);}
 assert.ok(sum.a>150&&sum.b>150&&sum.c>60,JSON.stringify(sum)); // three fights: one alone may be over in seconds
});
