import test from'node:test';import assert from'node:assert/strict';import * as THREE from'three';
// Match the live entry point. Loading the fleet before the game traverses a
// coastal trade cycle before its shared commissioning constants are initialized.
import '../src/game/sim.ts';
import{SHIP_DESIGNS,DESIGN_IDS}from'../src/game/navalClasses.ts';
import{HULL_RECIPES,SHIP_HULL_BUDGET}from'../src/scene/shipHulls.ts';
import{HullFleet,hullClassGeometry,HULL_ART}from'../src/scene/hullFleet.ts';
test('every dock ship design has its own distinct hull recipe inside the vertex budget and its advisory envelope',()=>{
 const sigs=new Set(),counts=new Set();
 for(const id of DESIGN_IDS){const d=SHIP_DESIGNS[id],rc=HULL_RECIPES[id];assert.ok(rc,id+' has a recipe');assert.equal(rc.length,d.length);assert.equal(rc.beam,d.beam);
  const{id:_,tone,...shape}=rc;sigs.add(JSON.stringify(shape));
  const g=hullClassGeometry(id);try{const n=g.getAttribute('position').count;counts.add(n);assert.ok(n>0&&n<=SHIP_HULL_BUDGET.maximumVertices,id+' vertices '+n);assert.ok(n%3===0);g.computeBoundingBox();const s=g.boundingBox.getSize(new THREE.Vector3());
   assert.ok(s.z<=d.length+1e-6&&s.x<=d.beam+1e-6,id+' within envelope '+s.toArray());assert.ok(d.length-s.z<1.2,id+' fills its length');
   for(let i=0;i<g.getAttribute('position').array.length;i++)assert.ok(Number.isFinite(g.getAttribute('position').array[i]));
   const nrm=g.getAttribute('normal');let down=0;for(let i=0;i<nrm.count;i++)if(nrm.getY(i)<-.7)down++;assert.ok(down>0,id+' has a keel facing down');
  }finally{g.dispose();}}
 assert.equal(sigs.size,DESIGN_IDS.length,'all recipes differ');assert.equal(counts.size,DESIGN_IDS.length,'all geometries differ in size');
 const len=id=>SHIP_DESIGNS[id].length;assert.ok(len('greatGalley')>len('galley')&&len('sunCog')>len('knarr'));
 assert.ok(HULL_RECIPES.sunCog.freeboard>1.2&&HULL_RECIPES.sunCog.strakes>=6&&HULL_RECIPES.sunCog.lap>0,'cog is tall with clinker rows');
 assert.ok(HULL_RECIPES.galley.features.some(f=>f.k==='ram')&&HULL_RECIPES.greatGalley.features.filter(f=>f.k==='mast').length===2&&HULL_RECIPES.galley.features.some(f=>f.k==='yard'&&f.pitch===undefined),'galleys have ram, oars and square sails, as the trireme had');
});
test('fleet draws each commissioned design with its own instanced mesh, keeps base classes, and the legacy ferry stays with the old mesh',()=>{
 const scene=new THREE.Scene(),fleet=new HullFleet(scene,new THREE.MeshStandardMaterial());
 const boats=[{id:1,team:0,hullClass:'freightPunt',hp:420,capacity:8,x:0,z:0,facing:0},{id:2,team:0,hullClass:'freightPunt',hp:420,capacity:8,x:10,z:0,facing:0},{id:3,team:0,hullClass:'freightPunt',hp:420,capacity:8,x:20,z:0,facing:0},{id:4,team:0,hp:300,capacity:5,x:30,z:0,facing:0},{id:5,team:0,hp:300,capacity:5,x:40,z:0,facing:0}];
 const vessels=[{boatId:2,design:'sunCog'},{boatId:3,design:'greatGalley'},{boatId:4,design:'riverPatrol'}];
 const g={state:{boats,naval:{vessels}},waterAt:()=>0,exploredAt:()=>true};fleet.sync(g);
 const used=Object.fromEntries([...fleet.meshes].map(([k,m])=>[k,m.count]));
 assert.deepEqual(used,{scoutCanoe:0,freightPunt:1,sunCog:1,greatGalley:1,riverPatrol:1});
 assert.equal(fleet.recipeOf(g,boats[4]),undefined,'plain ferry is not a fleet hull');
 for(const[m,owners]of fleet.pickingSources())assert.equal(owners.length,m.count);
 assert.equal(new Set([...fleet.meshes.values()].map(m=>m.geometry)).size,fleet.meshes.size);
 fleet.dispose();assert.equal(scene.children.length,0);
});
test('the new ships are the default, the ones before stay a choice, and both know every trade ship',async()=>{
 const S=await import('../src/scene/shipSet.ts'),{TradeVisualLayer}=await import('../src/scene/tradeVisualLayer.ts');assert.equal(S.loadShipSet(),'new');globalThis.location={search:'?ships=old'};try{assert.equal(S.loadShipSet(),'old');}finally{delete globalThis.location;}
 const a=new TradeVisualLayer(new THREE.Scene(),'new'),b=new TradeVisualLayer(new THREE.Scene(),'old');assert.deepEqual([...a.boats.keys()].sort(),[...b.boats.keys()].sort());
 for(const id of a.boats.keys()){const box=m=>{const g=m.geometry;g.computeBoundingBox();return g.boundingBox.getSize(new THREE.Vector3());},p=box(a.boats.get(id)),q=box(b.boats.get(id));assert.ok(Math.abs(p.z-q.z)<1.6&&Math.abs(p.x-q.x)<.9,`${id} ${p.x.toFixed(1)}/${q.x.toFixed(1)} ${p.z.toFixed(1)}/${q.z.toFixed(1)}`);}
 a.dispose();b.dispose();
});
