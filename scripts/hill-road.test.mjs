// Where many walk over a hill a road is cut into the slope: easier to climb, chosen by walkers and carts, more digging to make. And the quick go round the slow.
import test from 'node:test';import assert from 'node:assert/strict';
import {jamScene} from './helpers/jam-scenes.mjs';import {addDrawnCorridor,touchRoutes} from '../src/game/routeWear.ts';
import {stepPace,walkSlopeGrid,slopeOfLine} from '../src/game/walkSlope.ts';import {roadWorth} from '../src/game/forces/roadPlan.ts';import {orderDrawnRoad} from '../src/game/forces/roadCrews.ts';
const line=(x0,z0,x1,z1)=>{const p=[];for(let i=0;i<=20;i++)p.push(x0+(x1-x0)*i/20,z0+(z1-z0)*i/20);return p;};
const lay=(g,l,team)=>{const c=addDrawnCorridor(g,l,team);c.surface={v:1,team,progress:1,need:1,hands:true,drawn:true};c.trips=20;touchRoutes(g);return c;};
for(const team of [0,1])test(`hill road: ${team?'a rival':'the player'}: a cut road gives back most of the climb, on foot and by cart, and is what the way-finding counts on`,()=>{
 const {g,folk}=jamScene('hill',{people:2,carts:1,team,gameOnly:true}),cart=folk[0].u,foot=folk[1].u,at=[0,-13,0,-10],before=stepPace(g,...at,foot),wheel=stepPace(g,...at,cart),grid=walkSlopeGrid(g,g.walkW);
 assert.ok(before<.35,`steep: ${before}`);const l=line(0,-40,0,40);lay(g,l,team);const after=stepPace(g,...at,foot),wheelAfter=stepPace(g,...at,cart),cut=walkSlopeGrid(g,g.walkW);
 assert.ok(after>before*1.8&&after<1.05,`${before} -> ${after}`);assert.ok(wheelAfter>wheel,`${wheel} -> ${wheelAfter}`);
 assert.notEqual(cut,grid);assert.ok(cut.some((v,i)=>v<grid[i]));assert.ok(cut.every((v,i)=>v<=grid[i]&&v>=1));assert.equal(walkSlopeGrid(g,g.walkW),cut,'not made anew while no road changes');
});
test('hill road: digging into a slope is more work, and it is worth more where people climb',()=>{
 const {g}=jamScene('hill',{people:2,carts:0,gameOnly:true}),up=slopeOfLine(g,line(0,-40,0,40)),flat=slopeOfLine(g,line(-60,-60,60,-60));assert.ok(flat.digging<1.05&&flat.saved<.05,JSON.stringify(flat));assert.ok(up.digging>1.3&&up.saved>.3,JSON.stringify(up));
 assert.ok(roadWorth(g,0,80,6,up).savedPerYear>roadWorth(g,0,80,6,flat).savedPerYear*2);Object.assign(g.tribe(0),{stone:500,wood:500});
 const a=orderDrawnRoad(g,0,line(-60,-60,20,-60)).surface.need,b=orderDrawnRoad(g,0,line(0,-40,0,40)).surface.need;assert.ok(b>a*1.25,`${a} ${b}`);
});
test('passing: someone quick goes round someone slow and does not shove them along',()=>{
 for(const team of [0,1]){const {g,folk}=jamScene('gate',{people:2,carts:0,team,gameOnly:true});g.state.buildings=[];g.state.walkDirty=true;g.rebuildWalk();const [slow,quick]=folk.map(f=>f.u);
  Object.assign(slow,{x:0,z:-22,tx:0,tz:24,order:'move',carry:0});Object.assign(quick,{x:0,z:-24,tx:0,tz:24,order:'move',carry:0});let passed=-1,alone=0;
  for(let i=0;i<260&&passed<0;i++){g.state.time+=.1;g.navBudget=9;g.directBudget=9;for(const u of [slow,quick])u.vx=u.vz=0;const z=slow.z;g.steer(slow,.1,.45);g.steer(quick,.1);alone+=slow.z-z;g.separate(.1);if(quick.z>slow.z+1.5)passed=i/10;}
  assert.ok(passed>0&&passed<8,`passed after ${passed} s`);assert.ok(Math.abs(slow.z+22-alone)<.6,`the slow one was moved ${slow.z+22-alone} m`);}
});
