import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {buildField,plainField,beginFight,rosterOf} from '../src/game/battleField.ts';
import {commandersState,commanderOf,awardCommanderXp,promotionChoices,promoteCommander,auraOver,validCommanders} from '../src/game/commanders.ts';
import {tickCompanies,rulerChoice,COMPANY} from '../src/game/company/life.ts';
import {packUp,unfold,allPacked,isPacked} from '../src/game/company/pack.ts';
import {formationOf,assignCompanies} from '../src/game/combatDoctrine.ts';
import {nerveOf,breakAndRun} from '../src/game/battle.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';

const field=(skill=2,count=1,enemy='still')=>{const s=plainField();s.enemy=enemy;for(const a of s.armies){a.skill=skill;a.groups=a.groups.filter(g=>g.type!=='lightHorse');for(const g of a.groups)g.count*=count;}const g=buildField(s);return{g,s,mine:rosterOf(g).mine,theirs:rosterOf(g).theirs};};
const run=(g,seconds,each)=>{for(let t=0;t<seconds;t+=.1){g.step(.1);each?.();}};
const mean=l=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

test('every company of either side stands under one of its own, and companies stay together',()=>{
 const {g,mine,theirs}=field(2,2);
 for(const army of [mine,theirs]){
  const heads=new Set(army.map(u=>commanderOf(g,u.id)));assert.ok(!heads.has(undefined),'nobody is without a leader');assert.equal(heads.size,2);
  for(const c of heads){assert.ok(army.some(u=>u.id===c.unitId));assert.ok(c.memberIds.length<48);}
 }
 const before=new Map(mine.map(u=>[u.id,commanderOf(g,u.id).id])),slots=assignCompanies(g,mine,-75,20,'line',true);assert.equal(slots.length,mine.length);
 for(const u of mine){const mates=formationOf(g,u).memberIds;assert.ok(mates.every(id=>before.get(id)===before.get(u.id)),'a company is never split between two lines');}
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('raiders come under a chief as well, and the save still opens',()=>{
 for(const place of ['land','boat']){const s=plainField();s.place=place;const g=buildField(s),r=rosterOf(g);assert.ok(r.theirs.every(u=>commanderOf(g,u.id)),place);assert.ok(r.mine.every(u=>commanderOf(g,u.id)),place);assert.equal(validCommanders(g.state),true);}
});

test('a leader gives heart and step to those near; the death shakes them, and one of them takes up the standard',()=>{
 const {g,mine}=field(3);run(g,6);const c=commanderOf(g,mine[0].id),lead=mine.find(u=>u.id===c.unitId),others=mine.filter(u=>u!==lead);
 assert.ok(auraOver(g,others[0]).pace>0);const learnt=[...c.promotions],nerve=others.map(nerveOf);const cohesion=formationOf(g,others[0]).cohesion;
 g.applyCombatDamage(1,lead,1e6);if(lead.hp>0){lead.hp=0;}run(g,1.1);
 assert.equal(c.status,'fallen');assert.ok(!commanderOf(g,others[0].id),'for a while nobody leads');
 assert.ok(formationOf(g,others[0]).cohesion<cohesion,'the ranks waver');void nerve;
 run(g,COMPANY.headless+2);const next=commanderOf(g,others[0].id);assert.ok(next,'somebody has taken it up');
 assert.ok(others.some(u=>u.id===next.unitId));assert.deepEqual(next.promotions,learnt.slice(0,-1),'the last lesson went with the dead');
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('what a company did decides what it may learn; rulers choose for themselves, the player is asked',()=>{
 const {g,mine,theirs}=field(0),c=commanderOf(g,mine[0].id),r=commanderOf(g,theirs[0].id);
 c.deeds={shot:4,broke:2,held:.2};awardCommanderXp(g,c.id,45);assert.deepEqual(promotionChoices(c).slice(0,2).map(p=>p.id),['volley','terror']);assert.ok(promotionChoices(c).length<=3);
 r.deeds={held:6};awardCommanderXp(g,r.id,45);assert.ok(rulerChoice(g,r));run(g,1.5);
 assert.equal(r.promotionPoints,0);assert.equal(r.promotions.length,1);assert.equal(c.promotionPoints,1,'nobody chooses for the player');
 assert.equal(promoteCommander(g,c.id,'volley').accepted,true);assert.ok(auraOver(g,mine[1]).volley>0);
});

test('deeds are counted from what really happened: a stood fight, shots and drill, and nothing for standing about',()=>{
 const idle=field(2);run(idle.g,12);assert.equal(Object.keys(commanderOf(idle.g,idle.mine[0].id).deeds??{}).filter(k=>!['held','charged','shot','drilled'].includes(k)).length,0);
 const {g,s,mine}=field(2,1,'attack'),c=commanderOf(g,mine[0].id);c.deeds={};beginFight(g,s);run(g,45);
 assert.ok((c.deeds.shot??0)>0,'bows have shot '+JSON.stringify(c.deeds));assert.ok((c.deeds.held??0)+(c.deeds.charged??0)>0,JSON.stringify(c.deeds));
});

test('packed up it is one column that one order moves; unfolded it is a line that looks where it was told',()=>{
 const {g,mine}=field(5,2),r=packUp(g,[mine[0]].concat(mine.filter(u=>commanderOf(g,u.id)!==commanderOf(g,mine[0].id)).slice(0,1),mine.slice(1,6)));
 assert.equal(r.accepted,true,r.reason);assert.ok(allPacked(g,mine),'whole companies fall in, whoever was picked');
 run(g,26);const wide=()=>{const gr=formationOf(g,mine[0]),f=gr.facing,us=mine,m=mean(us);const across=us.map(u=>(u.x-m.x)*Math.cos(f)-(u.z-m.z)*Math.sin(f)),along=us.map(u=>(u.x-m.x)*Math.sin(f)+(u.z-m.z)*Math.cos(f));return{w:Math.max(...across)-Math.min(...across),d:Math.max(...along)-Math.min(...along)};};
 const col=wide();assert.ok(col.w<14&&col.d>28,`a column: ${JSON.stringify(col)}`);assert.equal(formationOf(g,mine[0]).kind,'column');
 g.clearSelect();for(const u of mine)g.selectEntity(u,true);const from=mean(mine);g.issueMove(-20,75);run(g,20);const to=mean(mine);
 assert.ok(Math.hypot(to.x-from.x,to.z-from.z)>18,'it marches');assert.ok(allPacked(g,mine)&&mine.every(u=>formationOf(g,u).kind==='column'),'and stays packed');
 const at={x:mean(mine).x+6,z:75},face=-Math.PI/2;assert.equal(unfold(g,mine,at,face).accepted,true);run(g,22);
 assert.ok(!mine.some(u=>isPacked(g,u)));const line=wide();assert.ok(line.w>line.d*1.6,`a line: ${JSON.stringify(line)}`);
 assert.ok(turn(formationOf(g,mine[0]).facing,face)<.05);const there=mine.filter(u=>turn(u.facing,face)<.2).length;assert.ok(there>mine.length*.8,`${there} of ${mine.length} look the way they were told`);
});

test('the drilled stand in line sooner than the untrained',()=>{
 const time=skill=>{const {g,mine}=field(skill);packUp(g,mine);run(g,24);const m=mean(mine);unfold(g,mine,{x:m.x+8,z:m.z},Math.PI/2);let t=0;while(t<60&&mine.filter(u=>u.order==='hold'||Math.hypot(u.tx-u.x,u.tz-u.z)<1.5).length<mine.length*.9){g.step(.1);t+=.1;}return t;};
 const green=time(0),old=time(5);assert.ok(old<green*.8,`drilled ${old.toFixed(1)} s, green ${green.toFixed(1)} s`);
});

test('a column that meets the enemy opens by itself',()=>{
 const {g,mine,theirs}=field(4);packUp(g,mine);run(g,16);assert.ok(allPacked(g,mine));
 const t=mean(theirs);g.clearSelect();for(const u of mine)g.selectEntity(u,true);g.issueMove(t.x,t.z,true);let opened=Infinity;
 run(g,45,()=>{if(opened===Infinity&&!mine.some(u=>isPacked(g,u)))opened=Math.min(...mine.flatMap(u=>theirs.map(f=>Math.hypot(u.x-f.x,u.z-f.z))));});
 assert.ok(opened>5&&opened<45,`opened ${opened} m off`);
});

test('the order itself: checked, and only for one\'s own',()=>{
 const {g,mine,theirs}=field(2),cmd={kind:'column',unitIds:mine.map(u=>u.id),action:'pack'};assert.equal(isEngineDispatchCommand(cmd),true);assert.equal(isEngineDispatchCommand({...cmd,action:'fly'}),false);assert.equal(isEngineDispatchCommand({...cmd,x:NaN}),false);
 assert.equal(applyEngineCommand(g,cmd).accepted,true);assert.equal(applyEngineCommand(g,{...cmd,unitIds:theirs.map(u=>u.id)}).accepted,false);
 assert.equal(applyEngineCommand(g,{...cmd,action:'unfold'}).accepted,false);assert.equal(applyEngineCommand(g,{...cmd,action:'unfold',x:-70,z:60,facing:1}).accepted,true);
});

test('a leader calls: who runs comes back, the company goes in together or stands firm, each with a wait; others judge for themselves',()=>{
 const {g,s,mine,theirs}=field(3),c=commanderOf(g,mine[0].id),lead=mine.find(u=>u.id===c.unitId),call=p=>applyEngineCommand(g,{kind:'power',commanderId:c.id,power:p});
 assert.equal(isEngineDispatchCommand({kind:'power',commanderId:c.id,power:'fly'}),false);assert.equal(call('rally').accepted,false,'nobody has lost heart');
 const shaky=mine.filter(u=>u!==lead).slice(0,5);for(const u of shaky)breakAndRun(g,u,'Outnumbered');assert.ok(shaky.every(u=>u.rout));assert.equal(call('rally').accepted,true);assert.ok(shaky.every(u=>!u.rout));assert.equal(call('rally').accepted,false,'not twice at once');
 assert.equal(call('charge').accepted,true);assert.ok(mine.filter(u=>u.order==='attackmove'||u.order==='attack').length>mine.length*.9);assert.ok(auraOver(g,mine[1]).charge>=.25);
 assert.equal(call('hold').accepted,true);assert.ok(mine.every(u=>u.order==='hold'));assert.equal(validCommanders(g.state),true);
 assert.equal(applyEngineCommand(g,{kind:'power',commanderId:commanderOf(g,theirs[0].id).id,power:'hold'}).accepted,false);
 const f=field(2,1,'attack');beginFight(f.g,f.s);const foe=commanderOf(f.g,f.theirs[0].id);run(f.g,60,()=>0);assert.ok(Object.keys(foe.ready??{}).length>0,'the other leader has called something');
});
