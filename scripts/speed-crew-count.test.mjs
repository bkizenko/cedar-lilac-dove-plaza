import test from 'node:test';
import assert from 'node:assert/strict';
import {beginCrewCount,endCrewCount,searchesFromRoll,gatherersFromRoll,crewRoll,crewFromRoll,peopleByTeam,practiceBuilder,registerPracticeBuilderPicker} from '../src/game/practiceBuilderRegistry.ts';
// One count a step must say what counting everybody anew would say, for every people, while jobs are being handed out.
function crowd(n){let s=7;const roll=k=>(s=(Math.imul(s,1664525)+1013904223)>>>0)%k;const jobs=['wood','stone','food',null],orders=['gather','gather','idle','build'];
 const units=Array.from({length:n},(_,i)=>({id:i+1,team:roll(4),hp:roll(9)?10:0,type:roll(12)?'worker':'leader',militia:!roll(9),maturesAt:roll(6)?undefined:roll(2)?50:500,order:orders[roll(4)],job:jobs[roll(4)]}));
 return{g:{state:{units,time:100}},roll,jobs,orders};}
const brute=(g,u)=>{let adults=0,wood=0,stone=0;for(const p of g.state.units){if(p.team!==u.team||p.hp<=0||p.type!=='worker'||p.militia||p.maturesAt>g.state.time)continue;adults++;if(p===u||p.order!=='gather')continue;if(p.job==='wood')wood++;else if(p.job==='stone')stone++;}return{adults,wood,stone};};
test('the shared count equals a fresh count for each person while jobs change hands',()=>{
 const {g,roll,jobs,orders}=crowd(400);beginCrewCount(g);
 for(const u of g.state.units){const crew={worker:u,adults:0,wood:0,stone:0,counted:false};assert.equal(crewFromRoll(g,crew,u.team),true);
  const {adults,wood,stone}=crew;assert.deepEqual({adults,wood,stone},brute(g,u));
  if(roll(3)){u.order=orders[roll(4)];u.job=jobs[roll(4)];}}
 for(const team of [0,1,2,3])assert.equal(crewRoll(g,team).pop,g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader').length);
});
test('it ends with the step, notices new people, and picks one builder a people a step',()=>{
 const {g}=crowd(60);assert.equal(crewRoll(g,0),null);assert.equal(peopleByTeam(g),null);
 beginCrewCount(g);const before=crewRoll(g,1).pop;g.state.units.push({id:999,team:1,hp:10,type:'worker',order:'idle',job:null});assert.equal(crewRoll(g,1).pop,before+1);
 let asked=0;registerPracticeBuilderPicker((_g,_c,team)=>{asked++;return g.state.units.find(u=>u.team===team)??null;});
 for(let i=0;i<50;i++)for(const team of [0,1])assert.equal(practiceBuilder(g,undefined,team).team,team);assert.equal(asked,2);
 endCrewCount(g);assert.equal(crewRoll(g,0),null);practiceBuilder(g);assert.equal(asked,3,'outside a step it looks afresh');registerPracticeBuilderPicker(()=>null);
});
test('search parties are followed as people set out and come back',()=>{
 const {g,roll}=crowd(300),jobs=['food','hunt','wood','stone',undefined],orders=['explore','explore','idle'];for(const u of g.state.units){u.order=orders[roll(3)];u.searchJob=jobs[roll(5)];}
 beginCrewCount(g);
 for(const u of g.state.units){let adults=0,food=0,wood=0,stone=0;for(const p of g.state.units){if(p.team!==u.team||p.hp<=0)continue;if(p.type==='worker'&&!(p.maturesAt>g.state.time))adults++;if(p===u||p.order!=='explore')continue;if(p.searchJob==='food'||p.searchJob==='hunt')food++;else if(p.searchJob==='wood')wood++;else if(p.searchJob==='stone')stone++;}
  assert.deepEqual(searchesFromRoll(g,u),{adults,food,wood,stone});if(roll(2)){u.order=orders[roll(3)];u.searchJob=jobs[roll(5)];}}
 endCrewCount(g);assert.equal(searchesFromRoll(g,g.state.units[0]),null);
});
test('gatherers of every kind are followed as jobs change hands',()=>{
 const {g,roll}=crowd(300),jobs=['wood','stone','copper','iron','food',null],orders=['gather','gather','idle','build'];
 beginCrewCount(g);
 for(const u of g.state.units){let workers=0,notFood=0;const by={};for(const p of g.state.units){if(p.team!==u.team||p.hp<=0||p.type!=='worker'||p.maturesAt>g.state.time)continue;workers++;if(p===u||p.order!=='gather'||!p.job)continue;by[p.job]=(by[p.job]??0)+1;if(p.job!=='food')notFood++;}
  const r=gatherersFromRoll(g,u);assert.deepEqual([r.workers,r.notFood,...jobs.slice(0,5).map(j=>r.at(j))],[workers,notFood,...jobs.slice(0,5).map(j=>by[j]??0)]);if(roll(2)){u.order=orders[roll(4)];u.job=jobs[roll(6)];}}
 endCrewCount(g);
});
