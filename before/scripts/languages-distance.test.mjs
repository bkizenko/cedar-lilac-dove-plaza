// L1: distance rises with map distance between homes; symmetric; 0 to itself; outland >= .8 (design section 11).
import test from 'node:test';import assert from 'node:assert/strict';
import {sampleGenome,distance,explainDistance,outlandGenome,differingSlots} from '../src/game/languages/index.ts';

test('symmetric, zero to itself, bounded',()=>{
 for(let s=1;s<=30;s++){const a=sampleGenome(s,0,0,{x:0,z:0},'a'),b=sampleGenome(s,0,1,{x:s*40,z:90},'b');
  assert.equal(distance(a,a),0);assert.equal(distance(a,b),distance(b,a));const d=distance(a,b);assert.ok(d>=0&&d<=1);}
 const a={stock:1,feats:Array(16).fill(0)},b={stock:2,feats:[1,...Array(15).fill(0)]};
 assert.ok(Math.abs(distance(a,b)-(0.35+0.65/16))<1e-9);
 assert.match(explainDistance(a,b),/different sound stock; 1 of 16 habits differ/);
});
test('mean distance rises with map distance between homes',()=>{
 const bands=[30,100,400,900,1800,3200,6400],means=[];
 for(const r of bands){let sum=0,n=0;for(let s=1;s<=120;s++){const ang=s*2.399,a=sampleGenome(s,0,0,{x:0,z:0},''),b=sampleGenome(s,0,1,{x:Math.cos(ang)*r,z:Math.sin(ang)*r},'');sum+=distance(a,b);n++;}means.push(sum/n);}
 for(let i=1;i<means.length;i++)assert.ok(means[i]>means[i-1],`band ${bands[i]}: ${means.map(m=>m.toFixed(3))}`);
 assert.ok(means[0]<0.1&&means[6]>0.6,means.map(m=>m.toFixed(3)).join(' '));
});
test('nearby homes read mostly the same habits',()=>{
 let same=0,n=0;for(let s=1;s<=60;s++){const a=sampleGenome(s,0,0,{x:0,z:0},''),b=sampleGenome(s,0,1,{x:30,z:20},'');same+=16-differingSlots(a,b);n+=16;}
 assert.ok(same/n>0.9,String(same/n));
});
test('outland languages are at least .8 from every map language',()=>{
 for(let s=1;s<=60;s++){const o=outlandGenome(s,9,'arr'+s,1040,'Far');assert.ok(o.stock>=7&&Math.hypot(o.home.x,o.home.z)>520);
  for(let k=0;k<8;k++){const m=sampleGenome(s,0,k,{x:k*130-500,z:k*70-250},'m');assert.ok(distance(o,m)>=0.8,`${s}/${k}: ${distance(o,m)}`);assert.equal(distance(o,m),distance(m,o));}}
});
