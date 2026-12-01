// C1 civ vigour (claude/DESIGN-languages-civs-settlements.md 4.1, test civs-vigour): each cause maps to one measured input,
// vigour is 0..1, a healthy society is near 1, no people is 0, and the function is deterministic.
import test from 'node:test';import assert from 'node:assert/strict';
import {vigourOf,stressOf,VIGOUR_RULES,VIGOUR_TERMS,trendOf} from '../src/game/civs/index.ts';

const healthy={foodSeconds:900,housing:.6,unrest:5,weariness:0,legitimacy:80,halls:3,peakHalls:3,pop:30};
const only={
 food:{foodSeconds:0},housing:{housing:1.2},unrest:{unrest:100},weariness:{weariness:100},legitimacy:{legitimacy:10},halls:{halls:1,peakHalls:3},
};

test('a healthy society has full vigour and no causes',()=>{
 const r=vigourOf(healthy);assert.equal(r.vigour,1);assert.deepEqual(r.causes,[]);
 for(const t of r.terms)assert.equal(t.stress,0,t.term);
});
test('each term moves vigour by exactly its weight times gain, and is the one named cause',()=>{
 const R=VIGOUR_RULES;
 for(const term of VIGOUR_TERMS){
  const i={...healthy,...only[term]},r=vigourOf(i),s=stressOf(i);
  assert.ok(s[term]>0,term);for(const o of VIGOUR_TERMS)if(o!==term)assert.equal(s[o],0,`${term} leaks into ${o}`);
  const want=Math.max(0,1-R.weights[term]*s[term]*R.gain);
  assert.ok(Math.abs(r.vigour-want)<1e-9,`${term}: ${r.vigour} vs ${want}`);
  assert.equal(r.causes.length,1,term);assert.ok(r.causes[0].length>3);
 }
 assert.ok(Math.abs(VIGOUR_TERMS.reduce((n,t)=>n+R.weights[t],0)-1)<1e-9,'weights sum to 1');
});
test('causes name the three biggest terms, largest first; vigour stays within 0..1',()=>{
 const bad={foodSeconds:0,housing:1.3,unrest:90,weariness:80,legitimacy:20,halls:0,peakHalls:4,pop:12};
 const r=vigourOf(bad);assert.equal(r.causes.length,3);assert.ok(r.vigour>=0&&r.vigour<=1);
 const costs=r.terms.slice().sort((a,b)=>b.cost-a.cost).slice(0,3).map(t=>t.text);assert.deepEqual(r.causes,costs);
});
test('two serious troubles together are enough to fail; one alone is not',()=>{
 assert.ok(vigourOf({...healthy,foodSeconds:0}).vigour>.5);
 assert.ok(vigourOf({...healthy,foodSeconds:0,weariness:90,halls:1,peakHalls:3}).vigour<.45);
});
test('no living people is zero vigour with its own cause; garbage inputs never give NaN',()=>{
 const r=vigourOf({...healthy,pop:0});assert.equal(r.vigour,0);assert.match(r.causes[0],/no living people/);
 const n=vigourOf({foodSeconds:NaN,housing:NaN,unrest:NaN,weariness:NaN,legitimacy:NaN,halls:0,peakHalls:0,pop:5});assert.ok(Number.isFinite(n.vigour)&&n.vigour>=0&&n.vigour<=1);
});
test('deterministic, and the trend is smoothed and bounded',()=>{
 assert.deepEqual(vigourOf(healthy),vigourOf({...healthy}));
 assert.equal(trendOf(0,.5,.5),0);assert.ok(trendOf(0,.8,.4)<0);assert.equal(trendOf(1,0,1),1);assert.equal(trendOf(-1,1,0),-1);
});
