// What warriors are sent to do at a town, and how the town falls: one small real-step war per goal, for the player and for a rival.
import test from 'node:test';
import assert from 'node:assert/strict';
import {warField} from './war-path.mjs';
import {answerEncounter} from '../src/game/encounters.ts';
import {mulberry32} from '../src/game/rng.ts';
import {sendAtTown,townWarModel,townNeeds,townBlow,tickTownNews,townNews} from '../src/game/townWar.ts';
import {campModel,tickCampClearing} from '../src/game/raiderCampAttack.ts';
import {goalMayStrike} from '../src/game/townGoal.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {isBurning,flammability} from '../src/game/forces/fire.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
const seeded=fn=>{const old=Math.random;Math.random=mulberry32(5);try{return fn();}finally{Math.random=old;}};
const near=(g,t,h,r=55)=>g.state.units.filter(u=>u.team===t&&u.hp>0&&!u.prisoner&&Math.hypot(u.x-h.x,u.z-h.z)<=r);
/** A host already on the field, 45 m from the town. */
function siege(from,to,goal,{host=16,guard=3,folk=8}={}){
 const {g,hall}=warField({from,to,host,guard,folk});g.state.autoWorkEnabled=false;g.vision.fill(2);if(from===0)g.makeHostile(to);else if(to===0)g.makeHostile(from);else declareSocietyHostility(g,from,to);
 for(const u of g.state.units)delete u.maturesAt;g.step(1/3);const army=g.state.units.filter(u=>u.team===from&&u.type==='spearman'&&u.militia);army.forEach((u,i)=>{u.x=hall.x+(from===0||to!==0?-45:45)-(i%4)*2;u.z=hall.z+Math.floor(i/4)*2-3;u.y=4;});
 if(from===0){const r=applyEngineCommand(g,{kind:'attack-town',unitIds:army.map(u=>u.id),hallId:hall.id,goal});assert.equal(r.accepted,true,r.reason);}
 else for(const u of army){g.interruptMission(u);u.townGoal=goal;u.pillage=to;u.returnAfterCombat=true;u.order='attackmove';u.tx=hall.x;u.tz=hall.z;u.attackDestination={x:hall.x,z:hall.z};}
 tickTownNews(g);const folkIds=g.state.units.filter(u=>u.team===to&&u.type==='worker').map(u=>u.id);
 const stat={fires:new Set(),burnt:new Set()};const run=(s,stop)=>{for(let i=0;i<s*3;i++){if(g.state.encounter)answerEncounter(g,'observe');g.state.paused=false;g.step(1/3);for(const f of g.state.fires?.burning??[])stat.fires.add(f.bid);if(stop?.())return true;}return false;};
 return{g,hall,army,run,stat,folkIds,houses:g.state.buildings.filter(b=>b.team===to&&b.type==='house')};
}
test('what each goal may strike',()=>{
 assert.equal(goalMayStrike('conquer','house'),false);assert.equal(goalMayStrike('conquer','gate'),true);assert.equal(goalMayStrike('raid','warehouse'),true);assert.equal(goalMayStrike('raid','townhall'),false);assert.equal(goalMayStrike('prisoners','warehouse'),false);assert.equal(goalMayStrike('burn','house'),true);assert.equal(goalMayStrike(undefined,'house'),true);
});
for(const from of [0,1])test(`burn (${from?'rival':'player'}): thatch and timber are set alight, stone is not`,()=>seeded(()=>{
 const w=siege(from,2,'burn'),{g,hall}=w;assert.ok(w.run(150,()=>w.stat.fires.size>=2),`${w.stat.fires.size} fires`);
 const u=w.army.find(u=>u.hp>0);u.townGoal='burn';const wall=g.makeBld('stonewall',hall.x+5,hall.z-9,2);wall.build=1;assert.equal(flammability(wall),0);assert.equal(townBlow(g,u,wall),1);assert.equal(isBurning(g,wall.id),false);
 validateGameSave(gameSnapshot(g));
}));
for(const from of [0,1])test(`conquer (${from?'rival':'player'}): nothing is burnt and the hall is held`,()=>seeded(()=>{
 const w=siege(from,2,'conquer'),{g,hall}=w;const ok=w.run(260,()=>g.state.buildings.find(b=>b.id===hall.id).team===from||townWarModel(g).offers.length>0||(g.state.occupations??[]).some(o=>o.hallId===hall.id&&o.phase==='held'));
 assert.ok(ok,townNeeds(g,hall,from));assert.equal(w.stat.fires.size,0);assert.ok(w.houses.every(h=>g.state.buildings.find(b=>b.id===h.id).hp>0));
}));
test('raid: the stores are broken open and the homes stand',()=>seeded(()=>{
 const w=siege(0,2,'raid'),{g}=w;assert.ok(w.run(200,()=>g.state.units.some(u=>u.team===0&&u.carry>0&&/pillaged|goods|stores/i.test(u.workReason??''))),'somebody carries goods home');
 assert.equal(w.stat.fires.size,0);assert.ok(w.houses.every(h=>g.state.buildings.find(b=>b.id===h.id).hp>0));
}));
for(const from of [0,1])test(`prisoners (${from?'rival':'player'}): people are led away alive`,()=>seeded(()=>{
 const w=siege(from,2,'prisoners'),{g}=w,held=()=>g.state.units.filter(u=>u.prisoner?.captorTeam===from&&u.hp>0).length;assert.ok(w.run(220,()=>held()>=2),`${held()} held`);
 assert.equal(w.stat.fires.size,0);assert.ok(w.houses.every(h=>g.state.buildings.find(b=>b.id===h.id).hp>0));
}));
test('a beaten town offers the player its surrender, and each answer does what it says',()=>{
 for(const answer of ['annex','puppet','loot','raze','captives'])seeded(()=>{
  const w=siege(0,2,'conquer',{host:20,guard:2,folk:6}),{g,hall}=w;assert.ok(w.run(260,()=>townWarModel(g).offers.length>0),townNeeds(g,hall,0));
  const o=townWarModel(g).offers[0];assert.ok(o.town&&o.why.length>8);
  const r=applyEngineCommand(g,answer==='annex'?{kind:'accept-conquest',frontId:o.frontId,choice:'annex',people:'integrate'}:{kind:'accept-capitulation',frontId:o.frontId,outcome:answer});assert.equal(r.accepted,true,`${answer}: ${r.reason}`);
  if(answer==='annex'){/* nobody may stand at the hall yet: the nearest walk there and then it is taken */assert.ok(w.run(90,()=>g.state.buildings.find(b=>b.id===hall.id).team===0),'the fighters go and take it');assert.equal(g.state.buildings.find(b=>b.id===hall.id).team,0);tickTownNews(g);assert.equal(townNews(g).at(-1)?.kind,'taken');}
  if(answer==='raze')assert.ok(w.run(90,()=>w.stat.fires.size>0),'the torches come out');
  if(answer==='captives')assert.ok(w.run(120,()=>g.state.units.some(u=>u.prisoner?.captorTeam===0)),'people are taken');
  if(answer==='puppet'){const d=g.state.dominations.list.at(-1);assert.equal(d.terms,'puppet');assert.ok(d.garrisonIds.length>=2&&d.garrisonIds.length<12);assert.ok(w.run(60,()=>near(g,0,hall).length<=d.garrisonIds.length+1),'the rest go home');}
  if(answer==='annex')assert.ok(near(g,0,hall).filter(u=>u.standingGuard).length>=2,'a garrison stays');
  if(answer==='loot')assert.ok(g.state.units.some(u=>u.team===0&&u.carry>0));
 });
});
test('the player\'s beaten town asks what to do; laying down arms loses it and says so',()=>seeded(()=>{
 const w=siege(1,0,'conquer',{host:22,guard:2,folk:6}),{g,hall}=w;assert.ok(w.run(260,()=>!!townWarModel(g).beaten),JSON.stringify(g.state.capitulation?.fronts.at(-1)));
 const b=townWarModel(g).beaten;assert.equal(applyEngineCommand(g,{kind:'answer-defeat',frontId:b.frontId,answer:'fight'}).accepted,true);assert.equal(townWarModel(g).beaten,undefined);
 const f=g.state.capitulation.fronts.find(f=>f.id===b.frontId);f.fightUntil=0;assert.ok(w.run(60,()=>!!townWarModel(g).beaten));
 assert.equal(applyEngineCommand(g,{kind:'answer-defeat',frontId:b.frontId,answer:'yield'}).accepted,true);assert.equal(f.phase,'accepted');assert.ok(near(g,1,hall).length>0);validateGameSave(gameSnapshot(g));
}));
test('the town says what is still needed',()=>seeded(()=>{
 const w=siege(0,2,'conquer',{guard:3});w.run(1);const t=townNeeds(w.g,w.hall,0);assert.match(t,/^(Beat|Bring|Hold)/);assert.ok(t.length<60);
}));
test('a raider camp: counted, attacked with the number asked for, broken, its plunder carried home; rivals clear one too',()=>{
 for(const team of [0,1])seeded(()=>{
  const {g}=warField({from:team,to:2,host:14,guard:0,folk:0});g.state.autoWorkEnabled=false;for(const u of g.state.units)delete u.maturesAt;if(g.state.encounter)answerEncounter(g,'observe');const home=g.campOf(team);
  const camp=g.makeBld('hut',home.x,home.z+80,3);camp.build=1;camp.hp=camp.maxHp;camp.raiderCamp=true;g.state.buildings.push(camp);g.state.walkDirty=true;Object.assign(g.tribe(3),{alive:true,hostile:true,wood:60,stone:24,food:0});
  for(let i=0;i<4;i++){const u=g.spawnUnit('spearman',camp.x+4+i,camp.z+4,3);u.homeCamp=camp.id;u.order='hold';u.workReason='Watching paths near the raider camp';}
  if(team===0){g.vision.fill(2);const m=campModel(g,camp.id);assert.equal(m.seen,4);assert.ok(m.ready>=10&&m.suggest>=4&&m.suggest<=m.ready);const r=applyEngineCommand(g,{kind:'clear-camp',campId:camp.id,count:9});assert.equal(r.accepted,true,r.reason);assert.equal(g.state.units.filter(u=>u.assault?.home).length,9);}
  else{tickCampClearing(g);assert.ok(g.state.units.filter(u=>u.team===1&&u.assault?.home).length>=4,'the rival sends a party');}
  validateGameSave(gameSnapshot(g));const wood=g.tribe(team).wood;let carried=0;
  for(let i=0;i<3*240;i++){if(g.state.encounter)answerEncounter(g,'observe');g.state.paused=false;g.step(1/3);carried=Math.max(carried,g.state.units.filter(u=>u.team===team&&u.carry>0).length);if(!g.state.buildings.some(b=>b.id===camp.id&&b.hp>0)&&carried>0&&i>300)break;}
  assert.ok(!g.state.buildings.some(b=>b.id===camp.id&&b.hp>0),'camp broken');assert.ok(carried>0,'plunder is carried');assert.ok(!g.state.units.some(u=>u.homeCamp===camp.id),'nobody raids from it again');void wood;
 });
});
test('nobody under arms: Attack on a raider camp calls people up, they arm themselves and go',()=>{
 const {g}=warField({from:0,to:2,host:0,guard:0,folk:0});g.state.autoWorkEnabled=false;const h=g.campOf(0);for(const u of g.state.units.filter(u=>u.team===0)){u.hp=u.type==='leader'?u.hp:0;}
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'),men=Array.from({length:6},(_,i)=>{const u=g.spawnUnit('worker',hall.x+5+i,hall.z+9,0);delete u.maturesAt;return u;});
 const camp=g.makeBld('hut',hall.x+10,hall.z+80,3);Object.assign(camp,{raiderCamp:true,build:1,hp:camp.maxHp});g.state.buildings.push(camp);g.vision.fill(2);g.rebuildWalk();
 const t=g.tribe(0);t.spears=t.bows=t.blades=0;for(const k of ['bronzeBlade','ironBlade','steelBlade'])if(t.items)t.items[k]=0;
 let m=campModel(g,camp.id);assert.equal(m.ready,0);if(m.able===0)assert.equal(applyEngineCommand(g,{kind:'clear-camp',campId:camp.id,count:4}).accepted,false);
 t.spears=6;m=campModel(g,camp.id);assert.ok(m.able>=4,`able ${m.able}`);const r=applyEngineCommand(g,{kind:'clear-camp',campId:camp.id,count:4});assert.equal(r.accepted,true,r.reason);
 let went=0;for(let i=0;i<300;i++){g.step(1/3);went=Math.max(went,men.filter(u=>u.assault).length);if(went>=4)break;}assert.ok(went>=3,`${went} went`);assert.equal(camp.campCall,undefined);
});
