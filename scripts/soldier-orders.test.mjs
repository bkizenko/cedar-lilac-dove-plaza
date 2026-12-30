// Every button of the Fight panel, by what it does in the running game, for a mixed company with Auto on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {field,stepField} from './combat-arena.mjs';
import {warField} from './war-path.mjs';
import {mulberry32} from '../src/game/rng.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {UNITS} from '../src/game/constants.ts';
import {dutyOf} from '../src/game/guardDuty.ts';
import {takeUpArms,tickSelfDrill} from '../src/game/soldierLife.ts';
import {combatPractice} from '../src/game/warfare.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
import {ensureMethodRecord} from '../src/game/methods/state.ts';
const seeded=fn=>{const old=Math.random;Math.random=mulberry32(5);try{return fn();}finally{Math.random=old;}};
/** 22 people under arms of every kind: early paid spears, militia of three weapons, heavy foot, a rider, one standing guard, one squad. */
function company(auto=true){
 const {g}=warField({from:0,to:2,host:0,guard:0,folk:0});g.state.autoWorkEnabled=auto;if(auto)g.state.fullAutonomy=true;for(const u of g.state.units)delete u.maturesAt;
 const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'),mk=(t,n,o={})=>Array.from({length:n},()=>{const u=g.spawnUnit(t,h.x+22,h.z+20,0);Object.assign(u,{order:'hold',stationOnArrival:true},o);delete u.maturesAt;return u;});
 const men=[...mk('worker',5,{militia:true,range:UNITS.spearman.range,dmg:12}),...mk('spearman',5,{militia:true}),...mk('archer',4,{militia:true}),...mk('swordsman',3,{militia:true}),...mk('hoplite',3),...mk('pikeman',1),...mk('cavalry',1)];
 men.forEach((u,i)=>{u.x+=i%6*1.8;u.z+=Math.floor(i/6)*1.8;});men[1].standingGuard=true;applyEngineCommand(g,{kind:'form-squads',size:10});return{g,h,men,ids:men.map(u=>u.id)};
}
const order=(g,ids,o)=>applyEngineCommand(g,{kind:'soldier-life',unitIds:ids,order:o});
const steps=(g,s)=>{for(let i=0;i<s*3;i++)g.step(1/3);};
const armed=u=>u.militia||u.type!=='worker';
test('Attack: at the nearest enemy, then on to the next; a new order ends it',()=>{
 const g=field();g.tribe(3).hostile=true;const mk=(t,n,x,team)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(t,x+(i%4)*2,-80+Math.floor(i/4)*2,team);u.militia=true;u.order='hold';return u;});
 const mine=mk('swordsman',10,0,0),near=mk('spearman',2,30,3),far=mk('spearman',2,62,3),all=[...mine,...near,...far],ids=mine.map(u=>u.id);
 const r=applyEngineCommand(g,{kind:'assault',unitIds:ids});assert.equal(r.accepted,true,r.reason);assert.ok(mine.every(u=>u.assault&&near.includes(u.target)));
 for(let i=0;i<450;i++)stepField(g,all,.1,i%2===1);assert.ok([...near,...far].every(u=>u.hp<1/* fallen or struck down */||u.rout||u.prisoner||u.withdraw||Math.hypot(u.x-45,u.z+80)>40),[...near,...far].map(u=>`${u.hp|0} ${u.order} ${u.x|0}`).join());
 assert.equal(applyEngineCommand(g,{kind:'assault',unitIds:[ids[0]],targetId:99999,targetKind:'unit'}).accepted,false);
 applyEngineCommand(g,{kind:'move',unitIds:[ids[0]],x:0,z:-80});assert.equal(mine[0].assault,undefined);
});
test('Attack on a building goes on through that town',()=>seeded(()=>{
 const {g,hall}=warField({from:0,to:2,host:12,guard:0,folk:0});g.state.autoWorkEnabled=false;for(const u of g.state.units)delete u.maturesAt;g.vision.fill(2);
 const army=g.state.units.filter(u=>u.team===0&&u.type==='spearman'),house=g.state.buildings.find(b=>b.team===2&&b.type==='house');army.forEach((u,i)=>{u.x=hall.x-34-(i%4)*2;u.z=hall.z+Math.floor(i/4)*2;});
 assert.equal(applyEngineCommand(g,{kind:'assault',unitIds:army.map(u=>u.id),targetId:house.id,targetKind:'building'}).accepted,true);const stood=g.state.buildings.filter(b=>b.team===2),mineTown=()=>stood,/* not what a survivor builds afterwards */before=mineTown().reduce((n,b)=>n+b.hp,0);
 steps(g,240);assert.ok(house.hp<=0,`house ${house.hp}`);assert.ok(mineTown().reduce((n,b)=>n+Math.max(0,b.hp),0)<before-house.maxHp-50,'went on to the next');
}));
test('Guard and Patrol: everyone keeps a post, or walks its round',()=>seeded(()=>{
 const {g,ids,men}=company();assert.equal(order(g,ids,'guard').accepted,true);assert.ok(men.every(u=>dutyOf(g,u)?.kind==='post'));const at=men.map(u=>[u.x,u.z]);steps(g,30);
 assert.ok(men.filter((u,i)=>armed(u)&&Math.hypot(u.x-at[i][0],u.z-at[i][1])<12).length>=20,'stay near their posts');
 assert.equal(order(g,ids,'patrol').accepted,true);assert.ok(men.every(u=>dutyOf(g,u)?.kind==='patrol'));const from=men.map(u=>[u.x,u.z]),far=men.map(()=>0);for(let i=0;i<40;i++){steps(g,1);men.forEach((u,k)=>{far[k]=Math.max(far[k],Math.hypot(u.x-from[k][0],u.z-from[k][1]));});}
 assert.ok(far.filter(d=>d>4).length>=18,`walk their round: ${far.map(d=>d|0)}`);
}));
test('Drill: they march, change formation and spar, and fight better for it',()=>seeded(()=>{
 const {g,ids,men}=company(false),xp=men.map(u=>u.combatXP||0),skill=combatPractice(men[0]),seen=new Set(),c=[];assert.equal(order(g,ids,'drill').accepted,true);assert.ok(men.every(u=>u.drilling));validateGameSave(gameSnapshot(g));
 if(g.isNight())g.state.time+=600;for(let i=0;i<130;i++){steps(g,1);men.forEach(u=>seen.add(u.workReason));c.push(men.reduce((n,u)=>n+u.x,0)/men.length+men.reduce((n,u)=>n+u.z,0)/men.length);}
 for(const w of ['Sparring','Marching in step','Forming up'])assert.ok(seen.has(w),[...seen].join());assert.ok(Math.max(...c.slice(20))-Math.min(...c.slice(20))>6,'the ground moves under them');
 assert.ok(men.filter((u,i)=>(u.combatXP||0)>xp[i]+8).length>=18);assert.ok(combatPractice(men[0])>skill);
 applyEngineCommand(g,{kind:'move',unitIds:[ids[0]],x:0,z:0});assert.equal(men[0].drilling,undefined);
}));
test('Fall back: the company goes home',()=>seeded(()=>{
 const {g,h,ids,men}=company(false);men.forEach(u=>{u.x-=0;u.z+=60;});assert.equal(applyEngineCommand(g,{kind:'fall-back',unitIds:ids}).accepted,true);steps(g,40);assert.ok(men.filter(u=>Math.hypot(u.x-h.x,u.z-h.z)<26).length>=20);
}));
test('Stand down: back to work with arms kept, called up by the horn or by order, Auto leaves them be',()=>seeded(()=>{
 const {g,ids,men}=company(),was=men.map(u=>[u.type,u.range,u.militia]);assert.equal(order(g,ids,'stand-down').accepted,true);
 assert.ok(men.every(u=>u.type==='worker'&&!u.militia&&u.reserve&&!dutyOf(g,u)&&!u.standingGuard));validateGameSave(gameSnapshot(g));
 steps(g,180);assert.ok(men.filter(u=>u.type==='worker'&&!u.militia).length>=21,'nobody re-armed');assert.ok(men.filter(u=>u.job||['gather','build','return'].includes(u.order)||/work|gather|carry|build|cut|wood|food|rest|sleep/i.test(u.workReason??'')).length>=11,men.map(u=>u.order+':'+u.workReason).join('|'));
 assert.equal(order(g,ids,'call-up').accepted,true);men.forEach((u,i)=>assert.deepEqual([u.type,u.range,u.militia],was[i]));assert.equal(takeUpArms(men[0]),false);
}));
test('Disband: every kind of soldier hands in the kit, becomes a villager, and Auto does not re-arm them',()=>seeded(()=>{
 const {g,ids,men}=company(),t=g.tribe(0),iron=t.iron,blades=t.blades,bows=t.bows;assert.equal(order(g,ids,'disband').accepted,true);
 for(let i=0;i<150&&men.some(armed);i++)steps(g,1);
 for(const u of men){assert.equal(u.type,'worker',u.workReason);assert.equal(u.militia,false);assert.equal(u.disbanding,undefined);assert.equal(u.range,UNITS.worker.range);assert.ok(!u.standingGuard&&!u.reserve);}
 assert.ok(t.iron>=iron+3*3,'metal of the heavy kits');assert.ok(t.blades>=blades+3&&t.bows>=bows+4,'weapons in the stores');assert.equal((g.state.squads?.list??[]).length,0);
 steps(g,240);assert.ok(men.filter(armed).length<=1,`${men.filter(armed).length} re-armed`);assert.equal(order(g,ids.slice(0,3),'disband').accepted,false);
}));
test('other peoples drill their idle soldiers by the same rule, and gain by it',()=>{
 const g=field();g.tribe(1).food=5000;g.tribe(1).alive=true;const hall=g.state.buildings.find(b=>b.team===1),men=Array.from({length:8},(_,i)=>{const u=g.spawnUnit('spearman',hall.x+12+i%4*2,hall.z+12+(i>>2)*2,1);u.order='idle';return u;});
 while(!g.isNight())g.state.time+=5;while(g.isNight())g.state.time+=2;tickSelfDrill(g);assert.ok(men.filter(u=>u.drilling).length>=4);
 for(let i=0;i<750;i++)stepField(g,men,.1);assert.ok(men.filter(u=>(u.combatXP||0)>3).length>=4,men.map(u=>u.workReason+(u.combatXP||0).toFixed(1)).join());
});
test('A job given to soldiers sends them home, arms kept, and to that work; in a mixed group only the workers go',()=>seeded(()=>{
 const {g,h,men}=company(false),some=men.slice(5,9),pick=a=>({selectedUnitIds:a.map(u=>u.id)});
 const r=applyEngineCommand(g,{kind:'assign-job',job:'wood'},pick(some));assert.equal(r.accepted,true,r.reason);
 for(const u of some){assert.equal(u.type,'worker');assert.ok(u.reserve,'arms kept');assert.equal(u.job,'wood');}
 const w=g.spawnUnit('worker',h.x+18,h.z+18,0);delete w.maturesAt;const s=men[10];applyEngineCommand(g,{kind:'assign-job',job:'food'},pick([w,s]));assert.equal(w.job,'food');assert.ok(armed(s),'the soldier keeps his place');
}));

test('locked Iron work leaves a lone paid patrol on duty',()=>seeded(()=>{
 const {g,men}=company(false),patrol=men[0];
 g.tribe(0).age=1;
 assert.equal(order(g,[patrol.id],'patrol').accepted,true);
 const duty=dutyOf(g,patrol),kit=[patrol.type,patrol.militia,patrol.range],weapons=g.tribe(0).spears;
 const result=applyEngineCommand(g,{kind:'assign-job',job:'iron'},{selectedUnitIds:[patrol.id]});
 assert.equal(result.accepted,false);
 assert.match(result.reason,/Iron Age/i);
 assert.deepEqual(dutyOf(g,patrol),duty,'the rejected order released the patrol');
 assert.deepEqual([patrol.type,patrol.militia,patrol.range],kit);
 assert.equal(patrol.reserve,undefined);
 assert.equal(g.tribe(0).spears,weapons);
}));

test('locked Iron work preserves a mixed selection and rejects a stale Iron assignment',()=>seeded(()=>{
 const {g,h,men}=company(false),patrol=men[18],civilian=g.spawnUnit('worker',h.x+12,h.z+9,0);
 delete civilian.maturesAt;
 g.tribe(0).age=1;
 assert.equal(order(g,[patrol.id],'patrol').accepted,true);
 civilian.job='iron';civilian.jobLock=true;civilian.nextManualJob='wood';civilian.standingGuard=true;
 const duty=dutyOf(g,patrol);
 const result=applyEngineCommand(g,{kind:'assign-job',job:'iron'},{selectedUnitIds:[patrol.id,civilian.id]});
 assert.equal(result.accepted,false,'the old Iron lock must not report the new order as accepted');
 assert.match(result.reason,/Iron Age/i);
 assert.equal(civilian.nextManualJob,'wood');
 assert.equal(civilian.standingGuard,true);
 assert.deepEqual(dutyOf(g,patrol),duty);
 assert.equal(patrol.reserve,undefined);
}));

test('blocked Drill preserves the patrol before Bronze and without a food surplus',()=>seeded(()=>{
 for(const [age,reason] of [[0,/Bronze Age/i],[1,/food surplus/i]]){
  const {g,men}=company(false),patrol=men[0],tribe=g.tribe(0);
  tribe.age=age;tribe.food=0;tribe.foodLots={};
  assert.equal(order(g,[patrol.id],'patrol').accepted,true);
  const duty=dutyOf(g,patrol);
  const result=applyEngineCommand(g,{kind:'assign-job',job:'drill'},{selectedUnitIds:[patrol.id]});
  assert.equal(result.accepted,false);assert.match(result.reason,reason);
  assert.deepEqual(dutyOf(g,patrol),duty);
  assert.equal(patrol.drill,undefined);assert.equal(patrol.reserve,undefined);
 }
}));

test('Iron work respects a tracked method before and after it works',()=>seeded(()=>{
 const {g,men}=company(false),patrol=men[0],selection={selectedUnitIds:[patrol.id]};
 g.state.methods={version:1,teams:{0:{}},problems:[],bounties:[]};
 const bloomery=ensureMethodRecord(g,0,'metal.ironSmelting');
 g.tribe(0).age=3;
 assert.equal(order(g,[patrol.id],'patrol').accepted,true);
 const blocked=applyEngineCommand(g,{kind:'assign-job',job:'iron'},selection);
 assert.equal(blocked.accepted,false);assert.match(blocked.reason,/iron bloomery/i);
 assert.equal(dutyOf(g,patrol)?.kind,'patrol');assert.equal(patrol.reserve,undefined);
 bloomery.stage='working';g.tribe(0).age=1;
 const allowed=applyEngineCommand(g,{kind:'assign-job',job:'iron'},selection);
 assert.equal(allowed.accepted,true,allowed.reason);
 assert.equal(patrol.job,'iron');assert.equal(patrol.jobLock,true);assert.ok(patrol.reserve);
}));
