import test from 'node:test';import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {companyFor,companyOf,handOf,heldThings,orderCompany,pressStrike,releaseStrike,takeHand,takeThing,tickCompany} from '../src/game/fighterHands.ts';
import {FIREARMS,FIREARM_KINDS,SIDE_GUNS,takeGun} from '../src/game/arms/firearms.ts';
import {gunCount,reloadGun,spent} from '../src/game/arms/gunfire.ts';
import {arrowsOf,layArrow} from '../src/game/arms/quiver.ts';
import {dauntless} from '../src/game/battle.ts';
const at=(g,u,x,z)=>{u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.tx=x;u.tz=z;};
const face=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z));
function duel(mine,theirs,age=7,dist=2,skill=3){
 const s=plainField();s.age=age;s.armies[0]={skill,groups:[{type:mine,count:1}]};s.armies[1]={skill:1,groups:[{type:theirs,count:2}]};const g=buildField(s);beginFight(g,s);g.state.paused=false;g.banner=()=>{};
 const r=rosterOf(g),me=r.mine[0],foe=r.theirs[0];g.state.units=[me,foe];g.state.formations=[];at(g,me,-60,60);at(g,foe,-60,60-dist);foe.order='hold';foe.dmg=0;foe.cd=1e6;foe.facing=0;takeHand(g,me).out=true;let shots=0;g.onSfx=n=>{if(n==='fight:gun')shots++;};
 const hold=()=>{const h=handOf(me);h.at=g.state.time;h.yaw=face(me,foe);h.pitch=Math.atan2(foe.y+1-(me.y+1.66),Math.hypot(foe.x-me.x,foe.z-me.z));};hold();return{g,me,foe,hold,shots:()=>shots};
}
const clicks=(d,n)=>{let k=0;for(;k<n&&d.foe.hp>0;k++){d.hold();d.me.cd=0;pressStrike(d.g,d.me);releaseStrike(d.g,d.me);d.hold();d.g.step(.05);}return k;};
test('every gun kills at arm\'s length, whoever stands there: standing, running, given up, unarmed',()=>{
 for(const k of [...FIREARM_KINDS])for(const how of ['stands','runs','prisoner','unarmed']){const d=duel(k,'spearman');d.g.state.weather='clear';
  if(how==='runs')d.foe.rout={since:0,feltAt:0,x:0,z:0,why:'x'};if(how==='prisoner')d.foe.prisoner={captorTeam:0,originTeam:1,phase:'held'};if(how==='unarmed'){d.foe.type='worker';d.foe.militia=false;}
  // a dud or a pellet cloud may ask for a second pull, never for more than a few
  const n=clicks(d,6);assert.ok(d.foe.hp<=0,`${k}, ${how}: ${n} shots and still ${d.foe.hp}`);}
});
test('an arrow of his own hand strikes whoever stands there, at war with him or not, and without arrows there is nothing to draw',()=>{
 for(const how of ['foe','neighbour','unarmed','prisoner']){const d=duel('archer','spearman',2,4);if(how==='neighbour')d.g.isFoe=()=>false;if(how==='unarmed'){d.foe.type='worker';d.foe.militia=false;}if(how==='prisoner')d.foe.prisoner={captorTeam:0,originTeam:1,phase:'held'};
  for(let k=0;k<4&&d.foe.hp>0;k++){d.me.cd=0;assert.equal(pressStrike(d.g,d.me),'ready');for(let i=0;i<24;i++){d.hold();d.g.step(.05);}assert.ok(releaseStrike(d.g,d.me));for(let i=0;i<10;i++){d.hold();d.g.step(.05);}}assert.ok(d.foe.hp<=0,`${how}: ${d.foe.hp} of ${d.foe.maxHp}`);}
 const e=duel('archer','spearman',2,4);e.me.arrows=0;e.g.state.fallenArrows=[];assert.equal(pressStrike(e.g,e.me),null);
});
test('range decides: whole force near the muzzle, a third of it at the end',()=>{
 const f=FIREARMS.boltRifle;assert.equal(spent(f,5),1);assert.ok(spent(f,f.reach*.6)<.85&&spent(f,f.reach*.6)>.5);assert.ok(spent(f,f.reach)<.35);
 assert.ok(FIREARMS.sniperRifle.reach>FIREARMS.boltRifle.reach*1.5&&FIREARMS.submachineGun.reach<FIREARMS.boltRifle.reach*.5&&FIREARMS.shotgun.reach<FIREARMS.submachineGun.reach);
});
test('a machine gun goes on while the button is held, counts its belt down, and takes a new one on demand',()=>{
 const d=duel('machineGun','spearman');d.g.state.units=[d.me];const full=gunCount(d.g,d.me);assert.equal(full.mag,84);d.hold();pressStrike(d.g,d.me);for(let i=0;i<60;i++){d.hold();d.g.step(.05);}releaseStrike(d.g,d.me);
 assert.ok(d.shots()>=19&&d.shots()<=30,`${d.shots()} in 3 s`);const now=gunCount(d.g,d.me);assert.ok(now.mag<=84-d.shots()&&now.mag+now.spare<=full.mag+full.spare-d.shots());
 assert.ok(reloadGun(d.g,d.me));assert.equal(gunCount(d.g,d.me).mag,0);assert.ok(!reloadGun(d.g,d.me));for(let i=0;i<130;i++){d.hold();d.g.step(.05);}assert.equal(gunCount(d.g,d.me).mag,84);
});
test('rounds run out, the pistol still has its own, and what the fallen carried can be taken up',()=>{
 const d=duel('boltRifle','spearman');d.g.state.units=[d.me];d.g.state.piles=undefined;d.me.arrows=1;let n=0;for(let i=0;i<9;i++){d.hold();d.me.cd=0;pressStrike(d.g,d.me);releaseStrike(d.g,d.me);d.g.state.time+=.01;}
 assert.equal(arrowsOf(d.me),0);assert.ok(d.shots()<=3,`${d.shots()} shots from three rounds`);takeHand(d.g,d.me);const l=heldThings(d.g,d.me),i=l.findIndex(t=>t.key==='pistol');assert.ok(i>0);assert.ok(takeThing(d.g,d.me,i));assert.equal(gunCount(d.g,d.me).mag,SIDE_GUNS.autoPistol.held);assert.ok(heldThings(d.g,d.me)[i].on);
 layArrow(d.g,d.me.x+1,d.me.z,false,6,true);d.hold();at(d.g,d.me,d.me.x+.3,d.me.z);d.g.step(.05);assert.equal(arrowsOf(d.me),6);assert.ok(n===0);
});
test('butt, blade and horse are felt',()=>{
 for(const age of [5,8]){const d=duel(age===5?'matchlock':'assaultRifle','spearman',age,1.4),l=heldThings(d.g,d.me);takeThing(d.g,d.me,l.findIndex(t=>t.key==='knife'));const n=clicks(d,8);assert.ok(d.foe.hp<=0&&n<=4,`age ${age}: ${n} blows, ${d.foe.hp} left`);}
 const b=duel('spearman','spearman',2,1.5);b.foe.facing=Math.PI;assert.equal(clicks(b,3),1,'a stab in the back');
 const h=duel('cavalry','spearman',3,14);h.foe.type='archer';for(let i=0;i<34;i++){h.hold();const v=9*.05;at(h.g,h.me,h.me.x,h.me.z-v);handOf(h.me).at=h.g.state.time;handOf(h.me).yaw=0;h.g.step(.05);}assert.ok(h.foe.hp<=0||h.foe.floored,`ridden down: ${h.foe.hp} ${JSON.stringify(h.foe.floored)}`);assert.ok(h.foe.hp<h.foe.maxHp*.6);
});
test('the hardest walk into guns to the last man; raw ones do not',{timeout:120000},()=>{
 const go=skill=>{const s=plainField();s.age=7;s.enemy='hold';s.armies[0]={skill,groups:[{type:'spearman',count:60}]};s.armies[1]={skill:2,groups:[{type:'machineGun',count:4}]};const g=buildField(s),r=rosterOf(g);beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault(r.theirs[0]);const ran=new Set();for(let i=0;i<250;i++){g.state.paused=false;g.step(.1);for(const u of r.mine)if(u.rout)ran.add(u);}return{ran:ran.size,hard:r.mine.filter(dauntless).length};};
 const old=go(5),raw=go(0);assert.equal(old.hard,60);assert.equal(old.ran,0);assert.ok(raw.ran>10,`${raw.ran} raw ones ran`);
});
test('told to go, they go, shooters too; and riders who follow stay with their leader',()=>{
 for(const k of ['boltRifle','spearman']){const s=plainField();s.age=7;s.enemy='hold';s.armies[0]={skill:2,groups:[{type:k,count:20}]};const g=buildField(s),r=rosterOf(g);beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueMove(-120,70);for(let i=0;i<80;i++){g.state.paused=false;g.step(.1);}const d=r.mine.reduce((n,u)=>n+Math.hypot(u.x+120,u.z-70),0)/20;assert.ok(d<16,`${k}: ${d} m away`);}
 const s=plainField();s.age=3;s.enemy='still';s.armies[0]={skill:3,groups:[{type:'lightHorse',count:16}]};s.armies[1]={skill:1,groups:[{type:'archer',count:20}]};const g=buildField(s),r=rosterOf(g);beginFight(g,s);const me=r.mine[5],c=companyFor(g,me,[]);takeHand(g,me).out=true;orderCompany(g,c,'follow',0);let far=0,n=0;
 for(let i=0;i<300;i++){const h=handOf(me);if(!h||me.hp<=0)break;h.at=g.state.time;h.yaw=0;me.hp=me.maxHp;if(i<140)at(g,me,me.x,me.z-.4);g.state.paused=false;tickCompany(g,c,0);g.step(.05);if(i>150){for(const u of companyOf(g,c)){n++;if(Math.hypot(u.x-me.x,u.z-me.z)>32)far++;}}}
 assert.ok(n>0&&far/n<.15,`${far} of ${n} away from him`);
});
test('the many under fire do not cower: they come on at a run and make an end of it',{timeout:120000},()=>{
 const s=plainField();s.age=3;s.enemy='attack';s.armies[0]={skill:2,groups:[{type:'spearman',count:30},{type:'archer',count:20},{type:'stoneThrower',count:8}]};s.armies[1]={skill:2,groups:[{type:'spearman',count:90},{type:'swordsman',count:40}]};const g=buildField(s),r=rosterOf(g);beginFight(g,s);let met=0;
 for(let i=0;i<350;i++){g.state.paused=false;g.step(.1);if(!met&&r.theirs.some(u=>u.hp>0&&r.mine.some(o=>o.hp>0&&Math.hypot(o.x-u.x,o.z-u.z)<3)))met=(i+1)/10;}
 assert.ok(met>0&&met<18,`met after ${met} s`);const up=r.mine.filter(u=>u.hp>0&&!u.rout&&!u.prisoner&&u.hp>u.maxHp*.2&&!u.withdraw).length;assert.ok(up<r.mine.length*.4,`${up} of ${r.mine.length} still stand`);
});
