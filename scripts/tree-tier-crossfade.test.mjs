import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BotanicalForest,FOREST_LOD,tierLevels,tierHalfWidth} from '../src/scene/botanicalForest.ts';
import {DEFAULT_SITE} from '../src/scene/botanicalSpecies.ts';
// Tree tier hand-over: inside a boundary band a tree is in two tiers (dithered cross-fade); everywhere else in exactly one. No pop.

test('tier levels: one level outside every band, two inside, never none, never skipping a tier',()=>{
 const heroD=46,d0=100,d1=290;let two=0,total=0;
 for(let d=0;d<=500;d+=.5){
  const lv=tierLevels(d,heroD,d0,d1),n=[lv.hero,lv.full,lv.mid,lv.far].filter(Boolean).length;
  assert.ok(n>=1&&n<=2,`d=${d} draws ${n} levels`);total++;if(n===2)two++;
  if(n===2){const order=[lv.hero,lv.full,lv.mid,lv.far],i=order.indexOf(true),j=order.lastIndexOf(true);assert.equal(j-i,1,'only neighbouring tiers overlap');}
 }
 assert.ok(two/total<.18,`doubled draw stays small (${(two/total*100).toFixed(1)}% of distances)`);
 assert.ok(tierLevels(0,heroD,d0,d1).hero&&tierLevels(10000,heroD,d0,d1).far);
});
test('tier band: half width is bounded and grows with distance',()=>{
 assert.equal(tierHalfWidth(5),2);assert.equal(tierHalfWidth(1000),9);assert.ok(tierHalfWidth(100)>tierHalfWidth(40));
});
test('a tree on the 70 m / 200 m boundary is placed in both tiers; far from it, in one',()=>{
 const scene=new THREE.Scene(),f=new BotanicalForest(scene,{seed:3,siteAt:()=>DEFAULT_SITE,baseFormAt:()=>({base:'broadleaf',kind:'mixed-woodland'}),nearMetres:{low:28,med:75,high:115},farMetres:700,lowFarMetres:420,stumpHeightScale:.075});
 const ctx={quality:'high',camera:{x:0,z:0},known:()=>true,winter:0,autumn:0,snow:0};
 const d0=115*FOREST_LOD.fullFraction,d1=115*FOREST_LOD.midFraction;
 const count=()=>{let full=0,mid=0;for(const b of scene.children)if(b.isInstancedMesh&&/-t0$/.test(b.name))full+=b.count;else if(b.isInstancedMesh&&/-t1$/.test(b.name))mid+=b.count;return {full,mid};};
 const mk=x=>[{id:1,x,y:0,z:0,amount:20,scale:1,regenT:0}];
 f.sync(mk(d0),ctx);let c=count();assert.equal(c.full,1,'on the full/mid boundary: full');assert.equal(c.mid,1,'on the full/mid boundary: mid too');
 f.sync(mk(d0*.5),ctx);c=count();assert.equal(c.full,0);assert.equal(c.mid,0,'well inside: hero tier only');
 f.sync(mk((d0+d1)/2),ctx);c=count();assert.equal(c.full,0);assert.equal(c.mid,1,'between boundaries: mid only');
 f.sync(mk(d1),ctx);c=count();assert.equal(c.mid,1,'on the mid/far boundary: mid');assert.equal(f.far[0].count+f.far[1].count,1,'on the mid/far boundary: far crown too');
});
test('materials carry the dither: near tiers and far crowns discard by screen-door against the eye distance',()=>{
 const scene=new THREE.Scene(),f=new BotanicalForest(scene,{seed:3,siteAt:()=>DEFAULT_SITE,baseFormAt:()=>({base:'broadleaf',kind:'mixed-woodland'}),nearMetres:{low:28,med:75,high:115},farMetres:700,lowFarMetres:420,stumpHeightScale:.075});
 f.sync([{id:1,x:10,y:0,z:0,amount:20,scale:1,regenT:0}],{quality:'high',camera:{x:0,z:0},known:()=>true,winter:0,autumn:0,snow:0});
 f.sync([{id:2,x:52,y:0,z:0,amount:20,scale:1,regenT:0}],{quality:'high',camera:{x:0,z:0},known:()=>true,winter:0,autumn:0,snow:0});
 const m=scene.children.find(o=>o.isInstancedMesh&&/-t0$/.test(o.name)).material,far=f.far[0].material;
 assert.equal(m.customProgramCacheKey(),'botanical-v2-tierfade');assert.match(far.customProgramCacheKey(),/far-v4/);
 for(const mat of [m,far]){const sh={uniforms:{},vertexShader:'uniform float uTime;uniform float uWind;attribute float aLeaf;attribute float aShed;attribute vec2 iState;\n#include <color_vertex>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'void main() {\n#include <normal_fragment_begin>\n#include <color_fragment>\n#include <lights_fragment_end>\n}'};mat.onBeforeCompile(sh,null);
  assert.match(sh.fragmentShader,/discard/);assert.ok(sh.uniforms.uTierEye);}
});
