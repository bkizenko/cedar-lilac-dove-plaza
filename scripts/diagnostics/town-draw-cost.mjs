// What a town of 300 homes costs to draw, through the real building layer: node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/town-draw-cost.mjs [repo root to measure]
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';
const root=resolve(process.argv[2]??'.'),at=p=>import(pathToFileURL(join(root,p)).href);
const THREE=await at('node_modules/three/build/three.module.js'),{CarvedBuildingLayer,BUILDING_DETAIL_BUDGET}=await at('src/scene/carvedBuildingLayer.ts'),{presetSkin}=await at('src/scene/civSkin.ts');
const rows=[];
for(const era of [4,5,6,7,10])for(const civ of ['brythen','nilemark','hanrei']){
 const list=[];for(let i=0;i<300;i++){const a=i*2.399963,r=4.1*Math.sqrt(i+3);list.push({worldSeed:11,id:i+1,type:i%6===5?'hut':'house',era,skin:presetSkin(civ),settlementSeed:1,footprint:{w:5.4,d:5.2},prosperity:[.2,.5,.8][i%3],storeys:i%6===5?1:1+i%(era>6?6:4),x:Math.cos(a)*r,y:0,z:Math.sin(a)*r,yaw:0});}
 const scene=new THREE.Scene(),layer=new CarvedBuildingLayer(scene),t0=performance.now();layer.sync(list,new THREE.Vector3(30,42,40),undefined,{...BUILDING_DETAIL_BUDGET.high,focus:{x:0,z:0}});const ms=performance.now()-t0,s=layer.stats();
 let bytes=0,shadow=0;scene.traverse(o=>{if(!o.isMesh||!o.visible||(!o.count&&!o.isBatchedMesh))return;const g=o.geometry;for(const k of Object.keys(g.attributes))bytes+=g.attributes[k].array.byteLength;if(g.index)bytes+=g.index.array.byteLength;if(o.castShadow&&o.isBatchedMesh)shadow+=(layer.close?.triangles??0);else if(o.castShadow)shadow+=o.count*(g.index?g.index.count:g.attributes.position.count)/3;});
 rows.push({age:era,people:civ,draws:s.drawCalls,triangles:Math.round(s.triangles),shadowTriangles:Math.round(shadow),meshMB:+(bytes/1048576).toFixed(2),buildMs:Math.round(ms)});layer.dispose();}
console.table(rows);const m=k=>Math.round(rows.reduce((a,r)=>a+r[k],0)/rows.length*100)/100;console.log(JSON.stringify({draws:m('draws'),triangles:m('triangles'),shadowTriangles:m('shadowTriangles'),meshMB:m('meshMB'),buildMs:m('buildMs')}));
