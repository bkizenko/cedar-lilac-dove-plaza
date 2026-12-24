import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BotanicalForest} from '../src/scene/botanicalForest.ts';
import {DEFAULT_SITE,SPECIES_IDS} from '../src/scene/botanicalSpecies.ts';

function woodland(){
 const scene=new THREE.Scene();
 const forest=new BotanicalForest(scene,{seed:3,siteAt:()=>DEFAULT_SITE,baseFormAt:()=>({base:'broadleaf',kind:'mixed-woodland'}),
  nearMetres:{low:28,med:75,high:115},farMetres:700,lowFarMetres:420,stumpHeightScale:.075,
  ecology:{plan:id=>({species:SPECIES_IDS[(id-1)%12],variant:0,size:1})}});
 const ctx={quality:'high',camera:{x:0,z:0},known:()=>true,winter:0,autumn:0,snow:0};
 const trees=Array.from({length:12},(_,i)=>({id:i+1,x:6+i*2,y:0,z:i%2*4,amount:20,scale:1,regenT:0}));
 const detailed=()=>scene.children.filter(o=>o.isInstancedMesh&&/-t[02]$/.test(o.name));
 const bytes=()=>detailed().reduce((sum,o)=>sum+[o.geometry.index,...Object.values(o.geometry.attributes),o.instanceMatrix,o.instanceColor].reduce((n,a)=>n+(a?.array.byteLength??0),0),0);
 return {scene,forest,ctx,trees,detailed,bytes};
}

test('panning away releases idle high-detail meshes and their geometry; coming back restores the same bark and pick IDs',()=>{
 const {forest,ctx,trees,detailed,bytes}=woodland();
 const start=forest.sync(trees,ctx),initial=bytes();
 const snapshot=()=>detailed().map(o=>[o.name,o.count,o.geometry.index.count,...o.geometry.attributes.position.array.slice(0,12),...o.instanceMatrix.array.slice(0,16)]);
 const close=snapshot();
 assert.equal(start.heroTrees,12);
 let disposed=0;
 for(const o of detailed())o.geometry.addEventListener('dispose',()=>disposed++);
 ctx.camera.x=400;
 const far=forest.sync(trees,ctx);
 assert.equal(far.farCanopies,12);
 assert.equal(bytes(),initial,'short moves should keep batches warm');
 for(let i=0;i<48;i++)forest.sync(trees,ctx);
 console.log('Detailed forest typed-array bytes, close then distant',initial,bytes());
 assert.equal(bytes(),0);
 assert.equal(disposed,12);
 ctx.camera.x=0;
 forest.sync(trees,ctx);
 assert.deepEqual(snapshot(),close);
 const ids=forest.pickingSources().flatMap(x=>x.resourceIds).sort((a,b)=>a-b);
 assert.deepEqual(ids,trees.map(t=>t.id));
 forest.dispose();
});

test('far trees outside the frustum never allocate variation records until first seen',()=>{
 const {forest,ctx,trees}=woodland();
 const distant=Array.from({length:4000},(_,i)=>({...trees[i%12],id:i+1,x:300+i%200,z:Math.floor(i/200)*3}));
 forest.sync(distant,{...ctx,inView:()=>false});
 console.log('Offscreen cached variations',forest.recs.size);
 assert.equal(forest.recs.size,0);
 const visible=forest.sync(distant,{...ctx,inView:(x,z)=>x===300});
 assert.equal(visible.farCanopies,20);
 assert.equal(forest.recs.size,20);
 forest.dispose();
});
