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
import {patchWealthShader} from './wealthLook';
import {carvedVariantFor,prosperityTier,skinKeyPart,variantSpec,type CarvedBuildingInput} from './buildingStyleMap';
import {buildCarvedMesh,impostorCard,IMPOSTOR_TRIANGLES,type CarvedMeshData} from './carvedMesh';
import {BUILDINGS} from '../game/constants';
import {warehouseModules} from './carvedLines';
import {CARVED_GRAIN,CARVED_LIGHT_RIG,getCarvedPalette,specSwatch,woodGrainPixels} from './carvedPalette';
import {BuildingBatch} from './buildingBatch';
import {cardWindows} from './build3d/cards';
import {ensureInstanceCapacity} from './instanceCapacity';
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

const LINEAR=Uint16Array.from({length:4097},(_,i)=>{const c=i/4096;return Math.round((c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4))*65535);});

/** Wrap pure mesh arrays. Vertex colours are authored in sRGB and converted to linear here because three treats colour attributes as linear.
 * Corners that agree in everything are stored once (index), normals take 4 bytes, UVs 4 (half floats), colours 8: about a third of plain floats. */
export function carvedGeometry(data:CarvedMeshData):THREE.BufferGeometry{
 const n=data.positions.length/3,P=data.positions,N=data.normals,U=data.uvs,C=data.colors,G=data.grain,B=data.bm;
 let count=n,index=data.index,first:Uint32Array|null=null;
 if(!index){const size=1<<Math.ceil(Math.log2(Math.max(16,n*2))),table=new Int32Array(size).fill(-1);index=new Uint32Array(n);first=new Uint32Array(n);count=0;const ids=first;
 const f=new Float32Array(1),bits=new Int32Array(f.buffer),mix=(h:number,v:number)=>{f[0]=v;h=Math.imul(h^bits[0],0x01000193);return h^h>>>15;};
 const same=(a:number,b:number)=>{for(let k=0;k<3;k++)if(P[a*3+k]!==P[b*3+k]||N[a*3+k]!==N[b*3+k]||C[a*3+k]!==C[b*3+k])return false;return U[a*2]===U[b*2]&&U[a*2+1]===U[b*2+1]&&G[a]===G[b]&&B[a*4]===B[b*4]&&B[a*4+1]===B[b*4+1]&&B[a*4+2]===B[b*4+2]&&B[a*4+3]===B[b*4+3];};
 for(let i=0;i<n;i++){let h=0x811c9dc5;for(let k=0;k<3;k++){h=mix(h,P[i*3+k]);h=mix(h,N[i*3+k]);}h=mix(h,U[i*2]);h=mix(h,U[i*2+1]);h=mix(h,C[i*3]);let s=(h>>>0)&(size-1);while(table[s]>=0&&!same(ids[table[s]],i))s=(s+1)&(size-1);if(table[s]<0){table[s]=count;ids[count++]=i;}index[i]=table[s];}}
 const pos=new Float32Array(count*3),nor=new Int8Array(count*4),uv=new Uint16Array(count*2),col=new Uint16Array(count*4),gr=new Float32Array(count),bm=new Uint8Array(count*4),half=THREE.DataUtils.toHalfFloat;
 for(let j=0;j<count;j++){const i=first?first[j]:j;for(let k=0;k<3;k++){pos[j*3+k]=P[i*3+k];nor[j*4+k]=Math.round(N[i*3+k]*127);col[j*4+k]=LINEAR[C[i*3+k]*4096+.5|0];}col[j*4+3]=65535;uv[j*2]=half(U[i*2]);uv[j*2+1]=half(U[i*2+1]);gr[j]=G[i];for(let k=0;k<4;k++)bm[j*4+k]=B[i*4+k];}
 const g=new THREE.BufferGeometry();
 g.setIndex(new THREE.BufferAttribute(count<65536?Uint16Array.from(index):index,1));
 g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 g.setAttribute('normal',new THREE.BufferAttribute(nor,4,true));
 g.setAttribute('uv',new THREE.Float16BufferAttribute(uv,2));
 g.setAttribute('color',new THREE.BufferAttribute(col,4,true));
 g.setAttribute('grain',new THREE.BufferAttribute(gr,1));
 g.setAttribute('bmat',new THREE.BufferAttribute(bm,4,true));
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
  patchWealthShader(shader);patchSnowShader(shader);
  // the underside of an awning or an eave gets light thrown back by the ground; a blue cloth over brown earth was black
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
#if NUM_HEMI_LIGHTS>0
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*hemisphereLights[0].skyColor*.3*smoothstep(.15,.8,-inverseTransformDirection(normal,viewMatrix).y);
#endif`);
 };
 m.customProgramCacheKey=()=>'carved-h-grain-snow-v7-'+BUILDING_SHADER_KEY+(m.bumpMap?'-bump':'');
 return m;
}

/** Far and overflow buildings: one instanced draw of eighteen triangles each, solid volumes that keep the outline and the two main colours.
 * The same triangles take one of three shapes (gabled, round, flat behind a wall head): `position`, `card1` and `card2` are the corners of each,
 * and the fourth number (`tag` for the first shape) holds the shade, +2 on roof faces, +4 where the height is the eave. */
export function impostorGeometry():THREE.BufferGeometry{
 type V=[number,number,number];const EAVE=.7,forms:number[][]=[[],[],[]];let out=forms[0],roof=0;
 const tri=(x:V,y:V,z:V,t=1)=>{for(const v of [x,y,z])out.push(...v,Math.min(1,t)+roof*2+(Math.abs(v[1]-EAVE)<1e-6?4:0));};
 const quad=(x:V,y:V,z:V,w:V,t=1)=>{tri(x,y,z,t);tri(x,z,w,t);};
 const box=(i:number,h:number):V[]=>{const a:V=[-.5+i,0,-.5+i],b:V=[.5-i,0,-.5+i],d:V=[-.5+i,0,.5-i],e:V=[.5-i,0,.5-i],A:V=[-.5+i,h,-.5+i],B:V=[.5-i,h,-.5+i],D:V=[-.5+i,h,.5-i],E:V=[.5-i,h,.5-i];quad(b,a,A,B,.85);quad(d,e,E,D);quad(a,d,D,A,.9);quad(e,b,B,E,.95);return [A,B,D,E];};
 box(.07,EAVE);roof=1;const A:V=[-.5,EAVE,-.5],B:V=[.5,EAVE,-.5],D:V=[-.5,EAVE,.5],E:V=[.5,EAVE,.5],r0:V=[-.5,1,0],r1:V=[.5,1,0];quad(D,E,r1,r0);quad(B,A,r0,r1,.86);tri(A,D,r0,.8);tri(E,B,r1,.9);
 out=forms[1];for(let i=0;i<6;i++){const u=i/6*Math.PI*2,w=(i+1)/6*Math.PI*2,q=(a:number,r:number,y:number):V=>[Math.cos(a)*r,y,Math.sin(a)*r];roof=0;quad(q(w,.41,0),q(u,.41,0),q(u,.41,EAVE),q(w,.41,EAVE),.9);roof=1;tri(q(w,.52,EAVE),q(u,.52,EAVE),[0,1,0]);}
 out=forms[2];roof=0;const T=box(0,1),I=T.map((v):V=>[v[0]*.84,1,v[2]*.84]);quad(T[2],T[3],I[3],I[2]);quad(T[1],T[0],I[0],I[1]);quad(T[0],T[2],I[2],I[0]);quad(T[3],T[1],I[1],I[3]);roof=1;quad(I[2],I[3],I[1],I[0],.9);
 const n=18*3;for(const f of forms)while(f.length<n*4)f.push(...f.slice(0,4)); // shapes of fewer triangles fold the rest into one point
 const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),tag=new Float32Array(n);for(let i=0;i<n;i++){p.set(forms[0].slice(i*4,i*4+3),i*3);tag[i]=forms[0][i*4+3];}
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('tag',new THREE.BufferAttribute(tag,1));g.setAttribute('card1',new THREE.Float32BufferAttribute(forms[1],4));g.setAttribute('card2',new THREE.Float32BufferAttribute(forms[2],4));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
/** Instance data of a card: roof colour (linear rgb) and form + eave share of the height. */
function cardMaterial(){
 const m=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,side:THREE.FrontSide,flatShading:true});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float tag;\nattribute vec4 card1;\nattribute vec4 card2;\nattribute vec4 roofCard;\n'+cardWindows.vertexHead)
  .replace('#include <color_vertex>','float cardForm=floor(roofCard.w),cardWin=step(3.5,cardForm);cardForm-=4.0*cardWin;float cardEave=fract(roofCard.w);\n vec4 cardV=cardForm<0.5?vec4(position,tag):cardForm<1.5?card1:card2;\n bool cardAtEave=cardV.w>3.5;float cardT=cardV.w-(cardAtEave?4.0:0.0);bool cardRoof=cardT>1.5;cardT-=cardRoof?2.0:0.0;\n#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb=(cardRoof?roofCard.rgb:instanceColor.rgb)*cardT;\n#endif')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=vec3(cardV.x,cardAtEave?cardEave:cardV.y,cardV.z);'+cardWindows.vertex);cardWindows.fragment(s);};
 m.customProgramCacheKey=()=>'carved-card-v4';return m;
}

/** One turning assembly (water wheel, sail cross) of a variant: its own instanced mesh built about its pivot, driven per frame. */
type Rotor={mesh:THREE.InstancedMesh;anim:PartAnim;bases:Float32Array;axis:THREE.Vector3;pivot:THREE.Vector3};
/** `mesh` holds the matrices and the bare triangles for picking and is never in the scene; the batch draws (buildingBatch.ts). */
type Bucket={batch:BuildingBatch;geo:number;tris:number;mesh:THREE.InstancedMesh;count:number;owners:CarvedInstance[];used:number;rotors:Rotor[]};
const QUARTER=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2);
const SNOW_CARD=new THREE.Color(.94,.96,.99);
const BURNT_CARD=new THREE.Color('#1b1714');
export class CarvedBuildingLayer{
 private scene:THREE.Scene;
 private material=createCarvedMaterial();private farMaterial=createCarvedMaterial(); // one each: three mixes up the textures of two batches that share one, and the near buildings vanish
 /** Wheels and sails turn on their own and keep an instanced draw; they need a material of their own or the renderer would rebuild its program twice a frame. */
 private rotorMaterial:THREE.MeshStandardMaterial|null=null;
 /** Near and middle distance throw shadows, the far tier does not. */
 private close:BuildingBatch;private distant:BuildingBatch;
 private cardMaterial=cardMaterial();private roofCards=new Float32Array(0);private roofAttr:THREE.InstancedBufferAttribute|null=null;
 private specs=new Map<string,BuildingSpec>();
 private cardSpecs=new Map<string,ReturnType<typeof impostorCard>>();
 private liveRotors:Bucket[]=[];
 private buckets=new Map<string,Bucket>();
 private keys=new Map<string,string|null>();
 private frame=0;
 private phase=new Map<string,number>();private lastPalette=getCarvedPalette();private lastGrammar=getBuildingGrammar();
 private card:{mesh:THREE.InstancedMesh;count:number;owners:CarvedInstance[]};
 private m=new THREE.Matrix4();private q=new THREE.Quaternion();private p=new THREE.Vector3();private s=new THREE.Vector3();private up=new THREE.Vector3(0,1,0);private c=new THREE.Color();private rc=new THREE.Color();private tq=new THREE.Quaternion();
 constructor(scene:THREE.Scene){
  this.scene=scene;this.close=new BuildingBatch(scene,this.material,'carved-h-near',true);this.distant=new BuildingBatch(scene,this.farMaterial,'carved-h-far',false);
  const mesh=new THREE.InstancedMesh(impostorGeometry(),this.cardMaterial,CARVED_LAYER_RULES.cardInitialInstances);
  mesh.name='carved-h-impostors';mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(CARVED_LAYER_RULES.cardInitialInstances*3),3);
  scene.add(mesh);this.card={mesh,count:0,owners:[]};this.growRoofCards();
 }
 /** The roof colours live on the card geometry and must be as long as the instance list. */
 private growRoofCards(){const n=this.card.mesh.instanceMatrix.count;if(this.roofCards.length>=n*4)return;const a=new Float32Array(n*4);a.set(this.roofCards);this.roofCards=a;this.roofAttr=new THREE.InstancedBufferAttribute(a,4);this.roofAttr.setUsage(THREE.DynamicDrawUsage);this.card.mesh.geometry.setAttribute('roofCard',this.roofAttr);}
 /** Season snow cover 0..1 (game.seasonMix().snow): whitens upward faces of drawn buildings and tints far impostor cards. */
 setSnow(snow:number){const v=Math.max(0,Math.min(1,snow));carvedSnowUniform.value=v<.02?0:v;this.snow=carvedSnowUniform.value;}
 private snow=0;private bump=false;
 /** High/Ultra Detail: the grain map also drives a small bump so wood, thatch and stone read as relief (no extra geometry). */
 setBump(on:boolean){if(on===this.bump)return;this.bump=on;for(const m of [this.material,this.farMaterial,this.rotorMaterial])if(m){m.bumpMap=on&&getBuildingTextureMode()==='legacy'?carvedGrainTexture():null;m.bumpScale=m.bumpMap?1.6:0;m.needsUpdate=true;}}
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
  const animated=!spec.tier&&partsAtLod(spec,tier).some(p=>p.anim),mk=(geo:THREE.BufferGeometry,name:string)=>{const m=new THREE.InstancedMesh(geo,this.rotorMaterial??=createCarvedMaterial(),CARVED_LAYER_RULES.initialInstances);
   m.name=name;m.count=0;m.castShadow=tier<2;m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);return m;};
  const full=carvedGeometry(buildCarvedMesh(spec,tier,animated?{select:p=>!p.anim}:{})),batch=tier<2?this.close:this.distant,geo=batch.add(full),pick=new THREE.BufferGeometry();
  pick.setAttribute('position',full.getAttribute('position'));pick.setIndex(full.index);pick.boundingSphere=full.boundingSphere;pick.boundingBox=full.boundingBox; // the drawn copy is in the batch
  const mesh=mk(pick,`carved-h-${key}`),rotors:Rotor[]=[];
  if(animated){const seen=new Map<string,PartAnim>();for(const p of partsAtLod(spec,tier))if(p.anim&&!seen.has(p.anim.id))seen.set(p.anim.id,p.anim);
   for(const [id,anim] of seen){const r=mk(carvedGeometry(buildCarvedMesh(spec,tier,{select:p=>p.anim?.id===id,origin:anim.pivot})),`carved-h-${key}~${id}`);this.scene.add(r);rotors.push({mesh:r,anim,bases:new Float32Array(CARVED_LAYER_RULES.initialInstances*16),axis:new THREE.Vector3(...anim.axis).normalize(),pivot:new THREE.Vector3(...anim.pivot)});}}
  const b:Bucket={batch,geo,tris:full.index!.count/3,mesh,count:0,owners:[],used:this.frame,rotors};this.buckets.set(key,b);return b;
 }
 private skins=new WeakMap<THREE.BufferGeometry,Float32Array>();
 /** Places on the drawn building itself, spread over its roof and upper walls: x, y, z in the world, one after another. Null while it is not drawn near by.
  *  Whatever clings to a building (fire, snow, birds) can sit on the real shape instead of guessing at a box. */
 surfaceOf(id:number,wanted=24):Float32Array|null{
  for(const b of this.buckets.values()){
   const i=b.owners.findIndex(o=>o.id===id);if(i<0||i>=b.count)continue;const geo=b.mesh.geometry;let local=this.skins.get(geo);
   if(!local){
    const at=geo.getAttribute('position'),ix=geo.index;if(!ix)return null;let top=0;for(let k=0;k<at.count;k++)top=Math.max(top,at.getY(k));
    const u=new THREE.Vector3(),v=new THREE.Vector3(),w=new THREE.Vector3(),n=new THREE.Vector3(),e=new THREE.Vector3(),tris:number[]=[],sum:number[]=[];let area=0;
    for(let k=0;k<ix.count;k+=3){u.fromBufferAttribute(at,ix.getX(k));v.fromBufferAttribute(at,ix.getX(k+1));w.fromBufferAttribute(at,ix.getX(k+2));if((u.y+v.y+w.y)/3<top*.28||Math.min(u.y,v.y,w.y)<top*.12)continue;n.crossVectors(e.subVectors(v,u),w.clone().sub(u));const a=n.length()/2;if(a<1e-4||n.y<-.05*a)continue;area+=a*(n.y>0?1:.45);tris.push(k);sum.push(area);}
    local=new Float32Array(tris.length?48*3:0);
    for(let q=0;q<local.length/3;q++){const aim=((q*.61803399)%1)*area;let lo=0,hi=sum.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(sum[mid]<aim)lo=mid+1;else hi=mid;}const k=tris[lo];let p=(q*.7548777)%1,r=(q*.5698403)%1;if(p+r>1){p=1-p;r=1-r;}
     u.fromBufferAttribute(at,ix.getX(k));v.fromBufferAttribute(at,ix.getX(k+1)).sub(u);w.fromBufferAttribute(at,ix.getX(k+2)).sub(u);u.addScaledVector(v,p).addScaledVector(w,r);local.set([u.x,u.y,u.z],q*3);}
    this.skins.set(geo,local);
   }
   if(!local.length)return null;b.mesh.getMatrixAt(i,this.m);const n=Math.min(wanted,local.length/3),out=new Float32Array(n*3);for(let k=0;k<n;k++){this.p.fromArray(local,k*3).applyMatrix4(this.m);this.p.toArray(out,k*3);}return out;
  }
  return null;
 }
 /** C13/WQ-12: free the least-recently-used bucket that this sync has not touched, so near buildings
  * are not stuck as impostors once a long session has visited many variants. */
 private evictOne(){let k:string|null=null,age=Infinity;for(const [key,b] of this.buckets)if(b.used<this.frame&&b.used<age){age=b.used;k=key;}
  if(k===null)return false;const b=this.buckets.get(k)!;this.disposeBucket(b);this.buckets.delete(k);return true;}
 private disposeBucket(b:Bucket){b.batch.remove(b.geo);for(const m of[b.mesh,...b.rotors.map(r=>r.mesh)]){m.parent?.remove(m);m.geometry.dispose();m.dispose();}}
 /** Rebuild instance lists. Codex's culling hook should pre-filter
  * `instances` to the camera frustum; this layer only picks LOD by distance. */
 sync(instances:readonly CarvedInstance[],camera:THREE.Vector3,tierFor:(m:number)=>RenderTier=renderTierForDistance,budget?:BuildingDetailBudget){
  if(this.lastPalette!==getCarvedPalette()||this.lastGrammar!==getBuildingGrammar()){this.lastPalette=getCarvedPalette();this.lastGrammar=getBuildingGrammar();this.reset();}
  refreshBuildingTextures(this.bump);
  this.frame++;for(const b of this.buckets.values()){b.count=0;b.owners.length=0;}this.card.count=0;this.card.owners.length=0;this.liveRotors.length=0;this.close.begin();this.distant.begin();this.mouths.clear();
  const focus=budget?.focus??camera;
  const order=budget?instances.map((inst,index)=>({inst,index,d:(inst.x-focus.x)**2+(inst.z-focus.z)**2})).sort((a,b)=>a.d-b.d||a.index-b.index).map(q=>q.inst):instances;
  const seen=new Set<string>();let occupied=0;
  for(const inst of order){
   const rank=occupied,base=BUILDINGS.warehouse;
   occupied+=inst.type==='warehouse'?Math.min(3,Math.max(1,Math.ceil(inst.footprint.w/base.w-1e-6)))*Math.min(3,Math.max(1,Math.ceil(inst.footprint.d/base.d-1e-6))):1;
   const key=this.keyFor(inst);if(!key)continue;seen.add(key);
   const distance=Math.hypot(inst.x-camera.x,inst.z-camera.z);
   const tier=budgetBuildingTier(tierFor(distance),rank,budget);
   const drawn=this.specs.get(key);if(tier<3&&drawn?.vents?.length)this.mouths.set(inst.id,{inst,key});
   const grow=drawn?.tier||drawn?.staged?1:Math.max(.15,Math.min(1,inst.progress??1)); // rebuilt buildings rise part by part instead of being squashed
   if(tier<3&&!(tier===2&&this.specs.get(key)?.card?.soon)){const b=this.bucket(key,tier as LodTier);if(b){
     if(b.count>=b.mesh.instanceMatrix.count){b.mesh=ensureInstanceCapacity(this.scene,b.mesh,b.count+1);b.mesh.parent?.remove(b.mesh);}
     this.orient(inst);this.p.set(inst.x,inst.y,inst.z);const owner=(inst as CarvedInstance&{b?:{storeys?:number}}).b;
     const base=inst.type==='watchtower'||inst.type==='keep'?3:1;
     const height=grow*(1+.45*Math.max(0,(inst.type==='watchtower'||inst.type==='keep'?owner?.storeys??base:base)-base));
     this.s.set(inst.stretch??1,height,1);this.m.compose(this.p,this.q,this.s);
     b.mesh.setMatrixAt(b.count,this.m);b.batch.put(b.geo,this.m,inst.prosperity,inst.burnt);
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
   this.c.set(specSwatch(spec.materials,card.wall).hex);if(this.snow>0)this.c.lerp(SNOW_CARD,this.snow*.35);
   if(inst.burnt)this.c.lerp(BURNT_CARD,inst.burnt*.85);
   this.rc.set(specSwatch(spec.materials,card.roof).hex);if(this.snow>0)this.rc.lerp(SNOW_CARD,this.snow*.85);if(inst.burnt)this.rc.lerp(BURNT_CARD,Math.min(1,inst.burnt*1.3)*.95);const form=(card.windows?4:0)+(card.form??0)+Math.max(.05,Math.min(.95,card.eave/Math.max(.1,card.height)));
   for(const m of modules){
    if(this.card.count>=this.card.mesh.instanceMatrix.count){this.card.mesh=ensureInstanceCapacity(this.scene,this.card.mesh,this.card.count+1);this.growRoofCards();}
    this.p.set(m.x,0,m.z).applyQuaternion(this.q);this.p.x+=inst.x;this.p.y+=inst.y;this.p.z+=inst.z;
    this.s.set(compound?Math.min(card.width,m.w*.94):card.width,card.height*grow,compound?Math.min(card.depth,m.d*.94):card.depth);if(card.turn){this.s.set(this.s.z,this.s.y,this.s.x);this.m.compose(this.p,this.tq.copy(this.q).multiply(QUARTER),this.s);}else this.m.compose(this.p,this.q,this.s);
    this.card.mesh.setMatrixAt(this.card.count,this.m);this.card.mesh.setColorAt(this.card.count,this.c);this.roofCards.set([this.rc.r,this.rc.g,this.rc.b,form],this.card.count*4);this.card.count++;this.card.owners.push(inst);
   }
  }
  for(const b of this.buckets.values()){
   b.mesh.count=b.count;b.mesh.visible=b.count>0;
   for(const ro of b.rotors){ro.mesh.count=b.count;ro.mesh.visible=b.count>0;}
   if(b.count&&b.rotors.length)this.liveRotors.push(b);
  }
  // Keep recently visible meshes for smooth panning, then free idle detail.
  // Specs remain procedural, so camera return reconstructs the same building.
  for(const [key,b] of this.buckets){if(b.count===0&&this.frame-b.used>180){this.disposeBucket(b);this.buckets.delete(key);break;}}
  this.close.end();this.distant.end();this.animate(0);
  const cm=this.card.mesh;cm.count=this.card.count;cm.visible=this.card.count>0;if(cm.count&&this.roofAttr){this.roofAttr.clearUpdateRanges();this.roofAttr.addUpdateRange(0,cm.count*4);this.roofAttr.needsUpdate=true;}if(cm.count){cm.instanceMatrix.clearUpdateRanges();cm.instanceMatrix.addUpdateRange(0,cm.count*16);cm.instanceMatrix.needsUpdate=true;if(cm.instanceColor){cm.instanceColor.clearUpdateRanges();cm.instanceColor.addUpdateRange(0,cm.count*3);cm.instanceColor.needsUpdate=true;}}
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
 /** Where the chimneys of a drawn building open, in the world: null when it is far, unfinished or has none. */
 private mouths=new Map<number,{inst:CarvedInstance;key:string}>();
 ventsOf(id:number):{x:number;y:number;z:number;k:number;steam?:boolean}[]|null{
  const m=this.mouths.get(id),v=m&&this.specs.get(m.key)?.vents;if(!m||!v?.length)return null;const c=Math.cos(m.inst.yaw),s=Math.sin(m.inst.yaw);
  return v.map(q=>({...q,x:m.inst.x+q.x*c+q.z*s,y:m.inst.y+q.y,z:m.inst.z-q.x*s+q.z*c}));
 }
 /** For picking: mesh -> owning instances in draw order. */
 sources(){const out=new Map<THREE.InstancedMesh,CarvedInstance[]>();for(const b of this.buckets.values())out.set(b.mesh,b.owners);out.set(this.card.mesh,this.card.owners);return out;}
 /** Picking: every drawn mesh including the turning rotors (a click on the wheel selects its building). */
 pickSources(){const out=this.sources();for(const b of this.buckets.values())for(const ro of b.rotors)out.set(ro.mesh,b.owners);return out;}
 stats(){let tris=0,rotors=0;for(const b of this.buckets.values()){tris+=b.count*b.tris;for(const r of b.rotors)if(b.count){rotors++;tris+=b.count*((r.mesh.geometry.index?.count??0)/3);}}return {buckets:this.buckets.size,drawCalls:(this.close.mesh.visible?1:0)+(this.distant.mesh.visible?1:0)+rotors+(this.card.count?1:0),triangles:tris+this.card.count*IMPOSTOR_TRIANGLES};}
 dispose(){
  for(const b of this.buckets.values())this.disposeBucket(b);
  this.buckets.clear();this.card.mesh.parent?.remove(this.card.mesh);this.card.mesh.geometry.dispose();this.card.mesh.dispose();
  this.close.dispose();this.distant.dispose();this.material.dispose();this.farMaterial.dispose();this.rotorMaterial?.dispose();this.cardMaterial.dispose();this.specs.clear();this.cardSpecs.clear();this.keys.clear();this.liveRotors.length=0;this.phase.clear();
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
