import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {hitChance,strayPoint} from '../src/game/archery.ts';
import {armsLevel,armsLine,armsSkillOf,learnArms} from '../src/game/armsSkill.ts';
import {enableSkillModel,advanceSkillDay,ensureRecord} from '../src/game/skillRuntime.ts';
import {startDrill,stopDrill} from '../src/game/soldierLife.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
import {aimNow,noteShot,watchAim} from '../src/game/arms/aim.ts';
import {battleAI} from '../src/game/battle.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {simulationDaySeconds} from '../src/game/calendarPacing.ts';
function field(){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);
 for(const k of ['units','buildings','trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];
 g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;enableSkillModel(g);g.tribe(0).food=5000;g.state.paused=false;g.rebuildWalk();return g;
}
const man=(g,type,x,z,team=0)=>{const u=g.spawnUnit(type,x,z,team);u.militia=true;u.maturesAt=0;u.order='hold';u.ageT=1800*25;return u;};
const learn=(g,u,skill,xp)=>{ensureRecord(g,u).x[skill]=[xp,0,xp,0,0];};
test('arrows fall short of certain: near beats far, a practised eye beats a beginner, a runner is harder',()=>{
 const g=field(),a=man(g,'archer',0,0),b=man(g,'archer',4,0),t=man(g,'spearman',0,20,3);learn(g,b,'bow',5000);
 assert.ok(hitChance(a,t,4)>.55&&hitChance(a,t,20)<.15);assert.ok(hitChance(b,t,20)>hitChance(a,t,20)*1.5);
 let miss=0;for(let i=0;i<400;i++){g.state.time+=1.3;if(strayPoint(g,a,t))miss++;}
 assert.ok(Math.abs(miss/400-(1-hitChance(a,t,20)))<.1,`${miss} of 400 missed`);
});
test('an arrow flies true: straight in its plane, up and down but never round a corner, over friends, and past one who turns',()=>{
 const g=field(),a=man(g,'archer',0,0),friend=man(g,'spearman',0,6),t=man(g,'spearman',0,20,3),hp=friend.hp;t.hp=t.maxHp=1e6;learn(g,a,'bow',5000);const base=[t.x,t.z];
 const shoot=move=>{const before=t.hp;[t.x,t.z]=base;g.state.time+=1.6;a.arrows=24;g.state.projectiles=[];g.fireArrow(a,t);const p=g.state.projectiles[0],dir=Math.atan2(p.vx,p.vz);let top=p.y,at6=Infinity;
  for(let k=0;k<60&&g.state.projectiles.length;k++){g.state.time+=.05;move?.(k*.05);g.updateProjectiles(.05);if(g.state.projectiles.length){assert.ok(Math.abs(Math.atan2(p.vx,p.vz)-dir)<1e-9,'never turns');top=Math.max(top,p.y);if(Math.abs(p.z-6)<1.2)at6=Math.min(at6,p.y);}}
  assert.equal(g.state.projectiles.length,0,'it comes down');return{hit:t.hp<before,top,at6};};
 let still=0,jumped=0;for(let i=0;i<150;i++){const r=shoot();if(r.hit)still++;assert.ok(r.at6>friend.y+1.9,`over the friend: ${r.at6}`);}
 for(let i=0;i<150;i++)if(shoot(s=>{t.x=base[0]+Math.min(2.4,s*7);}).hit)jumped++;
 assert.ok(still>22&&still<95,`${still} of 150 on one who stands: most miss, and enough do not`);assert.ok(jumped<still*.7,`${jumped} on one who steps aside, ${still} on one who stands`);assert.equal(friend.hp,hp);assert.ok(g.state.fallenArrows.length>0,'some stand in the ground');validateGameSave(gameSnapshot(g));
});
test('a wall stops what does not go over it',()=>{
 const g=field(),a=man(g,'archer',0,0);const w=g.makeBld('stonewall',0,8,3);w.build=1;g.state.buildings.push(w);g.rebuildWalk();const p={x:0,y:5.2,z:0,tx:0,ty:5,tz:20,target:null,attackerId:a.id,speed:26,life:3,dmg:5,team:0,vx:0,vy:1,vz:23};g.state.projectiles=[p];
 // Loosed by hand, so that no way was worked out for it: the ordinary shot knows of the wall and goes over.
 g.state.projectiles=[];const t=man(g,'spearman',0,18,3);t.hp=t.maxHp=1e6;g.fireArrow(a,t);const q=g.state.projectiles[0];let top=0;for(let k=0;k<80&&g.state.projectiles.length;k++){g.updateProjectiles(.05);if(Math.abs(q.z-8)<2.2)top=Math.max(top,q.y);}assert.ok(top>w.y+3.1,`passes at ${top}`);
});
test('a hunter starts ahead with a bow, but behind someone who learned war with it',()=>{
 const g=field(),plain=man(g,'archer',0,0),hunter=man(g,'archer',2,0),bowman=man(g,'archer',4,0);
 learn(g,hunter,'hunting',6000);learn(g,bowman,'bow',5400);
 assert.ok(armsLevel(hunter,'bow')>armsLevel(plain,'bow')+.2);assert.ok(armsLevel(hunter,'bow')<armsLevel(bowman,'bow'));assert.equal(armsLevel(hunter,'shield'),0);
 assert.match(armsLine(bowman),/^Bow (skilled|expert|master)/);
 learnArms(g,plain,'bow',400);g.state.time+=simulationDaySeconds*1.1;advanceSkillDay(g);assert.ok(armsLevel(plain,'bow')>.1);validateGameSave(gameSnapshot(g));
});
const total=(u,k)=>{const e=u.skills?.x[k];return e?e[0]+e[4]:0;};
test('drill goes on until stopped, uses the training ground, and teaches twice as fast there',()=>{
 const run=ground=>{
  const g=field();if(ground){const b=g.makeBld('trainingGround',38,0,0);g.state.buildings.push(b);g.rebuildWalk();}
  const men=[...Array(6)].map((_,i)=>man(g,i<4?'spearman':'archer',33+i*2,-2));while(!g.isNight())g.state.time+=5;while(g.isNight())g.state.time+=2;
  const food=g.tribe(0).food,r=startDrill(g,men);assert.equal(r.started,6,r.reason);assert.equal(men[0].drilling.ground!==undefined,ground);
  g.state.autoWorkEnabled=false;let flying=0;for(let i=0;i<720;i++){g.step(1/3);flying=Math.max(flying,g.state.projectiles.length);}assert.ok(flying>0,'arrows fly');assert.deepEqual(g.simulationErrors,[]);
  assert.ok(men.every(u=>u.drilling),'still at it');assert.ok(g.tribe(0).food<food);validateGameSave(gameSnapshot(g));
  const out={d:men[0].discipline,spear:total(men[0],'spear'),bow:total(men[5],'bow')};assert.equal(stopDrill(men),6);assert.ok(men.every(u=>!u.drilling));return out;
 };
 const open=run(false),yard=run(true);
 assert.ok(open.d>.1&&yard.d>open.d*1.5,JSON.stringify({open,yard}));assert.ok(yard.spear>open.spear*1.5&&yard.bow>open.bow*1.5,JSON.stringify({open,yard}));
});
test('each press at a fire is a short burst, and breath sets the limit',async()=>{
 const {urge,runPace,windOf}=await import('../src/game/running.ts'),g=field(),u=man(g,'worker',0,0);u.militia=false;u.order='move';u.tx=30;u.tz=0;
 assert.equal(runPace(g,u),1);assert.ok(urge(g,u));assert.ok(runPace(g,u)>1.4);g.state.time+=.9;assert.ok(runPace(g,u)>1.4);g.state.time+=.9;assert.equal(runPace(g,u),1,'one press lasts a moment');
 let refused=0,ran=0;for(let i=0;i<600;i++){g.state.time+=.1;if(!urge(g,u))refused++;if(runPace(g,u)>1)ran+=.1;}
 assert.ok(refused>50&&ran>12&&ran<45,`mashing: ran ${ran.toFixed(1)} s, refused ${refused}`);assert.ok(windOf(g,u)>.15,'never run into the ground');
});

test('nobody shoots on calmly with a sword before them: side arm out, and the bow again when the ground is clear',()=>{
 const g=field();enableCombatDoctrine(g);const a=man(g,'archer',0,0),foe=man(g,'swordsman',0,2.2,3);foe.order='attack';foe.target=a;foe.speed=0;foe.dmg=0;a.order='attack';a.target=foe;
 let shots=0;const f=g.fireArrow.bind(g);g.fireArrow=(x,y)=>{shots++;return f(x,y);};
 for(let i=0;i<20;i++){g.state.time+=.1;battleAI(g,a,.1)||g.combatAI(a,.1);}assert.ok(a.bowAside&&a.range<8,'the side arm is out');assert.equal(shots,0);
 g.state.units=g.state.units.filter(u=>u!==foe);a.target=null;a.order='hold';for(let i=0;i<40;i++){g.state.time+=.1;battleAI(g,a,.1);}assert.ok(!a.bowAside&&a.range>=8,'the bow again');
});
test('wind, wet, weary arms, a shaken heart and haste each spoil an aim',()=>{
 const g=field(),a=man(g,'archer',0,0);g.state.weather='clear';watchAim(g,a);g.state.time+=5;const calm=aimNow(g,a);
 g.state.weather='storm';assert.ok(aimNow(g,a)<calm*.85);g.state.weather='clear';
 a.nerve=.2;assert.ok(aimNow(g,a)<calm*.7);delete a.nerve;
 for(let i=0;i<15;i++)noteShot(g,a);assert.ok(aimNow(g,a)<calm*.85);g.state.time+=60;assert.ok(aimNow(g,a)>calm*.98);
 a.x+=2;assert.ok(aimNow(g,a)<calm*.6);
});
