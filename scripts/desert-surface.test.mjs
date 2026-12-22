import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {generateWorld} from '../src/game/worldgen.ts';
import {PROVINCE_KINDS} from '../src/game/ecologicalProvinces.ts';
import {biomeSurfaceAttributes,biomeDressingCandidates,villageLawnPoints} from '../src/scene/biomeSceneLayer.ts';
import {riverGreen} from '../src/scene/desertSurface.ts';
import {desertTree} from '../src/scene/botanicalForest.ts';
import {TerrainSurface} from '../src/scene/terrainSurface.ts';

test('a real desert maps the irrigable bank and dry interior to different material channels',()=>{
 const world=generateWorld(47,21,{preset:'desert',size:1040,startSiteVersion:1,mountainVersion:1,forestEcologyVersion:1,geologyVersion:1});
 assert.equal(world.mapgen.preset,'desert');
 const grid=world.ecology,vertices=[];
 for(let i=0;i<grid.kinds.length;i++)vertices.push(((i%grid.width+.5)/grid.width-.5)*grid.size,0,((Math.floor(i/grid.width)+.5)/grid.width-.5)*grid.size);
 const pos=new THREE.Float32BufferAttribute(vertices,3),before=pos.array.slice();
 const {cover,material}=biomeSurfaceAttributes(grid,pos,true);
 let green=0,dry=0;
 for(let i=0;i<grid.kinds.length;i++){
  const kind=PROVINCE_KINDS[grid.kinds[i]],fringe=material[i*4+3];
  assert.ok(Number.isFinite(fringe)&&fringe>=0&&fringe<=1);
  if(kind==='arid'&&grid.freshwaterDistanceMeters[i]>55){
   assert.equal(fringe,0);assert.ok(cover[i*4+2]>.9);dry++;
  }
  if((kind==='meadow'||kind==='wetland')&&fringe>.55)green++;
 }
 assert.ok(green>0&&dry>0);
 assert.deepEqual(pos.array,before);
 assert.equal(riverGreen(0,.1,.8),0);
 assert.equal(riverGreen(80,.9,.8),0);
 assert.ok(riverGreen(4,.7,.7)>riverGreen(31,.7,.7));
 assert.ok(biomeSurfaceAttributes(grid,pos).material.every((v,i)=>i%4!==3||v===1));
});

test('desert wind and floodplain shaders are isolated from existing worlds on both render paths',()=>{
 const surface=new TerrainSurface(new Float32Array(4),12,70);
 surface.lightmap={texture:new THREE.Texture(),dispose(){this.texture.dispose();}};
 const mat=new THREE.MeshStandardMaterial();
 for(const painter of [true,false]){
  const compile=desert=>{
   surface.bind(mat,true,painter,desert);
   const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
   mat.onBeforeCompile(shader,null);
   return {key:mat.customProgramCacheKey(),...shader};
  };
  const ordinary=compile(false),dunes=compile(true);
  assert.notEqual(ordinary.key,dunes.key);
  assert.equal(dunes.uniforms.pWind,surface.painter.pWind);
  assert.equal((dunes.fragmentShader.match(/uniform vec2 pWind;/g)??[]).length,1);
  assert.equal((dunes.fragmentShader.match(/windRipple\(/g)??[]).length,2);
  assert.equal((dunes.fragmentShader.match(/floodplainColor\(/g)??[]).length,2);
  assert.doesNotMatch(ordinary.fragmentShader,/windRipple|floodplainColor|duneCover/);
  assert.equal(compile(false).fragmentShader,ordinary.fragmentShader);
 }
 mat.dispose();surface.dispose();
});

test('dry ground keeps scrub and stone, palm and willow groves stay beside freshwater',()=>{
 const world={size:240,mapgen:{preset:'desert'}},g={world,state:{seed:41,trees:[],buildings:[{x:0,z:0,w:4,d:4,hp:100}]},height:()=>2,waterAt:()=>0,exploredAt:()=>true};
 const field=v=>new Float32Array(100).fill(v);
 const grid={size:240,width:10,kinds:new Uint8Array(100).fill(PROVINCE_KINDS.indexOf('arid')),freshwaterDistanceMeters:field(140),moisture:field(.1),soil:field(.1),temperatureOffsetCelsius:field(5)};
 const player={x:0,z:0};
 for(const style of ['classic','painterly']){
  assert.equal(villageLawnPoints(g,player,style).length,0);
  const points=biomeDressingCandidates(g,grid,player,'high',style,{cover:()=>.7});
  assert.ok(points.length>0);
  assert.ok(points.every(p=>['drygrass','agave','pebbles','rocks','scrub'].includes(p.kind)));
 }
 const bank={waterDist:7,slope:.03,moisture:.7,soil:.8};
 assert.equal(desertTree('palm',bank,.4),'datePalm');
 assert.equal(desertTree('willow',bank,.4),'willow');
 assert.equal(desertTree('palm',{...bank,waterDist:150},.6),'acacia');
 assert.equal(desertTree('palm',{...bank,slope:.6},.6),'juniper');
});
