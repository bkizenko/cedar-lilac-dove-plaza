import test from 'node:test';
import assert from 'node:assert/strict';
import {field,fight,matchup,orderDelay,stepField} from './combat-arena.mjs';
import {COUNTER_RULES,counterMatchup} from '../src/game/combatCounters.ts';
import {assignFormation,formationOf,suitedFormation,combatMatchup} from '../src/game/combatDoctrine.ts';
import {BATTLE_RULES,breakAndRun,nerveOf,oddsInSight,strikeSide,withdrawFighters} from '../src/game/battle.ts';
import {validBattleState} from '../src/game/battleState.ts';
import {acceptPrisonerSurrender} from '../src/game/captivity.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {toolArm,toolBlow} from '../src/game/toolWeapons.ts';
import {UNITS} from '../src/game/constants.ts';

const facts=(role,extra={})=>({role,speed:5,armoured:false,ranged:false,cohesion:0,morale:1,advancing:false,...extra});
const group=(g,type,n,team,x,z=0,facing=0)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+Math.floor(i/6)*2,z+(i%6-2.5)*2,team);u.militia=true;u.facing=facing;return u;});
const run=(g,units,seconds)=>{for(let i=0;i<seconds*10;i++)stepField(g,units,.1,i%2===1);};
const living=us=>us.filter(u=>u.hp>0).length;

test('counters are strong, bounded and say why',()=>{
 const m=(a,d,s)=>counterMatchup(a,d,s).multiplier,edge=(a,d)=>m(a,d)/m(d,a);
 const spear=facts('spear'),horse=facts('mounted'),sword=facts('blade',{shield:true}),bow=facts('archer',{ranged:true}),gun=facts('gun',{ranged:true});
 for(const [name,e] of [['spear on horse',edge(spear,horse)],['horse on archer',m(horse,bow)],['sword on spear',edge(sword,spear)],['arrows on bare foot',m(bow,spear)]])assert.ok(e>=1.5&&e<=3.2,`${name}: ${e}`);
 assert.ok(m(gun,sword)>1.3,'shot goes through shields');assert.ok(m(gun,spear,{packed:4})>m(gun,spear,{packed:0})*1.5,'packed foot suffers from volleys');
 const cannon=facts('artillery',{ranged:true});assert.ok(m(cannon,spear,{packed:4,distance:20})>2.5*m(cannon,spear,{packed:0,distance:20}));
 assert.ok(m(spear,spear,{side:'rear'})>m(spear,spear,{side:'side'})&&m(spear,spear,{side:'side'})>1);
 assert.ok(m(spear,spear,{height:3})>1.1&&m(spear,spear,{height:-3})<.9&&m(spear,spear,{height:40})<=1+COUNTER_RULES.heightLimit+1e-9);
 assert.equal(m(spear,spear,{around:2}),1);assert.ok(m(spear,spear,{around:4})>1.2);
 assert.ok(m(bow,sword,{side:'rear'})>m(bow,sword,{side:'front'})*2,'a shield only covers the front');
 for(const r of counterMatchup(spear,horse,{side:'rear',height:4,around:5}).reasons)assert.match(r,/^[A-Z].+ ×\d\.\d\d$/);
});

test('equal cost: the right soldier wins, and nobody fights to the last man',()=>{
 for(const [win,lose] of [['spearman','cavalry'],['pikeman','cavalry'],['cavalry','archer'],['cavalry','arquebusier'],['swordsman','spearman'],['swordsman','archer'],['hoplite','archer'],['fieldGun','spearman'],['fieldGun','pikeman']]){
  const r=matchup(win,lose,{trials:4});assert.ok(r.win>=.5,`${win} against ${lose}: ${r.win}`);
  assert.ok(r.lostB<.95,`${lose} died to the last man`);assert.ok(r.seconds>=4&&r.seconds<=60,`${win} against ${lose} took ${r.seconds}s`);
 }
});

test('a beaten group breaks, runs for home and rallies there',()=>{
 const f=fight({left:'spearman',right:'spearman',leftCount:16,rightCount:10,seed:3,age:2});
 assert.equal(f.win,1);const ran=f.B.filter(u=>u.hp>0&&u.rout&&!u.prisoner);assert.ok(ran.length>=3,`${ran.length} ran`);
 const {g}=f,home=g.state.buildings.find(b=>b.type==='townhall'&&b.team===f.B[0].team),far=ran.map(u=>Math.hypot(u.x-home.x,u.z-home.z));
 for(const u of f.A)u.hp=0;
 // The badly wounded lie where they fell before they can get away; everybody else runs at once.
 const down=ran.filter(u=>u.floored?.hurt),up=ran.filter(u=>!u.floored?.hurt);for(const u of down)assert.ok(u.hp<=u.maxHp*.2,'only the badly wounded lie');
 // Whoever is cut off runs the other way first and turns for home once the way is free.
 run(g,ran,14);ran.forEach((u,i)=>assert.ok(!up.includes(u)||Math.hypot(u.x-home.x,u.z-home.z)<far[i]-10||!u.rout,'runs towards home'));
 run(g,ran,40);assert.ok(up.every(u=>!u.rout&&nerveOf(u)>=BATTLE_RULES.rallyNerve),'rallied once safe');
 run(g,ran,50);assert.ok(ran.every(u=>!u.floored&&!u.rout&&nerveOf(u)>=BATTLE_RULES.rallyNerve),'the wounded got up, went and rallied too');
});

test('nerve falls to losses and a dead leader, and holds better at home',()=>{
 const shake=(setup)=>{const g=field(),A=group(g,'spearman',8,1,0,0,Math.PI/2),B=group(g,'spearman',8,2,12,0,-Math.PI/2);const extra=setup?.(g)||[];const all=[...A,...B,...extra];for(const u of all){u.order='hold';u.cd=99;}
  run(g,all,1.2);g.applyCombatDamage(2,A[0],99999,B[0].id);if(extra[0])g.applyCombatDamage(2,extra[0],99999,B[0].id);run(g,all,.8);return A.slice(1).reduce((n,u)=>n+nerveOf(u),0)/7;};
 const plain=shake(),led=shake(g=>[g.spawnUnit('leader',2,3,1)]),home=shake(g=>{const h=g.state.buildings.find(b=>b.team===1);h.x=-20;h.z=0;return [];});
 assert.ok(plain<.95&&plain>.3,String(plain));assert.ok(led<plain-.15,`leader fallen ${led} vs ${plain}`);assert.ok(home>plain,`home ${home} vs ${plain}`);
 assert.equal(strikeSide({x:0,z:0,facing:0},{x:0,z:5}),'front');assert.equal(strikeSide({x:0,z:0,facing:0},{x:5,z:0}),'side');assert.equal(strikeSide({x:0,z:0,facing:0},{x:0,z:-5}),'rear');
});

test('the player falls back on order: at once, out of the fight, home, and then waits',()=>{
 const g=field(),mine=group(g,'spearman',10,0,0,0,Math.PI/2),foe=group(g,'swordsman',12,3,6,0,-Math.PI/2);g.tribe(3).hostile=true;
 for(const u of foe){u.order='attackmove';u.tx=-40;u.tz=0;u.attackDestination={x:-40,z:0};}
 const all=[...mine,...foe];run(g,all,2.5);const alive=mine.filter(u=>u.hp>0&&!u.rout);assert.ok(alive.length>=5);
 const r=applyEngineCommand(g,{kind:'fall-back',unitIds:mine.filter(u=>u.hp>0).map(u=>u.id)});assert.equal(r.accepted,true,r.reason);
 assert.ok(alive.every(u=>u.order==='move'&&u.withdraw?.by==='order'&&!u.target));const from=alive.map(u=>[u.x,u.z]);
 run(g,all,1);assert.ok(alive.filter((u,i)=>Math.hypot(u.x-from[i][0],u.z-from[i][1])>1.5).length>=alive.length*.7,'moves off within a second');
 for(const u of foe)u.hp=0;run(g,mine,40);const left=mine.filter(u=>u.hp>0);assert.ok(left.length>=5,`${left.length} got away`);
 const hall=g.state.buildings.find(b=>b.team===0);for(const u of left)assert.ok(!u.withdraw&&u.order==='hold'&&Math.hypot(u.x-hall.x,u.z-hall.z)<24,`${u.order} ${u.workReason} ${Math.hypot(u.x-hall.x,u.z-hall.z)}`);
 assert.equal(applyEngineCommand(g,{kind:'fall-back',unitIds:[999999]}).accepted,false);
});

test('a rival band turns back from bad odds before contact and commits when they are good',()=>{
 const meet=(n,m)=>{const g=field(),band=group(g,'spearman',n,1,0,0,Math.PI/2),guard=group(g,'spearman',m,2,40,0,-Math.PI/2);for(const u of guard)u.order='hold';
  for(const u of band){u.order='attackmove';u.pillage=2;u.tx=45;u.tz=0;u.attackDestination={x:45,z:0};}
  run(g,[...band,...guard],n>10?26:16);return{g,band,guard};};
 const weak=meet(5,14);assert.equal(living(weak.band),5,'nobody wasted');assert.ok(weak.band.every(u=>u.withdraw||u.order==='idle'),'the band fell back');
 assert.ok(oddsInSight(weak.g,weak.band,weak.band[0].x,weak.band[0].z).odds>0);
 const strong=meet(14,5);assert.ok(strong.band.every(u=>!u.withdraw));assert.ok(strong.guard.every(u=>u.hp<=0||u.rout||u.prisoner||Math.hypot(u.x-40,u.z)>15),'the strong band pressed home');
});

test('one rule for every people: swapping sides mirrors the result',()=>{
 const a=fight({left:'spearman',right:'cavalry',leftCount:12,rightCount:6,seed:1}),b=fight({left:'spearman',right:'cavalry',leftCount:12,rightCount:6,seed:2});
 assert.equal(a.win,1);assert.equal(b.win,1);
 const g=field(),u=g.spawnUnit('spearman',0,0,0),r=g.spawnUnit('cavalry',2,0,1),v=g.spawnUnit('spearman',0,20,2),w=g.spawnUnit('cavalry',2,20,1);
 assert.equal(combatMatchup(g,u,r).multiplier,combatMatchup(g,v,w).multiplier);
});

test('forty people step off together and a posted fighter answers a blow',()=>{
 for(const kind of ['move','attackmove','attack']){const r=orderDelay(40,kind);assert.ok(r.worst<=.35,`${kind}: ${r.worst}s`);}
 const g=field(),guard=g.spawnUnit('spearman',0,-60,0),archer=g.spawnUnit('archer',10,-60,3);g.tribe(3).hostile=true;guard.militia=true;guard.order='hold';guard.stationOnArrival=true;
 archer.order='attack';archer.target=guard;run(g,[guard,archer],8);assert.ok(archer.hp<archer.maxHp,'went for the archer');
 archer.hp=0;run(g,[guard],10);assert.equal(guard.order,'hold');assert.ok(Math.hypot(guard.x,guard.z+60)<2.5,`back at the post ${guard.x},${guard.z} ${guard.workReason}`);
});

test('a caught runner may surrender; a steady soldier may not; saved battle facts are checked',()=>{
 const g=field();declareSocietyHostility(g,1,2);const A=group(g,'spearman',4,1,0),b=g.spawnUnit('spearman',2,0,2);b.militia=true;for(const u of A){u.order='attack';u.target=b;}
 assert.equal(acceptPrisonerSurrender(g,b,1).accepted,false);
 breakAndRun(g,b,'The line has broken');assert.ok(b.rout);const r=acceptPrisonerSurrender(g,b,1);assert.equal(r.accepted,true,r.reason);
 assert.equal(b.prisoner.captorTeam,1);assert.equal(b.rout,undefined);assert.equal(b.type,'worker');assert.equal(b.militia,false);
 assert.equal(validBattleState({},200),true);assert.equal(validBattleState({nerve:.4,rout:{since:1,feltAt:1,x:0,z:0,why:'x'},withdraw:{x:1,z:1,since:0,by:'order'}},200),true);
 for(const bad of [{nerve:2},{nerve:NaN},{rout:{x:0,z:0}},{rout:null},{withdraw:{x:1e9,z:0,since:0,by:'order'}},{withdraw:{x:0,z:0,since:0,by:'me'}}])assert.equal(validBattleState(bad,200),false,JSON.stringify(bad));
 assert.equal(withdrawFighters(g,[],'judged'),0);
});

test('a work tool is a poor weapon: better than fists, by tool, metal and practice, and it wears',()=>{
 const dmg=(o,age=1)=>toolArm({type:'worker',range:UNITS.worker.range,...o},age),axe=(id)=>dmg({workTools:{axe:{id,left:300}}}),pick=id=>dmg({workTools:{pickaxe:{id,left:300}}});
 assert.equal(dmg({}).kind,'hands');assert.ok(axe('stoneAxe').damage>UNITS.worker.dmg*1.5);assert.ok(axe('bronzeAxe').damage>axe('copperAxe').damage&&axe('ironAxe').damage>axe('bronzeAxe').damage);
 assert.ok(axe('copperAxe').damage<UNITS.swordsman.dmg*.6&&axe('stoneAxe').damage<UNITS.spearman.dmg,'worse than a real weapon of the same material');
 assert.ok(pick('stonePick').bite>axe('stoneAxe').bite);assert.ok(dmg({workTools:{fishing:{id:'fishingSpear',left:9}}}).reach>.4);assert.equal(dmg({workTools:{fishing:{id:'fishingNet',left:9}}}).kind,'hands');
 assert.ok(dmg({farmTool:'ironTools'}).damage>dmg({farmTool:'copperTools'}).damage);assert.equal(dmg({farmTool:'woodenArd'}).kind,'hands');assert.equal(dmg({huntOnly:true}).name,'Hunting spear');assert.equal(dmg({profession:'cooking'}).kind,'knife');
 assert.equal(toolArm({type:'spearman',range:2.6}),null);assert.equal(toolArm({type:'worker',range:UNITS.spearman.range,militia:true}),null,'a paid spear is a spear');
 for(const team of [0,1]){
  const g=field(),foe=g.spawnUnit('warden',1.5,-80,2);const hit=(o)=>{const u=g.spawnUnit('worker',0,-80,team);Object.assign(u,{facing:Math.PI/2,...o});g.tribe(team).hostile=true;declareSocietyHostility(g,team,2);foe.hp=foe.maxHp;foe.facing=-Math.PI/2;g.dealDamage(u,foe);return{u,loss:foe.maxHp-foe.hp};};
  const bare=hit({}),held={id:'stoneAxe',left:300},armed=hit({workTools:{axe:held}});
  assert.ok(bare.loss>0&&armed.loss>bare.loss*1.2,`${team}: ${armed.loss} vs ${bare.loss}`);assert.equal(held.left,300-4);
  const u=armed.u,plain=toolBlow(g,u);u.skills={v:1,g:1,x:{woodcutting:[1e6,0,1e6]}};assert.ok(toolBlow(g,u)>plain,'a practised woodcutter hits harder');
 }
});

test('a mixed company marches in its formation and arrives in it',()=>{
 for(const kind of ['line','wedge','shieldWall','loose']){
  const g=field();const us=['spearman','swordsman','archer','hoplite','spearman','archer','swordsman','hoplite','spearman','archer','swordsman','spearman'].map((t,i)=>{const u=g.spawnUnit(t,-60+i%4*2,-80+(i>>2)*2,0);u.militia=true;u.order='hold';return u;});
  assert.equal(applyEngineCommand(g,{kind:'form-up',unitIds:us.map(u=>u.id),formation:kind}).accepted,true);run(g,us,12);
  assert.equal(applyEngineCommand(g,{kind:'move',unitIds:us.map(u=>u.id),x:60,z:-80}).accepted,true);const goal=us.map(u=>[u.tx-60,u.tz+80]);let off=0,n=0;
  for(let i=0;i<30;i++){run(g,us,1);const x=us.reduce((a,u)=>a+u.x,0)/12,z=us.reduce((a,u)=>a+u.z,0)/12,gx=goal.reduce((a,p)=>a+p[0],0)/12,gz=goal.reduce((a,p)=>a+p[1],0)/12;if(i>=8&&i<20){us.forEach((u,k)=>{off+=Math.hypot(u.x-x-(goal[k][0]-gx),u.z-z-(goal[k][1]-gz));n++;});}}
  assert.ok(off/n<2.2,`${kind}: ${(off/n).toFixed(2)} m from place on the march`);
 }
});
test('a rival host changes to the ranks that suit the enemy it meets',()=>{
 for(const [foe,want] of [['archer','shieldWall'],['cavalry','shieldWall'],['arquebusier','loose']]){
  const g=field(),mine=group(g,'swordsman',12,2,0,0,Math.PI/2),foes=group(g,foe,8,1,34,0,-Math.PI/2);
  g.state.combatDoctrine={...(g.state.combatDoctrine??{}),version:1,formations:true,preferred:'line'};
  assert.ok(assignFormation(g,mine,60,0,false,'line',true));for(const u of mine){u.order='attackmove';u.pillage=1;u.attackDestination={x:60+u.x*.1,z:u.z};u.tx=60;u.tz=u.z;}for(const u of foes)u.order='hold';
  assert.equal(suitedFormation(mine,[{...foes[0],type:'fieldGun'}]),'loose','cannon');
  const units=[...mine,...foes];for(let i=0;i<25;i++)stepField(g,units,.1,i%2===1);
  assert.equal(formationOf(g,mine[0])?.kind,want,foe);
 }
});
