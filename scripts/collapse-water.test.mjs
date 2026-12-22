import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {tickSurvival,SURVIVAL_RULES} from '../src/game/survivalNeeds.ts';
import {reportDeaths} from '../src/game/deathCause.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function setup(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.vision.fill(2);
 const adults=g.state.units.filter(u=>u.team===0&&u.type==='worker');
 for(const u of adults)Object.assign(u,{order:'idle',jobLock:true,job:'food'});
 g.tribe(0).survival.waterLiters=0;
 return {g,adults};
}
test('Water HUD command reaches the authoritative water executor',()=>{
 const {g,adults}=setup(),cmd={kind:'collect-water'};
 assert.ok(isEngineDispatchCommand(cmd));
 const r=applyEngineCommand(g,cmd);assert.ok(r.accepted,r.reason);assert.ok(adults.some(u=>u.waterWork));
});
test('full autonomy can borrow locked workers at zero water',()=>{
 const {g,adults}=setup();g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 tickSurvival(g,.1);assert.ok(adults.some(u=>u.waterWork));
});
test('fatal thirst is saved, counted once and shown after collapse',()=>{
 const {g,adults}=setup();const u=adults[0];u.hp=.00001;u.thirstSeconds=SURVIVAL_RULES.thirstGraceSeconds+1;
 tickSurvival(g,.5);assert.ok(u.hp<=0);
 reportDeaths(g);reportDeaths(g);assert.equal(g.state.villageLosses[0].count,1);
 g.state.units=g.state.units.filter(v=>v.hp>0);
 const restored=decodeGame(encodeGame(g));restored.state.units=[];restored.checkVictory();
 assert.match(restored.state.endReason,/Thirst 1/);assert.match(restored.state.endReason,/Collect water/);
});
test('a fully armed village releases a carrier in peacetime even with full food stores',async()=>{
 const {tickAutoDefence}=await import('../src/game/autoDefence.ts');
 const {g,adults}=setup();g.state.autoWorkEnabled=true;g.state.conflict='quiet';
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000}});
 for(const u of adults)Object.assign(u,{job:null,jobLock:false,type:'spearman',militia:true,selected:false,order:'hold'});
 tickAutoDefence(g);
 assert.ok(adults.some(u=>u.demobilizing));assert.ok(adults.some(u=>!u.demobilizing));
});

import {civicStanding,foodUnrestShare} from '../src/game/settlements/civicLife.ts';
test('older navigation can borrow a locked food worker for critical water, respecting move orders',()=>{
 const {g,adults}=setup();g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;
 delete g.state.worldOptions.flowFieldVersion;
 adults[0].order='move';
 tickSurvival(g,.1);
 assert.equal(adults[0].waterWork,undefined);
 assert.equal(adults.filter(u=>u.waterWork).length,1);
});
test('a short pantry without missed meals has limited political impact',()=>{
 assert.equal(foodUnrestShare(0,0),.2);
 assert.equal(foodUnrestShare(0,1),1);
 assert.equal(foodUnrestShare(600,1),0);
 assert.ok(foodUnrestShare(60,.5)>foodUnrestShare(60,0));
});
test('20 people and 18 beds identifies the missing beds and prioritizes hunger',()=>{
 const p=Array.from({length:20},()=>({hunger:0}));
 const fed=civicStanding(p,[],18,false,0,false);
 assert.match(fed.reasons[0],/2 more beds/);
 for(const u of p)u.hunger=100;
 const hungry=civicStanding(p,[],18,false,0,false);
 assert.match(hungry.reasons[0],/meal/);
 assert.ok(fed.contentment>hungry.contentment);
});
