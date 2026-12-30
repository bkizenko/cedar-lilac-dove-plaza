/** A line through the hills: gentle for the train, open cuttings, bores where the hill is high, the same before and after the digging. */
import test from 'node:test';import assert from 'node:assert/strict';
import {planGrade,cuttings,BORE,inBore,alongRails,mouths} from '../src/game/railGrade.ts';import {levelAt} from '../src/game/excavation.ts';
const hill=(len,top,at=.5,wide=.18)=>{const n=Math.ceil(len/2)+1;return Float64Array.from({length:n},(_,i)=>10+top*Math.exp(-(((i/(n-1)-at)/wide)**2)));};
const steep=q=>{let m=0;for(let i=1;i<q.y.length;i++)m=Math.max(m,Math.abs(q.y[i]-q.y[i-1])/q.step);return m;};
const straight=len=>({x:Float64Array.from([0,len]),z:Float64Array.from([0,0]),s:Float64Array.from([0,len]),len});
test('flat land needs nothing',()=>{const q=planGrade(new Float64Array(90).fill(12),2);assert.equal(q.bores.length+q.cuts.length,0);assert.ok(q.y.every(y=>y===12));});
test('a high hill is bored, a low one cut; the way is far gentler than the land',()=>{
 const high=planGrade(hill(260,24),2);assert.equal(high.bores.length,1);assert.ok(high.cuts.length>=2);assert.ok(steep(high)<.17,`${steep(high)}`);const b=high.bores[0];assert.ok(b.s1-b.s0>40);assert.ok(inBore(high,130)&&!inBore(high,20));
 const low=planGrade(hill(260,6),2);assert.equal(low.bores.length,0);assert.ok(low.cuts.length>=1);assert.ok(Math.abs(high.y[0]-10)<.5&&Math.abs(high.y.at(-1)-10)<.5,'platforms lie on the land');
});
test('the boxes dug lie at the bed, end to end, and carry the line they belong to',()=>{
 const len=260,q=planGrade(hill(len,24),2),t=straight(len);let id=1;const l=cuttings(t,q,77,()=>id++);assert.ok(l.length>4&&l.every(c=>c.rail===77&&c.ramp===BORE.bank));
 for(const c of q.cuts)for(let s=c.s0+1;s<c.s1-1;s+=2){const p=alongRails(t,s),hit=l.map(c=>levelAt(c,p.x,p.z)).filter(h=>h.w>.999);assert.ok(hit.length,`at ${s}`);const y=q.y[Math.round(s/q.step)];assert.ok(hit.some(h=>Math.abs(h.y-y)<.5),`${hit.map(h=>h.y)} for ${y}`);}
 const m=mouths(t,q);assert.equal(m.length,2);assert.ok(Math.abs(m[0].yaw-Math.PI/2)<1e-6&&Math.abs(Math.sin(m[1].yaw)+1)<1e-6,'both look into the hill');
});
