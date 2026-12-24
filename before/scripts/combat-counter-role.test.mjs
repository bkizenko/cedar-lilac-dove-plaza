import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {enableCombatDoctrine,combatMatchup,unitCombatRole} from '../src/game/combatDoctrine.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {playerRecruitAI} from '../src/game/playerRecruitment.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {matchupModel} from '../src/game/combatView.ts';

test('an actually trained early spear retains the spear counter before and after save, not a bare militia worker',()=>{
 const g=new Game();g.reset(4242,3);g.enterIsland();enableCombatDoctrine(g);const t=g.tribe(0);t.age=1;g.state.age=1;
 const home=g.campOf(0),b=g.makeBld('barracks',home.x+8,home.z+8,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;
 Object.assign(t,{food:400,foodLots:{provisions:150,berries:250},wood:400,stone:100,copper:40,iron:40});
 for(const u of g.state.units.filter(u=>u.team===0&&u.type==='worker'&&!u.maturesAt)){g.interruptMission(u);u.order='hold';u.jobLock=false;u.stationOnArrival=false;u.carry=0;}
 assert.equal(applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:b.id}).accepted,true);g.state.time+=2;g.updateTraining(.1);
 const u=g.state.units.find(u=>u.recruitingAt===b.id);assert.ok(u);
 for(let i=0;i<1000&&b.queue.length;i++){playerRecruitAI(g,u,.1);g.updateTraining(.1);g.state.time+=.1;}
 assert.equal(b.queue.length,0);assert.equal(u.type,'worker');assert.equal(u.militia,true);assert.equal(u.range,UNITS.spearman.range);assert.equal(unitCombatRole(u),'spear');
 const cav=g.spawnUnit('cavalry',home.x+5,home.z+10,1);declareSocietyHostility(g,0,1);
 assert.match(combatMatchup(g,u,cav).reasons.join(' '),/Spears against cavalry/);
 const bare=g.spawnUnit('worker',home.x,home.z,0);bare.militia=true;
 assert.equal(unitCombatRole(bare),'civilian');assert.equal(combatMatchup(g,bare,cav).reasons.some(r=>r.includes('Spears against cavalry')),false);
 const back=decodeGame(encodeGame(g));const soldier=back.state.units.find(v=>v.id===u.id),rider=back.state.units.find(v=>v.id===cav.id);
 assert.equal(unitCombatRole(soldier),'spear');assert.match(combatMatchup(back,soldier,rider).reasons.join(' '),/Spears against cavalry/);
});

test('regular troops can inspect the actual visible foe, but foreign, hidden, friendly or dead actors reveal no matchup',()=>{
 const g=new Game();g.reset(5151,3);g.enterIsland();enableCombatDoctrine(g);
 const mine=g.spawnUnit('spearman',10,10,0),rider=g.spawnUnit('cavalry',12,12,1),friend=g.spawnUnit('cavalry',13,13,0);
 declareSocietyHostility(g,0,1);g.vision.fill(2);assert.equal(!!mine.militia,false);
 assert.match(matchupModel(g,mine.id,rider.id).reasons.join(' '),/Spears against cavalry/);
 const hidden={multiplier:1,reasons:[]};assert.deepEqual(matchupModel(g,rider.id,mine.id),hidden);assert.deepEqual(matchupModel(g,mine.id,friend.id),hidden);
 g.vision.fill(1);assert.deepEqual(matchupModel(g,mine.id,rider.id),hidden,'explored is not visible');
 g.vision.fill(2);rider.hp=0;assert.deepEqual(matchupModel(g,mine.id,rider.id),hidden);
});
