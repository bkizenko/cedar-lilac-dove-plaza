/** THIN three.js adapter for Option H carved buildings — UNEXECUTED.
 * node_modules/three were unavailable in the authoring environment, so this
 * file has only been type-read against the three r185 API from memory; it has
 * never been run, rendered or profiled. All structure, triangle and colour
 * logic lives in the pure, tested modules (buildingFamilies, carvedMesh,
 * carvedPalette); this file only wraps their arrays.
 *
 * Plan (mirrors TowerPlatformLayer/instanceCapacity patterns):
 *  - ONE shared MeshStandardMaterial (vertex colours + one 256² grain map,
 *    grain strength per vertex) for every carved building.
 *  - One InstancedMesh per resident (variant key x LOD tier); buildings using
 *    the same variant share geometry. Beyond the far LOD, one instanced
 *    solid low-poly impostor draw serves every distant building.
 *  - Nothing is created unless the caller selects the 'optionH' render style (src/game/graphics.ts);
 *    the classic renderer remains the default and the fallback. */
import * as THREE from 'three';
import {carvedSnowUniform,patchSnowShader} from './roofSnow';
import {partsAtLod,renderTierForDistance,type BuildingSpec,type LodTier,type PartAnim,type RenderTier} from './buildingParts';
import {getBuildingGrammar} from './buildingFamilies';
import {getBuildingMute} from './buildingDetail';
import {carvedVariantFor,prosperityTier,skinKeyPart,variantSpec,type CarvedBuildingInput} from './buildingStyleMap';
import {buildCarvedMesh,impostorCard,IMPOSTOR_TRIANGLES,type CarvedMeshData} from './carvedMesh';
import {BUILDINGS} from '../game/constants';
import {warehouseModules} from './carvedLines';
import {CARVED_GRAIN,CARVED_LIGHT_RIG,getCarvedPalette,specSwatch,woodGrainPixels} from './carvedPalette';
import {ensureInstanceCapacity} from './instanceCapacity';
import {CARD_ATTRIBUTE,cardRoofAttribute,createCardMaterial} from './build3d/cards';
import {buildingWeather,generateMaterialSet,getBuildingTextureMode,patchBuildingShader,textureSizeFor,BUILDING_SHADER_KEY,LAYER_COUNT} from './buildingTextures';
import {getDetailLevel} from '../game/detailLevel';

export const CARVED_LAYER_RULES=Object.freeze({maximumBuckets:192,initialInstances:16,cardInitialInstances:256,keyCache:4096,specCache:640});
/** Keep the nearest actual settlement detail, rather than paying for every building at the
 * highest tier merely because a dense city fits inside the standard distance bands. */
export type BuildingDetailBudget={near:number;mid:number;solid:number;focus?:{x:number;z:number}};
export const BUILDING_DETAIL_BUDGET:Record<'low'|'med'|'high',BuildingDetailBudget>={
 low:{near:20,mid:44,solid:88},med:{near:36,mid:72,solid:128},high:{near:64,mid:112,solid:176},
};
export function budgetBuildingTier(tier:RenderTier,rank:number,budget?:BuildingDetailBudget):RenderTier{
 if(!budget)return tier;
 return Math.max(tier,rank>=budget.solid?3:rank>=budget.mid?2:rank>=budget.near?1:0) as RenderTier;
}

/** Building as seen by the layer: stable generator input plus placement.
 * `y` is the terrain-contact level (Grok's grounding/foundation query). */
export type CarvedInstance=CarvedBuildingInput&{x:number;y:number;z:number;yaw:number;progress?:number;
 /** Angular speed (rad/s, signed) of this building's rotors (water wheel, sails) from the live simulation: 0 stands still. */
 spin?:number;
 /** F8 forces layer: slight tilt (radians) of a Strained or Failing building, from forcesVisuals.buildingLean. Absent = upright. */
 lean?:{pitch:number;roll:number};
 /** Length against the drawn one: a wall piece laid along its own line (game/wallCurve.ts). */stretch?:number};

const srgbToLinear=(c:number)=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);

/** Wrap pure mesh arrays. Vertex colours are authored in sRGB and converted
 * to linear here because three treats colour attributes as linear. */
export function carvedGeometry(data:CarvedMeshData):THREE.BufferGeometry{
 const g=new THREE.BufferGeometry(),lin=new Float32Array(data.colors.length);
 for(let i=0;i<lin.length;i++)lin[i]=srgbToLinear(data.colors[i]);
 g.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
 g.setAttribute('normal',new THREE.BufferAttribute(data.normals,3));
 g.setAttribute('uv',new THREE.BufferAttribute(data.uvs,2));
 g.setAttribute('color',new THREE.BufferAttribute(lin,3));
 g.setAttribute('grain',new THREE.BufferAttribute(data.grain,1));
 g.setAttribute('bm',new THREE.BufferAttribute(data.bm,4,true));
 g.computeBoundingSphere();g.computeBoundingBox();
 return g;
}

let sharedGrain:THREE.DataTexture|null=null;
export function carvedGrainTexture():THREE.DataTexture{
 if(sharedGrain)return sharedGrain;
 const size=CARVED_GRAIN.textureSize,t=new THREE.DataTexture(woodGrainPixels(size),size,size,THREE.RGBAFormat);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 sharedGrain=t;return t;
}

/** Shared uniforms of the per-material texture set: two layered atlases (albedo+height, roughness+cavity+stain), mode, bump scale, season weather. */
export const BUILDING_TEX={a:{value:null as THREE.DataArrayTexture|null},b:{value:null as THREE.DataArrayTexture|null},set:{value:1},bump:{value:0},wet:{value:0},sun:{value:.4},moss:{value:.5},size:0};
const texCache=new Map<number,[THREE.DataArrayTexture,THREE.DataArrayTexture]>();
/** Build (or reuse) the layered atlases for a size and bind them. Only the active size stays resident on the GPU; others are disposed. */
export function useBuildingTextureSize(size:number){
 if(BUILDING_TEX.size===size&&BUILDING_TEX.a.value)return;
 for(const [k,t] of texCache)if(k!==size){t[0].dispose();t[1].dispose();texCache.delete(k);}
 let t=texCache.get(size);
 if(!t){const set=generateMaterialSet(size),mk=(d:Uint8Array)=>{const x=new THREE.DataArrayTexture(d,size,size,LAYER_COUNT);x.format=THREE.RGBAFormat;x.type=THREE.UnsignedByteType;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.colorSpace=THREE.NoColorSpace;x.magFilter=THREE.LinearFilter;x.minFilter=THREE.LinearMipmapLinearFilter;x.generateMipmaps=true;x.anisotropy=4;x.needsUpdate=true;return x;};t=[mk(set.a),mk(set.b)];texCache.set(size,t);}
 BUILDING_TEX.a.value=t[0];BUILDING_TEX.b.value=t[1];BUILDING_TEX.size=size;
}
/** Per-frame/at-sync refresh of the texture uniforms from the Detail option, the legacy switch and the season weather. */
export function refreshBuildingTextures(bump:boolean){
 const legacy=getBuildingTextureMode()==='legacy';BUILDING_TEX.set.value=legacy?0:1;
 if(!legacy)useBuildingTextureSize(textureSizeFor(getDetailLevel()));
 BUILDING_TEX.bump.value=!legacy&&bump?2.2:0;BUILDING_TEX.wet.value=buildingWeather.wet;BUILDING_TEX.sun.value=buildingWeather.sun;BUILDING_TEX.moss.value=buildingWeather.moss;
}
/** The single shared carved material: vertex colour x grain map, where the
 * per-vertex `grain` attribute (palette grain strength) blends the map in. */
export function createCarvedMaterial():THREE.MeshStandardMaterial{
 refreshBuildingTextures(false);
 const m=new THREE.MeshStandardMaterial({vertexColors:true,map:carvedGrainTexture(),roughness:.86,metalness:0});
 m.name='carved-h-shared';m.shadowSide=THREE.FrontSide; // the rebuilt buildings are open shells: their outside must throw the shadow
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float grain;\nvarying float vGrain;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGrain=grain;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGrain;');  // the map_fragment replacement (legacy grain, or the per-material set) lives in patchBuildingShader
  patchBuildingShader(shader as never,BUILDING_TEX as never);
  patchSnowShader(shader);
 };
 m.customProgramCacheKey=()=>'carved-h-grain-snow-v3-'+BUILDING_SHADER_KEY+(m.bumpMap?'-bump':'');
 return m;
}

/** An above-ground fourteen-triangle roofed volume for distant/overflow structures.
 * Opaque crossed planes used to look like giant square boards when an instance
 * was demoted by distance or the city budget, even close to the camera. These
 * walls and gable faces instead maintain a solid world-space silhouette. */
export function impostorGeometry():THREE.BufferGeometry{
 const p:number[]=[],c:number[]=[];
 type V=[number,number,number];
 const a:V=[-.5,0,-.5],b:V=[.5,0,-.5],d:V=[-.5,0,.5],e:V=[.5,0,.5];
 const A:V=[-.5,.70,-.5],B:V=[.5,.70,-.5],D:V=[-.5,.70,.5],E:V=[.5,.70,.5],r0:V=[0,1,-.5],r1:V=[0,1,.5];
 const tri=(x:V,y:V,z:V,t=1)=>{for(const v of [x,y,z]){p.push(...v);c.push(t,t,t);}};
 const quad=(x:V,y:V,z:V,w:V,t=1)=>{tri(x,y,z,t);tri(x,z,w,t);};
 quad(b,a,A,B);quad(d,e,E,D);quad(a,d,D,A,.9);quad(e,b,B,E,.9);
 tri(B,A,r0);tri(D,E,r1);
 quad(A,D,r1,r0,.72);quad(r0,r1,E,B,.72);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}

/** One turning assembly (water wheel, sail cross) of a variant: its own instanced mesh built about its pivot, driven per frame. */
type Rotor={mesh:THREE.InstancedMesh;anim:PartAnim;bases:Float32Array;axis:THREE.Vector3;pivot:THREE.Vector3};
type Bucket={mesh:THREE.InstancedMesh;count:number;owners:CarvedInstance[];used:number;rotors:Rotor[]};
const QUARTER=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2);
const SNOW_CARD=new THREE.Color(.94,.96,.99);
export class CarvedBuildingLayer{
 private scene:THREE.Scene;
 private material=createCarvedMaterial();
 private cardMaterial=createCardMaterial();private r=new THREE.Color();private tq=new THREE.Quaternion();
 private specs=new Map<string,BuildingSpec>();
 private cardSpecs=new Map<string,ReturnType<typeof impostorCard>>();
 private liveRotors:Bucket[]=[];
 private buckets=new Map<string,Bucket>();
 private keys=new Map<string,string|null>();
 private frame=0;
 private phase=new Map<string,number>();private lastPalette=getCarvedPalette();private lastGrammar=getBuildingGrammar();
 private card:{mesh:THREE.InstancedMesh;count:number;owners:CarvedInstance[]};
 private m=new THREE.Matrix4();private q=new THREE.Quaternion();private p=new THREE.Vector3();private s=new THREE.Vector3();private up=new THREE.Vector3(0,1,0);private c=new THREE.Color();
 constructor(scene:THREE.Scene){
  this.scene=scene;
  const mesh=new THREE.InstancedMesh(impostorGeometry(),this.cardMaterial,CARVED_LAYER_RULES.cardInitialInstances);
  mesh.geometry.setAttribute(CARD_ATTRIBUTE,cardRoofAttribute(CARVED_LAYER_RULES.cardInitialInstances));mesh.name='carved-h-impostors';mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(CARVED_LAYER_RULES.cardInitialInstances*3),3);
  scene.add(mesh);this.card={mesh,count:0,owners:[]};
 }
 /** Season snow cover 0..1 (game.seasonMix().snow): whitens upward faces of drawn buildings and tints far impostor cards. */
 setSnow(snow:number){const v=Math.max(0,Math.min(1,snow));carvedSnowUniform.value=v<.02?0:v;this.snow=carvedSnowUniform.value;}
 private snow=0;private bump=false;
 /** High/Ultra Detail: the grain map also drives a small bump so wood, thatch and stone read as relief (no extra geometry). */
 setBump(on:boolean){if(on===this.bump)return;this.bump=on;const m=this.material;m.bumpMap=on&&getBuildingTextureMode()==='legacy'?carvedGrainTexture():null;m.bumpScale=m.bumpMap?1.6:0;m.needsUpdate=true;}
 /** Stable variant key for an instance, cached per generator-relevant input. */
 private keyFor(b:CarvedInstance){
  const k=`${b.worldSeed}:${b.type}:${b.id}:${b.era}:${b.storeys??1}${b.faced?'f':''}:${b.communal?1:0}:${b.habitat??''}:${b.footprint.w}x${b.footprint.d}:${b.waterSide??''}:${b.wallAxis??''}:${b.join??''}:${b.gateOpen?'o':''}:${b.settlementSeed??''}:${prosperityTier(b.prosperity)}:${b.reviewWatermill?'mill':''}:${b.lit===false?'cold':'lit'}:${getBuildingGrammar()}:${getBuildingMute()?'mute':''}:${getCarvedPalette()}:${skinKeyPart(b)}:${b.progress===undefined||b.progress>=1?'':Math.floor(b.progress*10)}`;
  const hit=this.keys.get(k);
  if(hit===null||hit&&this.specs.has(hit))return hit;
  const v=carvedVariantFor(b);this.keys.set(k,v?v.key:null);if(v&&!this.specs.has(v.key))this.specs.set(v.key,variantSpec(v));return v?.key??null;
 }
 private bucket(variantKey:string,tier:LodTier){
  const key=variantKey+'#'+tier,old=this.buckets.get(key);if(old){old.used=this.frame;return old;}
  if(this.buckets.size>=CARVED_LAYER_RULES.maximumBuckets&&!this.evictOne())return null;
  const spec=this.specs.get(variantKey);if(!spec)return null;
  const animated=partsAtLod(spec,tier).some(p=>p.anim),mk=(geo:THREE.BufferGeometry,name:string)=>{const m=new THREE.InstancedMesh(geo,this.material,CARVED_LAYER_RULES.initialInstances);
   m.name=name;m.count=0;m.castShadow=tier<2;m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.scene.add(m);return m;};
  const mesh=mk(carvedGeometry(buildCarvedMesh(spec,tier,animated?{select:p=>!p.anim}:{})),`carved-h-${key}`),rotors:Rotor[]=[];
  if(animated){const seen=new Map<string,PartAnim>();for(const p of partsAtLod(spec,tier))if(p.anim&&!seen.has(p.anim.id))seen.set(p.anim.id,p.anim);
   for(const [id,anim] of seen)rotors.push({mesh:mk(carvedGeometry(buildCarvedMesh(spec,tier,{select:p=>p.anim?.id===id,origin:anim.pivot})),`carved-h-${key}~${id}`),anim,bases:new Float32Array(CARVED_LAYER_RULES.initialInstances*16),axis:new THREE.Vector3(...anim.axis).normalize(),pivot:new THREE.Vector3(...anim.pivot)});}
  const b:Bucket={mesh,count:0,owners:[],used:this.frame,rotors};this.buckets.set(key,b);return b;
 }
 /** C13/WQ-12: free the least-recently-used bucket that this sync has not touched, so near buildings
  * are not stuck as impostors once a long session has visited many variants. */
 private evictOne(){let k:string|null=null,age=Infinity;for(const [key,b] of this.buckets)if(b.used<this.frame&&b.used<age){age=b.used;k=key;}
  if(k===null)return false;const b=this.buckets.get(k)!;this.disposeBucket(b);this.buckets.delete(k);return true;}
 private disposeBucket(b:Bucket){for(const m of[b.mesh,...b.rotors.map(r=>r.mesh)]){m.parent?.remove(m);m.geometry.dispose();m.dispose();}}
 /** Rebuild instance lists. Codex's culling hook should pre-filter
  * `instances` to the camera frustum; this layer only picks LOD by distance. */
 sync(instances:readonly CarvedInstance[],camera:THREE.Vector3,tierFor:(m:number)=>RenderTier=renderTierForDistance,budget?:BuildingDetailBudget){
  if(this.lastPalette!==getCarvedPalette()||this.lastGrammar!==getBuildingGrammar()){this.lastPalette=getCarvedPalette();this.lastGrammar=getBuildingGrammar();this.reset();}
  refreshBuildingTextures(this.bump);
  this.frame++;for(const b of this.buckets.values()){b.count=0;b.owners.length=0;}this.card.count=0;this.card.owners.length=0;this.liveRotors.length=0;
  const focus=budget?.focus??camera;
  const order=budget?instances.map((inst,index)=>({inst,index,d:(inst.x-focus.x)**2+(inst.z-focus.z)**2})).sort((a,b)=>a.d-b.d||a.index-b.index).map(q=>q.inst):instances;
  const seen=new Set<string>();let occupied=0;
  for(const inst of order){
   const rank=occupied,base=BUILDINGS.warehouse;
   occupied+=inst.type==='warehouse'?Math.min(3,Math.max(1,Math.ceil(inst.footprint.w/base.w-1e-6)))*Math.min(3,Math.max(1,Math.ceil(inst.footprint.d/base.d-1e-6))):1;
   const key=this.keyFor(inst);if(!key)continue;seen.add(key);
   const distance=Math.hypot(inst.x-camera.x,inst.z-camera.z);
   const tier=budgetBuildingTier(tierFor(distance),rank,budget);
   const grow=this.specs.get(key)?.tier?1:Math.max(.15,Math.min(1,inst.progress??1)); // rebuilt buildings rise part by part instead of being squashed
   if(tier<3&&!(tier===2&&this.specs.get(key)?.card?.soon)){const b=this.bucket(key,tier as LodTier);if(b){
     if(b.count>=b.mesh.instanceMatrix.count)b.mesh=ensureInstanceCapacity(this.scene,b.mesh,b.count+1);
     this.orient(inst);this.p.set(inst.x,inst.y,inst.z);const owner=(inst as CarvedInstance&{b?:{storeys?:number}}).b;
     const base=inst.type==='watchtower'||inst.type==='keep'?3:1;
     const height=grow*(1+.45*Math.max(0,(inst.type==='watchtower'||inst.type==='keep'?owner?.storeys??base:base)-base));
     this.s.set(inst.stretch??1,height,1);this.m.compose(this.p,this.q,this.s);
     b.mesh.setMatrixAt(b.count,this.m);
     for(const ro of b.rotors){if(b.count>=ro.mesh.instanceMatrix.count)ro.mesh=ensureInstanceCapacity(this.scene,ro.mesh,b.count+1);if((b.count+1)*16>ro.bases.length){const g=new Float32Array(Math.max(ro.bases.length*2,(b.count+1)*16));g.set(ro.bases);ro.bases=g;}this.m.toArray(ro.bases,b.count*16);}
     b.count++;b.owners.push(inst);continue;}}
   const spec=this.specs.get(key);if(!spec)continue;
   // The cheap far/overflow representation must keep the actual storage
   // footprint split into individual bays. A single card for the whole
   // compound turns the paths into one enormous artificial barn.
   const modules=inst.type==='warehouse'?warehouseModules(inst.footprint,base):[{x:0,z:0,w:inst.footprint.w,d:inst.footprint.d}];
   const compound=modules.length>1;
   let card=this.cardSpecs.get(key);if(!card){
    // Use the same authored bay variant (era, material, skin and size) as
    // the full compound rather than taking its aggregate bounding box.
    const bay=compound?carvedVariantFor({...inst,footprint:{w:modules[0].w,d:modules[0].d}}):null;
    card=impostorCard(bay?variantSpec(bay):spec);this.cardSpecs.set(key,card);
   }
   this.orient(inst);
   this.c.set(specSwatch(spec.materials,card.wall).hex);if(this.snow>0)this.c.lerp(SNOW_CARD,this.snow*.35);this.r.set(specSwatch(spec.materials,card.roof).hex);if(this.snow>0)this.r.lerp(SNOW_CARD,this.snow*.9);
   for(const m of modules){
    if(this.card.count>=this.card.mesh.instanceMatrix.count)this.card.mesh=ensureInstanceCapacity(this.scene,this.card.mesh,this.card.count+1);
    let ca=this.card.mesh.geometry.getAttribute(CARD_ATTRIBUTE) as THREE.InstancedBufferAttribute;if(this.card.count>=ca.count){const n=cardRoofAttribute(this.card.mesh.instanceMatrix.count);(n.array as Float32Array).set(ca.array as Float32Array);this.card.mesh.geometry.setAttribute(CARD_ATTRIBUTE,n);ca=n;}
    ca.setXYZW(this.card.count,this.r.r,this.r.g,this.r.b,Math.max(.05,Math.min(1,card.eave/card.height))*(card.windows?1:-1));
    this.p.set(m.x,0,m.z).applyQuaternion(this.q);this.p.x+=inst.x;this.p.y+=inst.y;this.p.z+=inst.z;
    this.s.set(compound?Math.min(card.width,m.w*.94):card.width,card.height*grow,compound?Math.min(card.depth,m.d*.94):card.depth);if(card.turn){this.s.set(this.s.z,this.s.y,this.s.x);this.m.compose(this.p,this.tq.copy(this.q).multiply(QUARTER),this.s);}else this.m.compose(this.p,this.q,this.s);
    this.card.mesh.setMatrixAt(this.card.count,this.m);this.card.mesh.setColorAt(this.card.count,this.c);this.card.count++;this.card.owners.push(inst);
   }
  }
  for(const b of this.buckets.values()){
   b.mesh.count=b.count;b.mesh.visible=b.count>0;
   if(b.count){b.mesh.instanceMatrix.clearUpdateRanges();b.mesh.instanceMatrix.addUpdateRange(0,b.count*16);b.mesh.instanceMatrix.needsUpdate=true;}
   for(const ro of b.rotors){ro.mesh.count=b.count;ro.mesh.visible=b.count>0;}
   if(b.count&&b.rotors.length)this.liveRotors.push(b);
  }
  // Keep recently visible meshes for smooth panning, then free idle detail.
  // Specs remain procedural, so camera return reconstructs the same building.
  for(const [key,b] of this.buckets){if(b.count===0&&this.frame-b.used>180){this.disposeBucket(b);this.buckets.delete(key);break;}}
  this.animate(0);
  const cm=this.card.mesh;cm.count=this.card.count;cm.visible=this.card.count>0;if(cm.count){cm.instanceMatrix.clearUpdateRanges();cm.instanceMatrix.addUpdateRange(0,cm.count*16);cm.instanceMatrix.needsUpdate=true;const ca=cm.geometry.getAttribute(CARD_ATTRIBUTE) as THREE.InstancedBufferAttribute;ca.clearUpdateRanges();ca.addUpdateRange(0,cm.count*4);ca.needsUpdate=true;if(cm.instanceColor){cm.instanceColor.clearUpdateRanges();cm.instanceColor.addUpdateRange(0,cm.count*3);cm.instanceColor.needsUpdate=true;}}
  // Long campaigns visit many seeds and building shapes; retain active specs but do not
  // accumulate inactive variant CPU data forever. Geometry buckets have their own residency.
  if(this.keys.size>CARVED_LAYER_RULES.keyCache)this.keys.clear();
  if(this.specs.size>CARVED_LAYER_RULES.specCache){
   for(const key of this.buckets.keys())seen.add(key.slice(0,key.lastIndexOf('#')));
   for(const key of this.specs.keys()){if(this.specs.size<=CARVED_LAYER_RULES.specCache)break;if(!seen.has(key)){this.specs.delete(key);this.cardSpecs.delete(key);}}
  }
  if(this.phase.size>CARVED_LAYER_RULES.keyCache){const active=new Set(this.liveRotors.flatMap(b=>b.owners.map(o=>o.type+':'+o.id)));for(const key of this.phase.keys())if(!active.has(key))this.phase.delete(key);}
 }
 /** Yaw about up, plus the forces lean when present (the common case stays the plain axis-angle). */
 private le=new THREE.Euler();
 private orient(inst:CarvedInstance){if(inst.lean&&(inst.lean.pitch||inst.lean.roll)){this.le.set(inst.lean.pitch,inst.yaw,inst.lean.roll,'YXZ');this.q.setFromEuler(this.le);}else this.q.setFromAxisAngle(this.up,inst.yaw);}
 private base=new THREE.Matrix4();private local=new THREE.Matrix4();private rq=new THREE.Quaternion();private one=new THREE.Vector3(1,1,1);
 /** Turn every rotor by its building's live `spin` (call each frame; cheap: only buildings with wheels or sails are touched). */
 animate(dt:number){
  for(const b of this.liveRotors){
   for(const [i,o] of b.owners.entries()){
    const k=o.type+':'+o.id,ph=((this.phase.get(k)??((o.id*2.399)%(Math.PI*2)))+(o.spin??0)*dt)%(Math.PI*2);this.phase.set(k,ph);
    for(const ro of b.rotors){this.base.fromArray(ro.bases,i*16);this.rq.setFromAxisAngle(ro.axis,ph);this.local.compose(ro.pivot,this.rq,this.one);this.base.multiply(this.local);ro.mesh.setMatrixAt(i,this.base);}
   }
   for(const ro of b.rotors){ro.mesh.instanceMatrix.clearUpdateRanges();ro.mesh.instanceMatrix.addUpdateRange(0,b.count*16);ro.mesh.instanceMatrix.needsUpdate=true;}
  }
 }
 /** Drop every cached mesh (palette or grammar switched). */
 reset(){for(const b of this.buckets.values())this.disposeBucket(b);this.buckets.clear();this.specs.clear();this.cardSpecs.clear();this.keys.clear();this.liveRotors.length=0;}
 /** For picking: mesh -> owning instances in draw order. */
 sources(){const out=new Map<THREE.InstancedMesh,CarvedInstance[]>();for(const b of this.buckets.values())out.set(b.mesh,b.owners);out.set(this.card.mesh,this.card.owners);return out;}
 /** Picking: every drawn mesh including the turning rotors (a click on the wheel selects its building). */
 pickSources(){const out=this.sources();for(const b of this.buckets.values())for(const ro of b.rotors)out.set(ro.mesh,b.owners);return out;}
 stats(){let tris=0;for(const b of this.buckets.values())tris+=b.count*((b.mesh.geometry.getAttribute('position')?.count??0)/3);return {buckets:this.buckets.size,drawCalls:[...this.buckets.values()].filter(b=>b.count>0).length+(this.card.count?1:0),triangles:tris+this.card.count*IMPOSTOR_TRIANGLES};}
 dispose(){
  for(const b of this.buckets.values())this.disposeBucket(b);
  this.buckets.clear();this.card.mesh.parent?.remove(this.card.mesh);this.card.mesh.geometry.dispose();this.card.mesh.dispose();
  this.material.dispose();this.cardMaterial.dispose();this.specs.clear();this.cardSpecs.clear();this.keys.clear();this.liveRotors.length=0;this.phase.clear();
 }
}

/** Apply the warm H light rig; returns a function restoring the previous
 * (classic) values so switching back is lossless. */
export function applyCarvedLightRig(o:{renderer:THREE.WebGLRenderer;hemi:THREE.HemisphereLight;sun:THREE.DirectionalLight;bounce?:THREE.DirectionalLight;scene?:THREE.Scene}){
 const prev={tm:o.renderer.toneMapping,ex:o.renderer.toneMappingExposure,sky:o.hemi.color.clone(),ground:o.hemi.groundColor.clone(),hi:o.hemi.intensity,sun:o.sun.color.clone(),si:o.sun.intensity,b:o.bounce?.color.clone(),bi:o.bounce?.intensity,fog:o.scene?.fog};
 const R=CARVED_LIGHT_RIG;
 o.renderer.toneMapping=THREE.NeutralToneMapping;o.renderer.toneMappingExposure=R.exposure;
 o.hemi.color.set(R.hemiSky);o.hemi.groundColor.set(R.hemiGround);o.hemi.intensity=R.hemiIntensity;
 o.sun.color.set(R.sun);o.sun.intensity=R.sunIntensity;
 if(o.bounce){o.bounce.color.set(R.bounce);o.bounce.intensity=R.bounceIntensity;}
 if(o.scene)o.scene.fog=new THREE.Fog(R.fog,R.fogNearMetres,R.fogFarMetres);
 return ()=>{o.renderer.toneMapping=prev.tm;o.renderer.toneMappingExposure=prev.ex;o.hemi.color.copy(prev.sky);o.hemi.groundColor.copy(prev.ground);o.hemi.intensity=prev.hi;o.sun.color.copy(prev.sun);o.sun.intensity=prev.si;
  if(o.bounce&&prev.b){o.bounce.color.copy(prev.b);o.bounce.intensity=prev.bi??o.bounce.intensity;}if(o.scene)o.scene.fog=prev.fog??null;};
}
