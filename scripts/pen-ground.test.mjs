import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {siteBlocksRegrowth,sitePreparationSurvey} from '../src/game/sitePreparation.ts';
function fixture(){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of ['trees','forage','stones','fish','wildlife'])if(Array.isArray(g.state[k]))g.state[k].length=0;
 g.vision.fill(2);g.state.time=100;
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');
 const pen=g.makeBld('pen',w.x+14,w.z,0);g.state.buildings.push(pen);g.rebuildWalk();g.state.livestock=[];
 return {g,pen,w};
}
const tree=(g,x,z,amount)=>{const t={id:g.id(),kind:'tree',x,y:4,z,amount,maxAmt:40,regenT:0,scale:1,rich:1};g.state.trees.push(t);return t;};
test('placing a pen over a standing tree either refuses or queues the tree for site clearing (never ignores it)',()=>{
 const {g,pen}=fixture();const t=tree(g,pen.x+4,pen.z+4,40);
 g.state.buildings.pop();g.rebuildWalk();
 const issue=g.placementIssue('pen',pen.x,pen.z,0),survey=sitePreparationSurvey(g,{x:pen.x,z:pen.z,w:pen.w,d:pen.d});
 assert.ok(issue||survey.clearable.includes(t),'tree inside the footprint is refused or marked for clearing');
});
test('a stump inside a pen does not regrow and a tree that got inside is cleared',()=>{
 const {g,pen}=fixture();
 const stump=tree(g,pen.x+3,pen.z-2,0),standing=tree(g,pen.x-4,pen.z+3,40),outside=tree(g,pen.x+20,pen.z,0);
 assert.equal(siteBlocksRegrowth(g,stump),true);assert.equal(siteBlocksRegrowth(g,outside),false);
 g.state.paused=false;g.step(5.2);
 assert.equal(standing.amount,0,'tree inside the pen cleared');
 assert.match((g.state.lifeHistory||[]).map(r=>r.text).join('|'),/cleared from inside the pen/);
});
test('penned goats visibly move around inside the pen over two minutes',()=>{
 const {g,pen}=fixture();
 for(let i=0;i<3;i++)g.state.livestock.push({id:g.id(),species:'goat',team:0,pen:pen.id,x:pen.x+i-1,y:4,z:pen.z,facing:0,vx:0,vz:0,wanderT:0,hp:20,maxHp:20,fly:0,scale:1,sex:i%2?'male':'female',born:0,tamedAt:0,hunger:5,milk:0,pregnancy:0});
 pen.pasture={condition:1,feed:50,care:1};g.state.paused=false;
 const start=g.state.livestock.map(a=>({x:a.x,z:a.z}));let travelled=0;const last=start.map(p=>({...p}));
 for(let i=0;i<600;i++){g.step(.2);g.state.livestock.forEach((a,k)=>{travelled+=Math.hypot(a.x-last[k].x,a.z-last[k].z);last[k]={x:a.x,z:a.z};});}
 assert.ok(travelled>6,'animals travelled '+travelled.toFixed(1)+' m in total');
 for(const a of g.state.livestock)assert.ok(Math.abs(a.x-pen.x)<=pen.w/2&&Math.abs(a.z-pen.z)<=pen.d/2,'stayed in the pen');
});
