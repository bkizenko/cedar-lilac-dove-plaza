// A whole wall from one drag: line, box or circle, with its gates, round what stands in the way, laid and undone as one.
import test from 'node:test';import assert from 'node:assert/strict';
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
