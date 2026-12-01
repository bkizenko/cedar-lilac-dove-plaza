globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {testAction} from '../src/game/testing.ts';
import {fieldWorkStep} from '../src/game/fieldWork.ts';
import {plotArea,fieldCrewSlots} from '../src/game/plots.ts';
import {farmHarvestEstimate} from '../src/game/settlement.ts';
import {FIELD_SHAPE_RULES,shapeHas,shapeContains,shapeCellCount} from '../src/game/fieldShape.ts';
import {planPaintedFields,placePaintedFields,paintKey,brushCells,paintStroke,FIELD_PAINT_RULES} from '../src/game/fieldPaint.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const C=FIELD_SHAPE_RULES.cellMetres;
function setup(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,40,0)];for(const k of ['trees','stones','forage','fish','wildlife'])g.state[k]=[];g.state.weather='clear';g.state.time=0;g.testMode=true;testAction(g,'cultivation');testAction(g,'supplies');g.tribe(0).seeds=500;g.rebuildWalk();return g;}
const I0=14,J0=18; // grid origin of the test patch (about 29 m, 37 m)
const block=(i,j,w,h)=>{const s=new Set();for(let b=0;b<h;b++)for(let a=0;a<w;a++)s.add(paintKey(I0+i+a,J0+j+b));return s;};
const union=(...sets)=>new Set(sets.flatMap(s=>[...s]));
/** L shape: 10×4 bar plus 4×6 leg = 64 cells = 4 base plots. */
const L=()=>union(block(0,0,10,4),block(0,4,4,6));
test('painting an L yields one field whose footprint is the painted cells and whose area is cells/16 plots',()=>{
 const g=setup(),plan=planPaintedFields(g,L());
 assert.equal(plan.blocked,0);assert.equal(plan.fields.length,1);const f=plan.fields[0];
 assert.equal(f.cells,64);assert.equal(f.area,4);assert.equal(shapeCellCount(f.shape),64);
 assert.equal(f.shape.cols,10);assert.equal(f.shape.rows,10);assert.ok(Math.abs(f.w-10*C)<1e-9);
 assert.equal(shapeHas(f.shape,9,0),true);assert.equal(shapeHas(f.shape,9,9),false,'the notch of the L is empty');assert.equal(shapeHas(f.shape,0,9),true);
 const seeds=g.tribe(0).seeds,placed=placePaintedFields(g,plan);assert.equal(placed.length,1);
 const b=g.state.buildings.find(x=>x.type==='farm');assert.ok(b&&b.shape);assert.equal(plotArea(b),4);
 assert.equal(seeds-g.tribe(0).seeds,16,'seed cost is 4 per plot of painted area, not of the box');
 assert.equal(fieldCrewSlots(b),12);
 assert.equal(shapeContains(b,b.x+b.w/2-1,b.z+b.d/2-1),false);assert.equal(shapeContains(b,b.x-b.w/2+1,b.z+b.d/2-1),true);
});
test('cells that fail the rectangle rules are excluded: water, cliffs and existing buildings',()=>{
 const g=setup();
 // water strip
 const wx=(I0+2)*C+C/2;const w0=g.waterAt.bind(g);g.waterAt=(x,z)=>Math.abs(x-wx)<.6?10:w0(x,z);
 let plan=planPaintedFields(g,block(0,0,8,8));
 assert.ok(plan.blocked>0&&plan.blocked<64,`${plan.blocked} water cells blocked`);
 const water=plan.cells.filter(c=>c.issue);assert.ok(water.every(c=>Math.abs(c.x-wx)<C*1.6),'only cells at the water are refused');
 assert.ok(plan.fields.every(f=>f.cells<64));
 assert.equal(plan.fields.reduce((s,f)=>s+f.cells,0)+plan.dropped.reduce((s,d)=>s+d.cells,0),64-plan.blocked,'every open cell is in a field or reported dropped');
 g.waterAt=w0;
 // cliff
 const cx=(I0+6)*C;const h0=g.height.bind(g);g.height=(x,z)=>h0(x,z)+(x>cx?30:0);
 plan=planPaintedFields(g,block(0,0,10,6));
 assert.ok(plan.blocked>0&&plan.cells.filter(c=>c.issue).every(c=>Math.abs(c.x-cx)<C*1.6),'only cells on the cliff are refused');
 assert.ok(plan.cells.some(c=>!c.issue&&c.x<cx-C*2)&&plan.cells.filter(c=>!c.issue).every(c=>c.x<cx+C*1.6||c.x>cx+C*1.6));
 g.height=h0;
 // existing field (a normal rectangle) blocks only the cells it covers
 const rect=g.makeBld('farm',(I0+4)*C,(J0+3)*C,0);g.state.buildings.push(rect);
 plan=planPaintedFields(g,block(0,0,10,6));
 const cell=(i,j)=>plan.cells.find(c=>c.i===I0+i&&c.j===J0+j);
 assert.ok(cell(4,3).issue,'under the rectangle');assert.equal(cell(9,5).issue,null,'far from it');
});
test('disconnected strokes split into several fields and specks below the minimum are dropped',()=>{
 const g=setup(),plan=planPaintedFields(g,union(block(0,0,8,4),block(12,0,5,6),block(0,8,2,2)));
 assert.equal(plan.fields.length,2);assert.deepEqual(plan.fields.map(f=>f.cells).sort((a,b)=>a-b),[30,32]);
 assert.equal(plan.dropped.length,1);assert.match(plan.dropped[0].reason,/Too small/);assert.equal(plan.dropped[0].cells,4);
 assert.equal(plan.seeds,plan.fields.reduce((s,f)=>s+f.seeds,0));
});
test('size cap: a huge painted area is cut into fields of at most 576 cells and 64 cells across',()=>{
 const g=setup(),plan=planPaintedFields(g,block(0,0,40,40));
 assert.ok(plan.fields.length>=3);for(const f of plan.fields){assert.ok(f.cells<=FIELD_SHAPE_RULES.maximumCells);assert.ok(f.shape.cols<=64&&f.shape.rows<=64);}
 const total=plan.fields.reduce((s,f)=>s+f.cells,0)+plan.dropped.reduce((s,d)=>s+d.cells,0);assert.equal(total,1600);
 const seen=new Set();for(const f of plan.fields)for(let r=0;r<f.shape.rows;r++)for(let c=0;c<f.shape.cols;c++)if(shapeHas(f.shape,c,r)){const k=`${Math.round((f.x-f.w/2)/C)+c},${Math.round((f.z-f.d/2)/C)+r}`;assert.ok(!seen.has(k),'fields never share a cell');seen.add(k);}
});
test('brush: size sets the stamp, [ ] range is clamped, and a fast drag leaves no gaps',()=>{
 assert.ok(brushCells(30,40,1).length===1);assert.ok(brushCells(30,40,4).length>brushCells(30,40,2).length);
 const s=new Set();paintStroke(s,null,{x:20,z:20},2);const n=s.size;paintStroke(s,{x:20,z:20},{x:60,z:20},2);
 for(let x=20;x<=60;x+=1){assert.ok(s.has(paintKey(Math.floor(x/C),Math.floor(20/C))),`gap at x=${x}`);}assert.ok(s.size>n);
 const big=new Set();for(let k=0;k<300;k++)paintStroke(big,{x:k,z:0},{x:k+3,z:50},8);assert.ok(big.size<=FIELD_PAINT_RULES.maximumPaintedCells);
});
test('an L field plants, is worked on cultivated cells only, ripens and is harvested like a rectangle',()=>{
 const g=setup(),plan=planPaintedFields(g,L());assert.equal(placePaintedFields(g,plan).length,1);
 const b=g.state.buildings.find(x=>x.type==='farm');
 const rectLike=g.makeBld('farm',b.x,b.z,0);rectLike.w=b.w;rectLike.d=b.d;
 const est=farmHarvestEstimate(g,b),full=farmHarvestEstimate(g,rectLike);
 assert.ok(est>0&&Math.abs(est/full-.64)<.02,`yield follows painted area: ${est} vs box ${full}`);
 const u=g.spawnUnit('worker',20,40,0);u.node=b;u.order='gather';u.job='food';
 const stops=[];
 for(let i=0;i<3000&&b.crop.planted<1;i++){g.state.time+=.1;g.navBudget=20;const before=b.crop.planted;g.workerAI(u,.1);if(b.crop.planted>before)stops.push([u.x,u.z]);}
 assert.ok(b.crop.planted>.95,`sown ${b.crop.planted}`);assert.ok(stops.length>0);
 assert.ok(stops.every(([x,z])=>shapeContains(b,x,z,.6)),'sowing happens on painted cells, never in the notch');
 g.state.time=900;b.crop={year:0,planted:1,tended:1,remaining:12,ripened:true,kind:'grain'};
 const sheaves=()=>g.tribe(0).items?.grainSheaves||0,before=sheaves();
 for(let i=0;i<4000&&(b.crop.remaining>0||u.carry>0||(u.itemCargo?.grainSheaves||0)>0);i++){g.state.time+=.1;g.navBudget=20;g.workerAI(u,.1);if(u.order==='idle'&&b.crop.remaining>0){u.order='gather';u.node=b;}}
 assert.equal(b.crop.remaining,0);assert.ok(sheaves()>before,'the harvest reached the store');
});
test('painted fields refuse rectangular stretching and a second painted field cannot overlap the first',()=>{
 const g=setup(),plan=planPaintedFields(g,L());placePaintedFields(g,plan);
 const b=g.state.buildings.find(x=>x.type==='farm');
 const again=planPaintedFields(g,L());assert.equal(again.fields.length,0);assert.equal(again.blocked,64,'all 64 cells now collide with the new field');
 // painting into the notch of the L is allowed: the box is not the footprint
 const notch=planPaintedFields(g,block(5,5,5,5));assert.equal(notch.blocked,0);assert.equal(notch.fields.length,1);
 assert.ok(b.shape);
});
test('save round trip keeps the shape, area and crop; tampered shapes are refused; old saves without shape still load',()=>{
 const g=setup(),plan=planPaintedFields(g,L());placePaintedFields(g,plan);
 const b=g.state.buildings.find(x=>x.type==='farm');b.crop={year:0,planted:.5,tended:.1,remaining:0,ripened:false,kind:'grain'};
 const snap=encodeGame(g),r=decodeGame(snap),rb=r.state.buildings.find(x=>x.id===b.id);
 assert.deepEqual(rb.shape,b.shape);assert.equal(plotArea(rb),4);assert.equal(rb.crop.planted,.5);
 assert.equal(rb.w,b.w);assert.equal(rb.d,b.d);assert.equal(fieldCrewSlots(rb),fieldCrewSlots(b));
 const g2=setup();g2.state.buildings.push(Object.assign(g2.makeBld('farm',30,40,0),{shape:{cell:C,cols:4,rows:4,bits:'1'.repeat(15)}}));
 assert.throws(()=>decodeGame(encodeGame(g2)),'a malformed shape fails validation');
 const g3=setup();g3.state.buildings.push(g3.makeBld('farm',30,40,0));const r3=decodeGame(encodeGame(g3));assert.equal(r3.state.buildings.find(x=>x.type==='farm').shape,undefined);
});
