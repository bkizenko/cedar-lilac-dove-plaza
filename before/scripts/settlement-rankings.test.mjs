import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {receiveFood} from '../src/game/pantry.ts';
import {settlementRankingSnapshot,rankSettlementRows,rankInternationalCivicWorks,rankInternationalEvidence} from '../src/game/settlementRankings.ts';
import {ownPrestigeView,observedPrestigeView} from '../src/game/prestigeScore.ts';
import {beginSettlementDemographics,observeSettlementDemographics,recordSettlementBirth} from '../src/game/settlementDemographics.ts';
import {SettlementRankings} from '../src/ui/SettlementRankings.tsx';

function fixture(){
 const g=new Game();g.reset(11,14,{size:1040,layout:'pangaea'});g.enterIsland();
 g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.state,{units:[],buildings:[],time:60,weather:'clear'});
 const a=g.makeBld('townhall',0,0,0),b=g.makeBld('townhall',120,0,0),rival=g.makeBld('townhall',-120,0,1);
 const house=g.makeBld('house',8,0,0),unfinished=g.makeBld('house',130,0,0),lost=g.makeBld('house',40,0,0),remote=g.makeBld('house',300,0,0);
 unfinished.build=.5;lost.hp=0;
 g.state.buildings.push(a,b,rival,house,unfinished,lost,remote);
 const at=(x,home,team=0,type='worker')=>{const u=g.spawnUnit(type,x,15,team);u.x=x;u.z=15;u.homeHall=home;return u;};
 const worker=at(5,b.id),child=at(60,b.id),soldier=at(125,a.id,0,'spearman'),travel=at(300,a.id),away=at(-115,b.id);
 child.maturesAt=1000;child.hp=child.maxHp/2;worker.job='food';worker.order='gather';
 soldier.sickUntil=1000;
 at(9,rival.id,1);at(8,a.id,0,'leader');
 receiveFood(g,0,12,'provisions','receipt',a);
 a.townResourceFlow={team:0,woodIn:7,stoneIn:0,woodOut:99,stoneOut:30};
 g.state.time=240;
 return {g,a,b,worker,child,soldier,travel,away};
}

test('rankings count actual unique presence, never distant assignments or foreign buildings',()=>{
 const {g,a,b,away}=fixture(),before=JSON.stringify(g.state),snapshot=settlementRankingSnapshot(g);
 const [left,right]=snapshot.rows;
 assert.equal(left.id,a.id);assert.equal(right.id,b.id);
 assert.deepEqual([left.assigned,right.assigned],[2,3]);
 assert.deepEqual([left.values.present,right.values.present],[2,1],'ties between overlapping halls go to the lower ID');
 assert.equal(snapshot.outside,2);assert.equal(snapshot.unassigned,0);
 assert.equal(left.values.children,1);assert.equal(left.values.healthy,1.5);assert.equal(right.values.healthy,0);
 assert.equal(left.values.workers,1);assert.equal(left.values.foodWorkers,1);
 assert.deepEqual([left.values.buildings,right.values.buildings],[2,1],'incomplete, destroyed, distant and foreign buildings excluded');
 assert.equal(left.values.logs,7,'actual inflow only, not outflow or stock');assert.equal(left.values.stone,0);
 assert.equal(right.values.logs,null);
 assert.equal(left.values.food,4);assert.ok(left.values.foodBalance<4);assert.equal(right.values.food,null);
 assert.equal(left.values.births,null);assert.equal(left.values.deaths,null);
 assert.equal(JSON.stringify(g.state),before,'read-only');
 away.homeHall=undefined;
 assert.equal(settlementRankingSnapshot(g).unassigned,1);
});
test('rankings preserve recorded values through strict native save and load, and do not create stock',()=>{
 const {g}=fixture(),before=settlementRankingSnapshot(g),restored=decodeGame(encodeGame(g));
 assert.deepEqual(settlementRankingSnapshot(restored),before);
 assert.equal(restored.tribe(0).wood,g.tribe(0).wood);assert.equal(restored.tribe(0).food,g.tribe(0).food);
});
test('sort measured zero above unknown, preserve ties deterministically, and handle negative food balance',()=>{
 const {g,a,b}=fixture();
 const {rows}=settlementRankingSnapshot(g,new Map([[a.id,{completedYears:2,birthsPerYear:3,deathsPerYear:0}],[b.id,{completedYears:1,birthsPerYear:3,deathsPerYear:1}]]));
 const left=rows[0],right=rows[1],unknown={...right,id:b.id+1,values:{...right.values,births:null,deaths:null,foodBalance:null}};
 const list=[unknown,right,left];
 assert.deepEqual(rankSettlementRows(list,'births').map(r=>[r.id,r.rank]),[[a.id,1],[b.id,1],[unknown.id,null]]);
 assert.deepEqual(rankSettlementRows(list,'deaths').map(r=>[r.id,r.rank]),[[a.id,1],[b.id,2],[unknown.id,null]]);
 assert.deepEqual(rankSettlementRows(list,'stone').map(r=>[r.id,r.rank]),[[a.id,1],[b.id,null],[unknown.id,null]]);
 left.values.foodBalance=-9;right.values.foodBalance=-1;
 assert.deepEqual(rankSettlementRows(list,'foodBalance').map(r=>[r.id,r.rank]),[[b.id,1],[a.id,2],[unknown.id,null]]);
 assert.equal(list[0].id,unknown.id,'caller array is not reordered');
});
const extra={territoryMeasuredAt:null,territoryUpdating:false};
test('international ranking uses the same dated civic component, not incomparable totals; unknown data stays private',()=>{
 const owner={...ownPrestigeView(0,{healthyPopulation:20,foodSecurity:8,demonstratedPractices:[],usefulTrade:0,civicWorks:10}),...extra};
 const observed=(subject,value,name)=>({...observedPrestigeView(0,subject,100,[{observer:0,subject,observedAt:90,components:{civicWorks:value}}]),...extra,communityName:name});
 const unknown={...observedPrestigeView(0,3,100,[]),...extra,communityName:'SECRET',total:998877,knownSubtotal:999999};
 const partial={...observedPrestigeView(0,4,100,[{observer:0,subject:4,observedAt:90,components:{foodSecurity:1000}}]),...extra,communityName:'Trade contact'};
 const rivals=[unknown,observed(1,20,'First'),observed(2,0,'Measured zero'),partial];
 const results=rankInternationalCivicWorks(owner,rivals),before=JSON.stringify(rivals);
 assert.deepEqual(results.map(r=>[r.id,r.rank]),[[1,1],[0,2],[2,3],[3,null],[4,null]]);
 assert.equal(results[0].observedAt,90);assert.equal(results[2].value,0);
 assert.equal(results[3].name,'Unknown community');assert.equal(results[3].knownSubtotal,null);assert.doesNotMatch(JSON.stringify(results),/SECRET|998877|999999/);
 assert.equal(JSON.stringify(rivals),before);
});
test('open presentation separates nearby and assigned counts, receipt metrics, and unknown births',()=>{
 const {g}=fixture();
 const html=renderToStaticMarkup(h(SettlementRankings,{game:g,onFocus(){}}));
 assert.match(html,/Settlement rankings/);assert.match(html,/Rank by/);
 assert.match(html,/2 nearby · 2 assigned/);assert.match(html,/1 nearby · 3 assigned/);
 assert.match(html,/Births \/ year/);assert.match(html,/Not measured/);assert.match(html,/not independent town stocks/);
});

test('actual recorded hall events feed standings after a complete observed year and survive reload',()=>{
 const {g,a,b}=fixture();
 g.state.time=0;g.state.yearLength=600;
 beginSettlementDemographics(g);
 const newborn=g.spawnUnit('worker',a.x,a.z,0);newborn.homeHall=a.id;
 newborn.maturesAt=1800;recordSettlementBirth(g,newborn);
 for(let i=0;i<600;i++){const before=g.state.time;g.state.time++;observeSettlementDemographics(g,before);}
 const snap=settlementRankingSnapshot(g);
 assert.deepEqual(rankSettlementRows(snap.rows,'births').map(r=>[r.id,r.value,r.rank]),[[a.id,1,1],[b.id,0,2]]);
 assert.ok(snap.rows.every(r=>r.demographicYears===1&&r.values.deaths===0));
 const restored=decodeGame(encodeGame(g));
 assert.deepEqual(settlementRankingSnapshot(restored).rows.map(r=>[r.id,r.values.births,r.values.deaths,r.demographicYears]),snap.rows.map(r=>[r.id,r.values.births,r.values.deaths,r.demographicYears]));
});
test('international category selection ranks only evidence for that category',()=>{
 const own={...ownPrestigeView(0,{healthyPopulation:20,foodSecurity:8,demonstratedPractices:[],usefulTrade:3,civicWorks:10}),...extra};
 const view=(id,components)=>({...observedPrestigeView(0,id,100,[{observer:0,subject:id,observedAt:90,components}]),...extra});
 const rivals=[view(1,{civicWorks:20}),view(2,{healthyPopulation:40})];
 assert.deepEqual(rankInternationalEvidence(own,rivals,'healthyPopulation').map(r=>[r.id,r.rank]),[[2,1],[0,2],[1,null]]);
 assert.deepEqual(rankInternationalEvidence(own,rivals,'usefulTrade').map(r=>[r.id,r.rank]),[[0,1],[1,null],[2,null]]);
});
