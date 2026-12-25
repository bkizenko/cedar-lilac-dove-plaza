/** Live wonders: draws every record in `state.wonders` through wonderKit, wearing its owner's CivSkin (grammar leans, signature landmark, palette).
 * A wonder is one unique carved mesh per (record, skin, build stage, LOD): the kit assembly is seeded per record, so two societies' wonders never match.
 * Thin three.js adapter over pure, tested modules (wonderKit, carvedMesh); nothing is created until the first record exists. */
import * as THREE from 'three';
import {buildingTierAt} from '../game/detailLevel';
import {partsAtLod,type BuildingSpec,type LodTier} from './buildingParts';
import {buildCarvedMesh} from './carvedMesh';
import {carvedGeometry,createCarvedMaterial} from './carvedBuildingLayer';
import {generateWonderKit,type WonderOptions} from './wonderKit';
import {stageOfLabour,STAGE_COUNT} from '../game/wonderDefs';
import {skinSignature,type CivSkin} from './civSkin';
import type {CivId} from './civStyles';
import {hashSeed} from './buildingParts';
import {lateWonder} from './build3d/late/wonders';
import type {WonderRecord} from '../game/wonderRecords';
export type {WonderRecord};

type Entry={spec:BuildingSpec;meshes:Map<LodTier,THREE.InstancedMesh>;used:number};
const m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),p3=new THREE.Vector3(),s3=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
/** Wonders are drawn larger than their site footprint's kit: a taller, slightly broader mesh so each reads as a landmark from across the valley, with a silhouette per family
 * (slender towers soar, mounds and gardens spread). Ground footprint grows at most 20 per cent; sites already keep clear of buildings. Render only: records and sites are unchanged. */
export const WONDER_SCALE:Record<string,{xz:number;y:number}>={
 lighthouse:{xz:1,y:2.3},beaconTower:{xz:1,y:2.4},colossus:{xz:1.05,y:2},cathedral:{xz:1.15,y:1.9},ziggurat:{xz:1.2,y:1.8},mausoleum:{xz:1.15,y:1.7},observatory:{xz:1.15,y:1.6},
 citadel:{xz:1.15,y:1.6},starFort:{xz:1.2,y:1.5},exhibitionHall:{xz:1.25,y:1.5},electricTower:{xz:1.05,y:2.2},greatDam:{xz:1.2,y:2},openArchive:{xz:1.2,y:1.6},longClock:{xz:1.05,y:2.2},pilgrimShrine:{xz:1.1,y:1.8},university:{xz:1.15,y:1.6},library:{xz:1.15,y:1.6},terraceGarden:{xz:1.2,y:1.3},
 stoneCircle:{xz:1.15,y:1.7},amphitheatre:{xz:1.2,y:1.3},greatWall:{xz:1.2,y:1.5},aqueduct:{xz:1.2,y:1.6},stepwell:{xz:1.1,y:1.5},
};
const TRUE_SIZE={xz:1,y:1};
export const wonderScaleOf=(family:string)=>WONDER_SCALE[family]??{xz:1.15,y:1.45};
export class WonderLayer{
 private scene:THREE.Scene;private material=createCarvedMaterial();private entries=new Map<string,Entry>();private frame=0;
 constructor(scene:THREE.Scene){this.scene=scene;}
 /** Stages completed (0..4): what the crews have raised so far. A finished wonder is 4. */
 static levelOf(r:WonderRecord){return r.project?Math.min(STAGE_COUNT-1,stageOfLabour(r.progress,1)):STAGE_COUNT;}
 /** The kit spec for a record under a skin at a construction level (pure; exported for tests and the harness). Level 4 is the finished wonder. */
 static specFor(r:WonderRecord,skin:CivSkin|null,level=WonderLayer.levelOf(r)):BuildingSpec{
  if(!r.look||!Object.keys(r.look).length){const late=lateWonder(r.family,{skin,era:r.era??4,wealth:r.wealth??.6,seed:hashSeed(r.seed,'wonder',r.id),w:r.w,d:r.d,level,key:`wonder.${r.id}.${level}.${skin?skinSignature(skin):'-'}`});if(late)return late;}
  const civ:CivId=skin?.grammar??'aureline',options:WonderOptions={footprint:{w:r.w,d:r.d},era:r.era??3,wealth:r.wealth??.6,...((r.look??{}) as WonderOptions),...(skin?.palette?{palette:skin.palette,signature:skin.wonder.signature}:{}),...(level<STAGE_COUNT?{stage:level}:{})};
  const plan=generateWonderKit({v:1,seed:hashSeed(r.seed,'wonder',r.id),civ,family:r.family,options});
  return {...plan.spec,variantKey:`wonder.${r.id}.${level}.${skin?skinSignature(skin):'-'}`,materials:plan.materials};
 }
 sync(records:readonly WonderRecord[],camera:THREE.Vector3,skinOf:(team:number)=>CivSkin|null,groundAt:(x:number,z:number)=>number,seen:(x:number,z:number)=>boolean=()=>true){
  this.frame++;
  for(const e of this.entries.values())for(const m of e.meshes.values())m.visible=false;
  for(const r of records){
   if(r.fallen!==undefined||!seen(r.x,r.z))continue;
   const skin=skinOf(r.team),level=WonderLayer.levelOf(r),key=`${r.id}|${skin?skinSignature(skin):'-'}|${level}|${r.look?JSON.stringify(r.look):''}`;
   let e=this.entries.get(key);if(!e){e={spec:WonderLayer.specFor(r,skin,level),meshes:new Map(),used:this.frame};this.entries.set(key,e);}
   e.used=this.frame;
   // a landmark stays visible from far away: the far tier keeps the core and crown silhouette
   const tier=Math.min(2,buildingTierAt(Math.hypot(r.x-camera.x,r.z-camera.z))) as LodTier;
   let mesh=e.meshes.get(tier);
   if(!mesh){mesh=new THREE.InstancedMesh(carvedGeometry(buildCarvedMesh(e.spec,tier)),this.material,1);mesh.name=`wonder-${key}#${tier}`;mesh.frustumCulled=false;mesh.castShadow=tier<2;mesh.receiveShadow=true;this.scene.add(mesh);e.meshes.set(tier,mesh);}
   const hw=r.w/2,hd=r.d/2,y=Math.min(groundAt(r.x,r.z),groundAt(r.x-hw,r.z-hd),groundAt(r.x+hw,r.z-hd),groundAt(r.x-hw,r.z+hd),groundAt(r.x+hw,r.z+hd));
   q4.setFromAxisAngle(up,r.yaw);p3.set(r.x,y,r.z);{const k=e.spec.family==='late-wonder'?TRUE_SIZE:wonderScaleOf(r.family);s3.set(k.xz,k.y,k.xz);}m4.compose(p3,q4,s3);
   mesh.setMatrixAt(0,m4);mesh.count=1;mesh.instanceMatrix.needsUpdate=true;mesh.visible=true;
  }
  // drop stale stages and tiers that were not used for a while
  for(const [k,e] of this.entries)if(e.used<this.frame-600){for(const m of e.meshes.values()){m.parent?.remove(m);m.geometry.dispose();m.dispose();}this.entries.delete(k);}
 }
 stats(){let tris=0,calls=0;for(const e of this.entries.values())for(const [t,m] of e.meshes)if(m.visible){calls++;tris+=partsAtLod(e.spec,t).length?(m.geometry.getAttribute('position').count/3):0;}return {wonders:calls,triangles:tris};}
 dispose(){for(const e of this.entries.values())for(const m of e.meshes.values()){m.parent?.remove(m);m.geometry.dispose();m.dispose();}this.entries.clear();this.material.dispose();}
}
