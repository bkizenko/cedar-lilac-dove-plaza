// Society mind, pure core: standing from observed components only, gated goals, seeded temperament, agenda hysteresis, wall-ring geometry.
import test from 'node:test';import assert from 'node:assert/strict';
import {GOALS,MIND_RULES,mindTemperament,goalWeights,standing,satisfaction,goalStates,scoreProjects,reviewAgenda,buildReport,progressText} from '../src/game/mind/core.ts';
import {convexHull,ringCells,ringContiguity,pickGates,insideHull,offsetHull} from '../src/game/mind/ring.ts';
import {sanitizeMindState} from '../src/game/mind/state.ts';
import {ownPrestigeView,observedPrestigeView} from '../src/game/prestigeScore.ts';
import {temperament} from '../src/game/strategicDirector.ts';

const facts=(o={})=>({time:1000,yearSeconds:1800,pop:20,adults:14,foodSeconds:1200,warmth:1,beds:24,ringClosed:0,armed:1,towers:0,threat:0,fieldArea:4,fieldNeed:10,workplaces:3,age:1,own:{healthyPopulation:.3,demonstratedPractices:.2,usefulTrade:0,civicWorks:.1,defendedWarAims:0,foodSecurity:.4},halls:1,subjects:0,...o});
const own=ownPrestigeView(0,{healthyPopulation:20,foodSecurity:4,demonstratedPractices:['a','b'],usefulTrade:0,civicWorks:10});
const noStanding=standing(own,[]);
const proj=(id,goal,o={})=>({id,goal,title:id,progress:0,target:10,unit:'x',cost:{},gain:.5,feasible:true,reason:'r',acts:false,...o});

test('standing ranks only on components the other society was actually seen to have',()=>{
 const seen=observedPrestigeView(0,1,500,[{observer:0,subject:1,observedAt:400,components:{civicWorks:200}}]);
 const unseen=observedPrestigeView(0,2,500,[]);
 const s=standing(own,[{id:1,view:seen},{id:2,view:unseen}]);
 assert.equal(s.known,2);assert.equal(s.of,2,'the unseen society cannot be ranked against');assert.equal(s.rank,2);assert.equal(s.leader,1);
 assert.equal(s.gaps[0].component,'civicWorks');assert.ok(s.behind.civicWorks>0&&s.behind.civicWorks<=1);
 assert.equal(standing(own,[]).rank,1);
 const weaker=observedPrestigeView(0,1,500,[{observer:0,subject:1,observedAt:400,components:{civicWorks:1}}]);
 assert.equal(standing(own,[{id:1,view:weaker}]).rank,1);assert.equal(standing(own,[{id:1,view:weaker}]).gaps.length,0);
});
test('temperament is seeded, bounded, differs between societies, and keeps the director\'s two traits',()=>{
 const a=mindTemperament(7,1),b=mindTemperament(7,2);
 assert.deepEqual(a,mindTemperament(7,1));assert.notDeepEqual(a,b);
 for(const v of Object.values(a))assert.ok(v>=.2&&v<=.8);
 assert.equal(a.boldness,temperament(7,1).boldness);assert.equal(a.caution,temperament(7,1).caution);
 const w=goalWeights({boldness:.8,caution:.2,industry:.5,curiosity:.5,pride:.5}),c=goalWeights({boldness:.2,caution:.8,industry:.5,curiosity:.5,pride:.5});
 assert.ok(w.dominate>c.dominate&&c.secure>w.secure);
});
test('lower goals gate higher ones: a hungry people does not reach or dominate',()=>{
 const t=mindTemperament(1,1),hungry=goalStates(facts({foodSeconds:60}),t,noStanding),fed=goalStates(facts(),t,noStanding);
 const u=(gs,g)=>gs.find(x=>x.goal===g);
 assert.deepEqual(hungry.map(g=>g.goal),[...GOALS]);
 for(const g of ['secure','grow','produce','advance','reach','dominate'])assert.equal(u(hungry,g).urgency,0,g);
 assert.ok(u(hungry,'survive').urgency>u(fed,'survive').urgency);
 assert.match(u(hungry,'reach').why,/survive first/);
 assert.ok(u(fed,'secure').urgency>0&&u(fed,'produce').urgency>0);
 // satisfaction is monotone in its measure
 assert.ok(satisfaction(facts({ringClosed:1})).secure.value>satisfaction(facts({ringClosed:.3})).secure.value);
 assert.ok(satisfaction(facts({fieldArea:10})).produce.value>satisfaction(facts({fieldArea:2})).produce.value);
 // danger and a standing gap both sharpen the linked goal
 assert.ok(u(goalStates(facts({threat:1}),t,noStanding),'secure').urgency>u(fed,'secure').urgency);
 const behind={...noStanding,behind:{healthyPopulation:.5}};
 assert.ok(u(goalStates(facts(),t,behind),'grow').urgency>u(fed,'grow').urgency);
});
test('agenda: commits the top projects, holds them, finishes and drops by measure, switches only past the margin',()=>{
 const t=mindTemperament(3,1),goals=goalStates(facts(),t,noStanding);
 const P=[proj('enclose','secure'),proj('fields','produce'),proj('housing','grow'),proj('methods','advance'),proj('blocked','secure',{feasible:false,blocked:'no timber'})];
 const s0=scoreProjects(P,goals,3,1,1000);
 assert.equal(s0.find(p=>p.id==='blocked').score,0);
 const first=reviewAgenda([],s0,1000);
 assert.equal(first.agenda.length,MIND_RULES.agendaSize);assert.ok(first.changes.every(c=>c.kind==='start'));
 assert.ok(!first.agenda.some(c=>c.id==='blocked'));
 // a slightly better outsider does not displace a held commitment
 const out=P.find(p=>!first.agenda.some(c=>c.id===p.id)&&p.feasible),weak=first.agenda[first.agenda.length-1];
 const bump=s0.map(p=>p.id===out.id?{...p,score:weak.score+.05}:p);
 assert.deepEqual(reviewAgenda(first.agenda,bump,1000+MIND_RULES.minHoldSeconds+1).agenda.map(c=>c.id).sort(),first.agenda.map(c=>c.id).sort());
 // a clearly better one does, but not before the hold has run
 const big=s0.map(p=>p.id===out.id?{...p,score:weak.score+1}:p);
 assert.ok(!reviewAgenda(first.agenda,big,1010).agenda.some(c=>c.id===out.id),'held for minHoldSeconds');
 const sw=reviewAgenda(first.agenda,big,1000+MIND_RULES.minHoldSeconds+1);
 assert.ok(sw.agenda.some(c=>c.id===out.id));assert.ok(sw.changes.some(c=>c.kind==='switch'));
 // finished and infeasible commitments leave
 const done=s0.map(p=>p.id===first.agenda[0].id?{...p,progress:1}:p),fin=reviewAgenda(first.agenda,done,1020);
 assert.ok(fin.changes.some(c=>c.kind==='finish'&&c.id===first.agenda[0].id));assert.ok(!fin.agenda.some(c=>c.id===first.agenda[0].id));
 const gone=s0.map(p=>p.id===first.agenda[1].id?{...p,feasible:false,blocked:'no seed',score:0}:p);
 assert.ok(reviewAgenda(first.agenda,gone,1020).changes.some(c=>c.kind==='drop'&&c.why==='no seed'));
 // report: aim, progress text, one-line reasons
 const r=buildReport(1,t,noStanding,goals,s0,first.agenda,()=>'Them');
 assert.equal(r.projects.length,3);assert.ok(r.aim.length>5);assert.equal(r.waiting[0].blocked,'no timber');assert.match(r.standing,/No other people/);
 assert.equal(progressText({progress:.35,target:40,unit:'sections'}),'14 of 40 sections');assert.equal(progressText({progress:.35,target:100,unit:'%'}),'35%');
});
test('ring geometry: a closed, edge-joined loop round the footprints, with spaced gates',()=>{
 const pts=[{x:0,z:0},{x:12,z:3},{x:-9,z:7},{x:4,z:-11},{x:-6,z:-8},{x:15,z:14}];
 assert.ok(convexHull(pts).length>=4);
 const loop=ringCells(pts,7);
 assert.ok(loop.length>=16);assert.equal(ringContiguity(loop),1,'every section shares a full edge with the next, and the last with the first');
 assert.equal(new Set(loop.map(c=>`${c.x},${c.z}`)).size,loop.length,'no cell twice');
 for(const c of loop)assert.ok(c.x%4===0&&c.z%4===0);
 const hull=offsetHull(pts,2);
 for(const c of loop)assert.ok(!insideHull(hull,c),'the wall stands clear of the footprints');
 for(const p of pts)assert.ok(insideHull(offsetHull(pts,7.5),p));
 // a tiny town still gets a ring
 assert.equal(ringContiguity(ringCells([{x:0,z:0},{x:1,z:0}],7)),1);
 const traffic=loop.map((_,k)=>k===5?9:k===6?8:k===20?4:0),gates=pickGates(traffic,loop.map(()=>true),3,6);
 assert.equal(gates[0],5);assert.ok(!gates.includes(6),'a second gate is not put beside the first');assert.equal(gates[1],20);assert.equal(gates.length,3);
 assert.deepEqual(pickGates(traffic,loop.map((_,k)=>k!==5),1,6),[6]);
});
test('saved state: bad records are repaired or dropped, never thrown on',()=>{
 const s={mind:{version:1,teams:{'0':{agenda:[{id:'enclose',goal:'secure',since:1,score:.4},{id:5}],reviewAt:'x',ring:{cx:0,cz:0,cells:[{x:0,z:0,k:'w'},{x:4,z:0,k:'g'},{x:4,z:4,k:'n'},{x:0,z:4,k:'w'},{x:1,z:1,k:'?'}],started:true}},bad:7}}};
 sanitizeMindState(s);
 assert.equal(s.mind.teams['0'].agenda.length,1);assert.equal(s.mind.teams['0'].reviewAt,0);assert.equal(s.mind.teams['0'].ring.cells.length,4);assert.equal(s.mind.teams.bad,undefined);
 const junk={mind:'yes'};sanitizeMindState(junk);assert.equal(junk.mind,undefined);
 const none={};sanitizeMindState(none);assert.equal('mind' in none,false);
});
