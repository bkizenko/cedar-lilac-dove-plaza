// L1: one differing shift gives close words; a differing replacement bucket gives unrelated words (design section 11).
import test from 'node:test';import assert from 'node:assert/strict';
import {word,CONCEPTS,editDistance,replacementSlot,distance} from '../src/game/languages/index.ts';

const base=(stock,feats={})=>{const f=Array(16).fill(0);for(const [k,v] of Object.entries(feats))f[k]=v;return{stock,feats:f};};
test('same stock and one differing shift: words stay within a small edit distance',()=>{
 for(let stock=0;stock<7;stock++)for(let slot=0;slot<8;slot++)for(let v=1;v<4;v++){
  const a=base(stock),b=base(stock,{[slot]:v});let max=0,sum=0;
  for(const c of CONCEPTS){const d=editDistance(word(a,c),word(b,c));max=Math.max(max,d);sum+=d;}
  assert.ok(sum/CONCEPTS.length<=2.5,`stock ${stock} slot ${slot+1}=${v}: mean ${sum/CONCEPTS.length}`);
  assert.ok(max<=6,`stock ${stock} slot ${slot+1}=${v}: max ${max}`);
 }
});
test('a differing replacement bucket gives unrelated words, other buckets stay equal',()=>{
 for(let stock=0;stock<7;stock++){
  const a=base(stock),b=base(stock,{13:2});let hit=0,total=0,sum=0,other=0;
  for(const c of CONCEPTS){const d=editDistance(word(a,c),word(b,c));if(replacementSlot(c)===13){total++;sum+=d;if(d>=3)hit++;}else other+=d;}
  assert.equal(other,0,'concepts outside the bucket are untouched');
  assert.ok(total>=20&&total<=40,'a bucket covers about a quarter: '+total);
  assert.ok(sum/total>=4&&hit/total>0.8,`stock ${stock}: mean ${sum/total}, unrelated share ${hit/total}`);
 }
});
test('the glossary example: same concept next door, two valleys on, and across the sea',()=>{
 const home=base(0),next=base(0,{0:1}),far=base(0,{0:2,5:1,2:1,7:1}),sea=base(8,{});
 const w=c=>[home,next,far,sea].map(g=>word(g,c));
 const rows=CONCEPTS.map(w);
 const mean=(i)=>rows.reduce((s,r)=>s+editDistance(r[0],r[i]),0)/rows.length;
 assert.ok(mean(1)<mean(2)&&mean(2)<mean(3),[mean(1),mean(2),mean(3)].join(' '));
 assert.ok(distance(home,sea)>=0.8);
});
