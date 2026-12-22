import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {explorationAlerts,explorationStatus,dispatchExploration,explorationIssue,tickExplorationParties,explorationParties,frontierTarget,recallExploration,validExplorationPartyState,EXPLORATION_RULES} from '../src/game/explorationParties.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function fixture(){const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];
 g.state.buildings.push(Object.assign(g.makeBld('townhall',0,-60,0),{build:1}));
 for(let i=0;i<9;i++)g.spawnUnit('worker',6+i,-58,0);Object.assign(g.tribe(0),{food:400});g.state.forage=[];g.state.wildlife=[];return g;}
const ids=(g,n)=>g.state.units.filter(u=>u.team===0&&u.type==='worker').slice(0,n).map(u=>u.id);
const send=(g,o={})=>{const r=dispatchExploration(g,{mode:'land',members:ids(g,3),provisions:70,...o});assert.equal(r.accepted,true,r.reason);return explorationParties(g)[0];};
const run=(g,s)=>{for(let i=0;i<s;i++){g.state.time+=1;tickExplorationParties(g,1);}};
const day=g=>{g.clockState=()=>({period:'Morning'});g.state.weather='clear';};
test('party leaves the world, stays out while carrying supplies, and will not turn home early',()=>{
 const g=fixture();day(g);const n=g.state.units.length,p=send(g);assert.equal(g.state.units.length,n-3);
 run(g,120);assert.equal(p.phase,'out');assert.ok(Math.hypot(p.x-p.hx,p.z-p.hz)>20,'moved away');assert.ok(p.provisions>0);assert.ok(p.revealed>0);});
test('forages berries when food runs low instead of starving',()=>{
 const g=fixture();day(g);const p=send(g,{provisions:3});
 g.state.forage=[{id:9001,x:p.x,z:p.z,amount:200,kind:'food'}];
 run(g,60);assert.ok(p.foraged.berries>0,'berries gathered');assert.equal(p.lost,0);});
test('builds camp on land at night and strikes it in the morning',()=>{
 const g=fixture();g.clockState=()=>({period:'Night'});g.state.weather='clear';const p=send(g);
 run(g,EXPLORATION_RULES.campBuildSeconds+2);assert.ok(p.camp&&p.campsMade===1);assert.equal(p.camp.aboard,false);
 const at={x:p.x,z:p.z};run(g,10);assert.deepEqual({x:p.x,z:p.z},at,'camped parties stay put');
 day(g);run(g,2);assert.equal(p.camp,undefined);});
test('starves only when nothing can be foraged; hunger reports deaths',()=>{
 const g=fixture();day(g);g.waterAt=()=>-1e3;const p=send(g,{provisions:1});run(g,400);
 assert.ok(p.lost>0||p.phase==='returning'||explorationParties(g).length===0);});
test('frontier scoring prefers tracing a coastline over nearer inland fog and finds big unseen blocks over pockets',()=>{
 const n=96,size=960,cell=size/n,half=size/2;
 const terrain=(x,z)=>x<0?'land':'water';
 const seen=(ix,iz)=>{const x=-half+(ix+.5)*cell,z=-half+(iz+.5)*cell;return Math.abs(z)<40;};
 const from={x:-30,z:30};
 const t=frontierTarget({n,size,seen,terrain},from,'land');
 assert.ok(t&&t.kind==='coast'&&Math.abs(t.x)<20,`coast target, got ${JSON.stringify(t)}`);
 const sea=(x)=>'water';const pocket=(ix,iz)=>{const x=-half+(ix+.5)*cell,z=-half+(iz+.5)*cell;return !(Math.hypot(x-60,z)<20)&&!(x>150);};
 const t2=frontierTarget({n,size,seen:pocket,terrain:sea},{x:50,z:0},'sea');
 assert.ok(t2&&t2.x>150,`prefers big fog block over small pocket, got ${JSON.stringify(t2)}`);});
test('returns when recalled, restores crew and reports',()=>{
 const g=fixture();day(g);const food=g.tribe(0).food,n=g.state.units.length,p=send(g,{provisions:30});
 run(g,50);recallExploration(g,p.id);let k=0;while(explorationParties(g).length&&k++<2000)run(g,1);
 assert.equal(explorationParties(g).length,0);assert.equal(g.state.units.length,n);
 assert.ok(g.state.lifeHistory.some(e=>/are home/.test(e.text)));});
test('validation and old saves',()=>{const g=fixture();day(g);assert.equal(validExplorationPartyState(g.state),true);send(g);
 assert.equal(validExplorationPartyState(g.state),true);const g2=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(explorationParties(g2).length,1);
 const copy=JSON.parse(JSON.stringify(g.state));copy.explorationParties[0].members=[];assert.equal(validExplorationPartyState(copy),false);
 const order=dispatchExploration(g,{mode:'sea',members:ids(g,2),provisions:20});
 assert.equal(order.accepted,true);assert.match(order.reason,/dock/);
 const voyage=g.state.playerSeaVoyages.find(v=>v.id===order.id);
 assert.equal(voyage.phase,'preparing');assert.match(voyage.status,/dock/);assert.equal(voyage.boat,undefined);});
test('low food never turns a party home: a persistent Recall-advised alert is raised and the player decides',()=>{
 const g=fixture();day(g);g.waterAt=()=>-1e3;const p=send(g,{provisions:6});run(g,80);
 assert.equal(p.phase,'out','still out despite low food');assert.match(p.alert||'',/food would not get them home/);
 assert.ok(explorationAlerts(g).some(a=>a.kind==='party'&&a.id===p.id));assert.match(explorationStatus(g,p),/Recall advised/);
 assert.ok(p.journal.some(t=>/Recall advised/.test(t)));
 run(g,40);assert.equal(p.phase,'out','alert persists, no automatic return');assert.ok(p.alert);
 recallExploration(g,p.id);run(g,2);assert.equal(p.phase,'returning');assert.equal(p.alert,undefined);});
test('armed explorers report raiders and evade until the player recalls them',()=>{
 const g=fixture();day(g);const p=send(g);for(const u of p.members)u.hp=u.maxHp*.3;run(g,5);
 assert.equal(p.phase,'out');assert.match(p.alert||'',/hurt/);
 for(const u of p.members)u.hp=u.maxHp;p.weapons={kind:'spears',n:3};const r=g.spawnUnit('spearman',p.x+5,p.z,3);r.hp=50;run(g,R10());
 assert.equal(p.phase,'out');assert.ok(p.journal.some(line=>line.includes('evading raiders')));
 assert.equal(p.members.length,3);assert.equal(recallExploration(g,p.id),true);run(g,1);assert.equal(p.phase,'returning');});
function R10(){return EXPLORATION_RULES.raidCheckSeconds+1;}
