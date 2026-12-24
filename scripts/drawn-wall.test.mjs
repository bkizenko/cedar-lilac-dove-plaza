// A whole wall from one drag: line, box or circle, with its gates, round what stands in the way, laid and undone as one.
import test from 'node:test';import assert from 'node:assert/strict';
import {wallPieces} from '../src/game/wallCurve.ts';import {wallPreview,wallGateSpot,placeGateInWall} from '../src/game/drawnWall.ts';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {planDrawnWall,layDrawnWall,drawnWallText,DRAWN_WALL} from '../src/game/drawnWall.ts';
import {insideLoop} from '../src/game/wallRing.ts';
import {ringContiguity} from '../src/game/mind/ring.ts';
import {stockSnapshot,stockSpent,undoPlacement} from '../src/ui/commandUndo.ts';
import {BUILDINGS} from '../src/game/constants.ts';
const A={x:-24,z:20},B={x:24,z:60}; // round the hall at (0,40)
const walls=g=>g.state.buildings.filter(b=>b.hp>0&&['palisade','stonewall','gate'].includes(b.type));
const field=(wood=3000)=>{const f=ageFixture(0,2);f.t.wood=wood;return f;};
function lay(g,plan){const group=[];let stock=stockSnapshot(g);const r=layDrawnWall(g,plan,0,b=>{const now=stockSnapshot(g);group.push({buildingId:b.id,spent:stockSpent(stock,now),placedAt:0});stock=now;});return{...r,undo:{...group[0],group}};}

for(const shape of ['box','circle'])test(`${shape}: one drag lays a closed ring with a gate, at the price shown`,()=>{
 const {g,t}=field(),plan=shape==='box'?planDrawnWall(g,'palisade','box',A,B,1):planDrawnWall(g,'palisade','circle',{x:0,z:40},{x:26,z:40},1);
 assert.equal(plan.issue,null);assert.equal(plan.gates,1);assert.equal(plan.gaps,0);assert.equal(ringContiguity(plan.cells),1,'no corner gaps');
 assert.ok(insideLoop(plan.cells,0,40),'the hall is inside');assert.equal(plan.cost.wood,plan.sections*BUILDINGS.palisade.wood+BUILDINGS.gate.wood);
 assert.match(drawnWallText(plan),/^\d+ sections · 1 gate · \d+ m · \d+ logs/);
 const wood=t.wood,r=lay(g,plan);assert.equal(r.laid.length,plan.sections+1);assert.equal(walls(g).length,r.laid.length);assert.equal(wood-t.wood,plan.cost.wood);
 const gate=walls(g).find(b=>b.type==='gate'),i=plan.cells.findIndex(c=>c.k==='g'),n=plan.cells.length,p=plan.cells[(i+1)%n],q=plan.cells[(i+n-1)%n];
 assert.equal(['north','south'].includes(gate.gateFacing),p.z===q.z,'the gate lies in the wall');saved(g);
});
test('more gates are spread round the ring and look toward the fields; a ring never has none',()=>{
 const f=field(),{g}=f,farm=g.makeBld('farm',60,40,0);g.state.buildings.push(farm);
 const one=planDrawnWall(g,'palisade','box',A,B,1),gate=one.cells.find(c=>c.k==='g');assert.equal(gate.x,24,'on the side of the field');
 const four=planDrawnWall(g,'palisade','box',A,B,4),at=four.cells.flatMap((c,i)=>c.k==='g'?[i]:[]);assert.equal(at.length,4);
 for(let i=0;i<4;i++)assert.ok((at[(i+1)%4]-at[i]+four.cells.length)%four.cells.length>=DRAWN_WALL.gateSteps);
 assert.equal(planDrawnWall(g,'palisade','box',A,B,0).gates,1);assert.equal(planDrawnWall(g,'palisade','line',A,{x:24,z:20},0).gates,0);
 assert.equal(planDrawnWall(g,'palisade','line',A,{x:24,z:20},2).gates,2,'a line may have gates too');
});
test('the ring goes round a house on its line and keeps it inside',()=>{
 const {g}=field(),house=g.makeBld('house',23,40,0);g.state.buildings.push(house);const plan=planDrawnWall(g,'palisade','box',A,B,1);
 assert.equal(plan.gaps,0);assert.equal(ringContiguity(plan.cells),1);assert.ok(insideLoop(plan.cells,house.x,house.z));
 const r=lay(g,plan);assert.equal(r.laid.length,plan.sections+plan.gates);
});
test('water closes its own part of the ring, and the line says so',()=>{
 const {g}=field(),n=Math.round(Math.sqrt(g.world.heights.length)),step=g.world.size/(n-1);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(-g.world.size/2+i*step>16)g.world.heights[j*n+i]=-6;
 g.rebuildWalk();const plan=planDrawnWall(g,'palisade','box',A,B,1);assert.ok(plan.natural>=5,JSON.stringify(plan.note));assert.match(plan.note,/^Water or cliffs close \d+ m/);
 assert.ok(plan.cells.every(c=>c.k!=='w'||c.x<=20));const r=lay(g,plan);assert.equal(r.laid.length,plan.sections+plan.gates);
});
test('it joins walls that stand already, and does not pay for them twice',()=>{
 const {g}=field();lay(g,planDrawnWall(g,'palisade','line',{x:-24,z:20},{x:24,z:20},0));const before=walls(g).length,plan=planDrawnWall(g,'palisade','box',A,B,1);
 assert.ok(plan.joined>=12);lay(g,plan);const cells=new Set(walls(g).map(b=>`${b.x},${b.z}`));assert.equal(cells.size,walls(g).length,'no doubled section');assert.equal(walls(g).length,before+plan.sections+plan.gates);
});
test('without goods every foundation waits as a plan; undo takes up the whole ring and gives back what was spent',()=>{
 for(const wood of [0,100,3000]){const {g,t}=field(wood),n=g.state.buildings.length,r=lay(g,planDrawnWall(g,'palisade','box',A,B,2));
  assert.ok(r.laid.length>=20);if(!wood)assert.ok(r.laid.every(b=>b.plannedCost));if(wood===100)assert.ok(r.laid.some(b=>b.plannedCost)&&r.laid.some(b=>!b.plannedCost));
  const u=undoPlacement(g,r.undo);assert.equal(u.accepted,true,u.reason);assert.match(u.reason,/^Wall undone/);assert.equal(walls(g).length,0);assert.equal(t.wood,wood);assert.equal(g.state.buildings.filter(b=>b.hp>0).length,n);assert.equal(undoPlacement(g,r.undo).accepted,false);}
});
test('one gang is called to the wall, not the whole village, and it really builds it',()=>{
 const f=field();f.grow(30);const {g}=f,plan=planDrawnWall(g,'palisade','box',{x:-12,z:62},{x:8,z:78},1),r=lay(g,plan);
 const called=f.people.filter(u=>u.constructionQueue||u.buildOrder!==undefined).length;assert.ok(called>=2&&called<=6,`${called} called`);
 run(g,900,()=>r.laid.every(b=>g.finished(b)));
});
test('too small a drag, or one with nowhere to stand, is refused with one reason',()=>{
 const {g}=field();assert.equal(planDrawnWall(g,'palisade','box',A,{x:A.x+4,z:A.z+4},1).issue,'Drag it larger');assert.equal(layDrawnWall(g,planDrawnWall(g,'palisade','circle',A,A,1)).laid.length,0);
 g.world.heights.fill(-6);g.rebuildWalk();assert.ok(planDrawnWall(g,'palisade','line',A,B,0).issue);
});
test('a tree or rock on the join of two sections leaves no hole',()=>{
 for(const [kind,x] of [['tree',2],['stone',2],['tree',0],['stone',-2]]){const {g}=field(),node={id:g.id(),kind,x,y:4,z:20.4,amount:6,maxAmt:6,regenT:0,scale:1,rich:1};(kind==='tree'?g.state.trees:g.state.stones).push(node);
  const plan=planDrawnWall(g,'palisade','box',A,B,1),r=lay(g,plan);assert.equal(r.laid.length,plan.sections+plan.gates,`${kind} at ${x}`);assert.ok(!/could not/.test(r.reason));
  const claims=g.state.buildings.filter(b=>b.sitePreparation?.resources.some(q=>q.id===node.id)).length;assert.equal(claims,1,'cleared once');saved(g);}
});
const turn=(a,b)=>{const d=Math.abs(((a-b)%Math.PI+Math.PI)%Math.PI);return Math.min(d,Math.PI-d)*180/Math.PI;};
const ends=p=>{const c=Math.cos(p.yaw)*p.length/2,s=-Math.sin(p.yaw)*p.length/2;return[[p.x-c,p.z-s],[p.x+c,p.z+s]];};
test('a line at any angle is one smooth run without a staircase or a hole; its gate stands across it and people can walk through',{timeout:200000},()=>{
 const {g}=field(9000);
 for(let deg=0;deg<360;deg+=15){const a=deg*Math.PI/180,mid={x:0,z:-60},A={x:mid.x-Math.cos(a)*40,z:mid.z-Math.sin(a)*40},B={x:mid.x+Math.cos(a)*40,z:mid.z+Math.sin(a)*40};
  const plan=planDrawnWall(g,'palisade','line',A,B,1);assert.equal(plan.issue,null,`${deg}: ${plan.issue}`);assert.equal(plan.gates,1,`${deg}`);
  const c=plan.cells,i=c.findIndex(x=>x.k==='g'),p=c[i-1],q=c[i+1];assert.ok(Math.abs(i-(c.length-1)/2)<=6,`${deg}: in the middle`);assert.ok(p.x===q.x||p.z===q.z,`${deg}: three in a row`);
  const side=p.x===q.x?[4,0]:[0,4],wall=new Set(c.map(x=>`${x.x},${x.z}`));for(const s of [-1,1])assert.ok(!wall.has(`${c[i].x+side[0]*s},${c[i].z+side[1]*s}`),`${deg}: the way in is free`);
  for(let k=0;k+1<c.length;k++)assert.ok(Math.abs(Math.abs(c[k].x-c[k+1].x)+Math.abs(c[k].z-c[k+1].z)-4)<1e-6,`${deg}: no slip between sections`);
  const run=wallPreview(g,plan),line=Math.atan2(c.at(-1).z-c[0].z,c.at(-1).x-c[0].x),gate=run.find(x=>x.wall==='gate');assert.ok(turn(-gate.yaw,line)<14,`${deg}: gate turned ${turn(-gate.yaw,line)} from the wall`);
  for(const x of run)assert.ok(turn(-x.yaw,line)<20,`${deg}: a piece stands ${turn(-x.yaw,line)} off`);
  const e=run.map(ends);for(let k=0;k+1<e.length;k++)assert.ok(Math.min(...e[k].flatMap(u=>e[k+1].map(v=>Math.hypot(u[0]-v[0],u[1]-v[1]))))<1.4,`${deg}: a hole in the picture`);
 }
});
test('a circle has a gate north, east, south and west, each across the wall, and is round to look at; a box keeps square corners',()=>{
 const {g}=field(9000),c=planDrawnWall(g,'palisade','circle',{x:0,z:40},{x:34,z:40},4);assert.equal(c.gates,4);const gates=c.cells.filter(x=>x.k==='g').map(x=>[x.x,x.z-40]);
 for(const [x,z] of [[0,-34],[34,0],[0,34],[-34,0]])assert.ok(gates.some(p=>Math.hypot(p[0]-x,p[1]-z)<7),`no gate near ${x},${z}: ${JSON.stringify(gates)}`);
 const run=wallPreview(g,c);for(const p of run){const r=Math.hypot(p.x,p.z-40);assert.ok(r>29&&r<38,`off the circle: ${r}`);assert.ok(turn(-p.yaw,Math.atan2(p.x,-(p.z-40)))<28,'along the circle');}
 const b=planDrawnWall(g,'palisade','box',A,B,4);assert.equal(b.gates,4);const yaws=new Set(wallPreview(g,b).map(p=>Math.round(turn(p.yaw,0))));assert.deepEqual([...yaws].sort((a,b)=>a-b),[0,90]);
 const bx=b.cells.map(x=>x.x),bz=b.cells.map(x=>x.z),side=b.cells.filter(x=>x.k==='g').map(x=>x.x===Math.min(...bx)?'w':x.x===Math.max(...bx)?'e':x.z===Math.min(...bz)?'n':'s').sort().join('');assert.equal(side,'ensw');
});
test('a gate put on a standing wall takes the place of a section and looks across it; people pass the gate and not the wall',{timeout:200000},()=>{
 const {g,t}=field(9000),plan=planDrawnWall(g,'palisade','box',A,B,1),r=lay(g,plan);for(const b of r.laid){b.build=1;b.hp=b.maxHp;delete b.plannedCost;}g.rebuildWalk();
 const s=plan.cells.find(c=>c.k==='w'&&c.x===Math.min(...plan.cells.map(q=>q.x))&&plan.cells.some(q=>q.x===c.x&&q.z===c.z-8)&&plan.cells.some(q=>q.x===c.x&&q.z===c.z+8));const n=walls(g).length,spot=wallGateSpot(g,s.x+1,s.z+.5);assert.equal(spot.facing,'east');
 const made=placeGateInWall(g,spot);assert.ok(made);assert.equal(made.gateFacing,'east');assert.equal(walls(g).length,n);const yaw=wallPieces(walls(g)).get(made.id)[0].yaw;assert.ok(turn(yaw,Math.PI/2)<1);
 for(const b of walls(g)){b.build=1;b.hp=b.maxHp;delete b.plannedCost;delete b.sitePreparation;if(b.type==='gate')b.gateOpen=true;}g.state.walkDirty=true;g.rebuildWalk();
 assert.ok(g.walkable(made.x,made.z)&&g.workBoard.connected(g,made.x+8,made.z,made.x-8,made.z));for(const b of walls(g))if(b.type==='gate')b.gateOpen=false;
 const solid=x=>walls(g).some(b=>g.solidBuilding(b)&&Math.abs(b.x-x[0])<b.w/2&&Math.abs(b.z-x[1])<b.d/2);assert.ok(plan.cells.filter(c=>c.k!=='n').every(c=>solid([c.x,c.z])),'every section is solid');
});
