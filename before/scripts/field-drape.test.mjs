// The field being placed is one sheet on the land: it follows the ground everywhere, leaves out only what will not be planted, and is red only when nothing can be laid.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture} from './helpers/age-buildings.mjs';
import {saved} from './helpers/age-buildings.mjs';
import {drapeGeometry,stripsOf,FIELD_DRAPE} from '../src/scene/fieldDrape.ts';
import {planPaintedFields,placePaintedFields,plantedCells,rectCells} from '../src/game/fieldPaint.ts';
const hill=(x,z)=>3*Math.sin(x*.13)+2*Math.cos(z*.17)+x*.12;
test('every corner of the sheet lies just above the ground, on rolling land and across plots',()=>{
 const g=drapeGeometry([{x:0,z:0,w:24.6,d:16.4,green:.2},{x:24.6,z:0,w:24.6,d:16.4,green:.9}],hill);
 for(let i=0;i<g.sheet.length;i+=3)assert.ok(Math.abs(g.sheet[i+1]-hill(g.sheet[i],g.sheet[i+2])-FIELD_DRAPE.lift)<1e-9);
 // between its corners too it neither floats nor sinks: the middle of every triangle
 for(let i=0;i<g.index.length;i+=3){const p=[0,1,2].map(k=>g.index[i+k]*3),m=[0,1,2].map(a=>(g.sheet[p[0]+a]+g.sheet[p[1]+a]+g.sheet[p[2]+a])/3),gap=m[1]-hill(m[0],m[2]);assert.ok(gap>.08&&gap<.2,String(gap));}
 assert.ok(g.greens.every(v=>v>=.2-1e-9&&v<=.9+1e-9));
});
test('one outline round the whole, none between its plots; strips cover exactly the same ground',()=>{
 const one=drapeGeometry([{x:0,z:0,w:40,d:10}],()=>0),two=drapeGeometry([{x:-10,z:0,w:20,d:10},{x:10,z:0,w:20,d:10}],()=>0);
 const inner=two.rim.filter((v,i)=>i%3===0&&Math.abs(v)<.3&&Math.abs(two.rim[i+2])<4);assert.equal(inner.length,0);assert.ok(Math.abs(one.rim.length-two.rim.length)<=72);
 const cells=[];for(let i=0;i<9;i++)for(let j=0;j<3;j++)if(i!==4)cells.push({x:i*2,z:j*2,w:2,d:2});const area=l=>l.reduce((n,p)=>n+p.w*p.d,0);
 assert.ok(Math.abs(area(stripsOf(cells))-area(cells))<1e-9);assert.ok(stripsOf(cells).length<cells.length);
});
test('a field dragged over a river bank keeps the dry ground right up to the water, and is planted as shown',()=>{
 const {g,t}=ageFixture(0,2);t.seeds=900;t.cultivated=['grain'];const n=Math.round(Math.sqrt(g.world.heights.length)),step=g.world.size/(n-1);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(-g.world.size/2+i*step+(-g.world.size/2+j*step)*.4>70)g.world.heights[j*n+i]=-6;g.rebuildWalk();
 const a={x:20,z:62},b={x:62,z:90},plan=planPaintedFields(g,rectCells(a,b),0);assert.ok(plan.blocked>10&&plan.fields.length>=1);
 const shown=plantedCells(plan),wet=c=>g.height(c.x,c.z)<g.waterAt(c.x,c.z);assert.ok(shown.length>60&&!shown.some(wet));
 const dry=plan.cells.filter(c=>!c.issue).length;assert.ok(shown.length>=dry*.95,`${shown.length} of ${dry} dry cells are used`);
 const placed=placePaintedFields(g,plan,0);assert.equal(placed.length,plan.fields.length);
 const farms=g.state.buildings.filter(b=>b.type==='farm'&&b.shape);assert.equal(farms.reduce((k,f)=>k+[...f.shape.bits].filter(x=>x==='1').length,0),shown.length,'what was shown is what is planted');
});
test('a trimmed field with a tree and a loose stone in it is laid, cleared first, and survives a save',()=>{
 const {g,t}=ageFixture(0,2);t.seeds=900;t.cultivated=['grain'];const house=g.makeBld('house',40,76,0);g.state.buildings.push(house);
 for(const [kind,x,z] of [['tree',26,68],['stone',30,84]])g.state[kind==='tree'?'trees':'stones'].push({id:g.id(),kind,x,y:4,z,amount:12,maxAmt:12,regenT:0,scale:1,rich:1});
 const plan=planPaintedFields(g,rectCells({x:20,z:62},{x:58,z:92}),0);assert.ok(plan.blocked>0);const placed=placePaintedFields(g,plan,0);assert.equal(placed.length,plan.fields.length,'every field shown is laid');
 assert.ok(g.state.buildings.some(b=>b.type==='farm'&&b.sitePreparation?.resources.length===2));saved(g);
});
