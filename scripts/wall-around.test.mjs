// "Around my buildings": one press proposes a wall that hugs the town, leaves its fields outside, keeps a lane, and can be pulled by hand before it is laid. A line, box or circle goes round a field.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture} from './helpers/age-buildings.mjs';
import {aroundCells,brushCells,newAround,townBuildings} from '../src/game/wallAround.ts';import {planDrawnWall,layDrawnWall} from '../src/game/drawnWall.ts';import {insideLoop,naturalBarrier} from '../src/game/wallRing.ts';import {ringContiguity} from '../src/game/mind/ring.ts';
function town(extra=[]){const f=ageFixture(0,2,6),{g,t}=f;t.wood=5000;t.stone=5000;for(const [type,x,z] of [['house',-24,30],['house',-20,50],['house',20,24],['house',26,44],['house',4,62],['warehouse',-4,20],...extra]){const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.rebuildWalk();
 const free=(x,z)=>g.placementIssue('palisade',x,z,0)===null||naturalBarrier(g,x,z);return{...f,free,cells:(e)=>aroundCells(g,{x:0,z:40},e,0,free)};}
const area=c=>Math.abs(c.reduce((v,p,i)=>{const q=c[(i+1)%c.length];return v+p.x*q.z-q.x*p.z;},0)/2),hits=(c,b)=>c.some(p=>Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2);
test('it closes round every house, leaves the fields outside and a lane along the houses, smaller than a circle',()=>{
 const {g,cells}=town([['farm',30,66],['farm',50,40],['farm',-14,40],['pen',-52,40]]),c=cells();assert.ok(c.length>30);assert.equal(ringContiguity(c),1);assert.equal(new Set(c.map(p=>`${p.x},${p.z}`)).size,c.length);
 for(const b of g.state.buildings.filter(b=>b.team===0)){assert.ok(!hits(c,b),`${b.type} is crossed`);const field=['farm','pen'].includes(b.type);assert.equal(insideLoop(c,b.x,b.z),!field||b.x===-14,`${b.type} at ${b.x},${b.z}`);
  if(!field)assert.ok(Math.min(...c.map(p=>Math.max(Math.abs(p.x-b.x)-b.w/2,Math.abs(p.z-b.z)-b.d/2)))-2>=1.4,'people can walk between house and wall');}
 const r=Math.max(...townBuildings(g,{x:0,z:40}).map(b=>Math.hypot(b.x,b.z-40)));assert.ok(area(c)<Math.PI*(r+8)**2*.95,`it hugs the town: ${area(c)} against ${Math.PI*(r+8)**2}`);
 const plan=planDrawnWall(g,'palisade','around',{x:0,z:0},{x:0,z:0},4,0,new Map(),{cells:c});assert.equal(plan.issue,null);assert.equal(plan.gates,4);assert.equal(plan.gaps,0);assert.equal(layDrawnWall(g,plan,0).laid.length,plan.sections+plan.gates);
});
test('the line is pulled out and pushed in by hand, never through a house; gates go where they are put',()=>{
 const {g,cells}=town(),c=cells(),out=newAround(),far={x:46,z:44};for(let x=34;x<=46;x+=4)for(const k of brushCells({x,z:44}))out.add.add(k);const wide=cells(out);assert.ok(!insideLoop(c,far.x,far.z)&&insideLoop(wide,far.x,far.z));assert.equal(ringContiguity(wide),1);
 const cut=newAround();for(let x=34;x>=20;x-=4)for(const k of brushCells({x,z:44}))cut.cut.add(k);const near=cells(cut);assert.ok(near.length);for(const b of townBuildings(g,{x:0,z:40}))assert.ok(insideLoop(near,b.x,b.z)&&!hits(near,b));
 const wish={x:c[Math.floor(c.length/3)].x+2,z:c[Math.floor(c.length/3)].z},plan=planDrawnWall(g,'palisade','around',wish,wish,1,0,new Map(),{cells:c,gates:[wish]}),gate=plan.cells.find(q=>q.k==='g');assert.ok(Math.hypot(gate.x-wish.x,gate.z-wish.z)<9);
});
test('water beside the town serves as wall; without a town there is nothing to go round',()=>{
 const f=town(),{g}=f,n=Math.sqrt(g.world.heights.length)-1;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)if((i/n-.5)*g.world.size>38)g.world.heights[j*(n+1)+i]=-6;g.state.walkDirty=true;g.rebuildWalk();
 const c=f.cells(),plan=planDrawnWall(g,'palisade','around',{x:0,z:0},{x:0,z:0},4,0,new Map(),{cells:c});assert.ok(c.length&&plan.gaps===0&&plan.issue===null);
 for(const b of g.state.buildings)if(b.team===0)b.hp=0;assert.deepEqual(f.cells(),[]);assert.match(planDrawnWall(g,'palisade','around',{x:0,z:0},{x:0,z:0},4,0,new Map(),{cells:[]}).issue,/No town/);
});
test('a line, a box and a circle go round a field in the way instead of stopping or cutting it',()=>{
 const {g}=town([['farm',-60,-40],['farm',0,-84]]),field=g.state.buildings.find(b=>b.type==='farm'),two=g.state.buildings.filter(b=>b.type==='farm')[1];
 const line=planDrawnWall(g,'palisade','line',{x:-90,z:-40},{x:-30,z:-40},1);assert.equal(line.gaps,0,line.note);assert.ok(!hits(line.cells,field));assert.ok(Math.abs(line.cells.at(-1).x+30)<4&&line.cells.length>16);for(let k=0;k+1<line.cells.length;k++)assert.equal(Math.abs(line.cells[k].x-line.cells[k+1].x)+Math.abs(line.cells[k].z-line.cells[k+1].z),4);
 for(const [shape,a,b] of [['box',{x:-28,z:-128},{x:28,z:-84}],['circle',{x:0,z:-112},{x:28,z:-112}]]){const p=planDrawnWall(g,'palisade',shape,a,b,4);assert.equal(p.issue,null);assert.equal(p.gaps,0,`${shape}: ${p.note}`);assert.ok(!hits(p.cells,two),shape);assert.equal(ringContiguity(p.cells),1);}
});
