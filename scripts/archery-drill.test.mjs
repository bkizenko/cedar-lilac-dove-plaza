import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {hitChance,strayPoint} from '../src/game/archery.ts';
import {armsLevel,armsLine,armsSkillOf,learnArms} from '../src/game/armsSkill.ts';
import {enableSkillModel,advanceSkillDay,ensureRecord} from '../src/game/skillRuntime.ts';
import {startDrill,stopDrill} from '../src/game/soldierLife.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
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
 assert.ok(hitChance(a,t,4)>.8&&hitChance(a,t,20)<.4);assert.ok(hitChance(b,t,20)>hitChance(a,t,20)*1.5);
 let miss=0;for(let i=0;i<400;i++){g.state.time+=1.3;if(strayPoint(g,a,t))miss++;}
 assert.ok(Math.abs(miss/400-(1-hitChance(a,t,20)))<.1,`${miss} of 400 missed`);
});
test('a stray arrow hurts nobody of its own side and may strike another foe',()=>{
 const g=field(),a=man(g,'archer',0,0),friend=man(g,'spearman',0,15),t=man(g,'spearman',0,20,3),hp=friend.hp;
 for(let i=0;i<60;i++){g.state.time+=1.6;g.fireArrow(a,t);for(let k=0;k<25;k++)g.updateProjectiles(.1);}
 assert.equal(friend.hp,hp);assert.ok(t.hp<t.maxHp);assert.ok(armsSkillOf(a)==='bow');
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
