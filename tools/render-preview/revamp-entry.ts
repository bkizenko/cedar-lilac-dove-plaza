// Browser entry for revamp.mjs: contact sheets of real game buildings (carvedVariantFor -> CarvedBuildingLayer -> the game's own material), with people for scale and real shadows.
import * as THREE from 'three';
import {CarvedBuildingLayer} from '@/scene/carvedBuildingLayer';
import {presetSkin} from '@/scene/civSkin';
import {villageHeraldry} from '@/scene/villageIdentity';
import {BUILDINGS} from '@/game/constants';
import {setDetailLevel} from '@/game/detailLevel';
import {paletteFor,NO_FACTS} from '@/game/palette/rules';
import {setBuildingWeather} from '@/scene/buildingTextures';
type Cell={type:string;civ?:string|null;era:number;id:number;x:number;z:number;yaw?:number;label?:string;w?:number;d?:number;storeys?:number;condition?:number;prosperity?:number;habitat?:string;progress?:number;camp?:boolean;earned?:boolean;faced?:boolean;join?:number;gateOpen?:boolean};
type Opts={width:number;height:number;tier:number|null;cells:Cell[];dist:number;pitch:number;yaw:number;fov:number;look?:[number,number,number];ground?:string;snow?:number;evening?:boolean;shadows?:boolean;people?:boolean;detail?:string;titleRows?:string[]};
(window as any).hwSheet=async(o:Opts)=>{
 setDetailLevel((o.detail||'high') as any);setBuildingWeather({wet:0,sun:.4,moss:.3});
 const canvas=document.getElementById('c') as HTMLCanvasElement;
 const r=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(o.width,o.height,false);r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.NeutralToneMapping;
 r.shadowMap.enabled=o.shadows!==false;r.shadowMap.type=THREE.PCFShadowMap;
 const s=new THREE.Scene(),eve=!!o.evening;s.background=new THREE.Color(eve?'#5a5566':'#b9c4c6');
 s.add(new THREE.HemisphereLight(eve?'#8a8fb0':'#f4f4f0',eve?'#4a3a30':'#a8946a',eve?1.1:2.1));
 const sun=new THREE.DirectionalLight(eve?'#ffb070':'#fff1da',eve?2.4:3.6);
 const xs=o.cells.map(c=>c.x),zs=o.cells.map(c=>c.z),R=Math.max(12,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))*.75+8;
 sun.position.set(-70,eve?32:80,60);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:1,far:320});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;s.add(sun);
 const g=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshStandardMaterial({color:o.ground||'#a39d74',roughness:1}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;s.add(g);
 const layer=new CarvedBuildingLayer(s);layer.setBump(true);layer.setSnow(o.snow||0);
 const inst=o.cells.map(c=>{const fp=(BUILDINGS as any)[c.type]||{w:6,d:6},skin=c.civ?presetSkin(c.civ as any):undefined;
  return {worldSeed:7,type:c.type,id:c.id,era:c.era,footprint:{w:c.w??fp.w,d:c.d??fp.d},settlementSeed:1,storeys:c.storeys??1,campShelter:!!c.camp,...(c.join!==undefined?{join:c.join}:{}),...(c.gateOpen?{gateOpen:true}:{}),...(c.faced?{faced:true}:{}),...(c.habitat?{habitat:c.habitat}:{}),...(skin?{skin,heraldry:villageHeraldry(7,1)}:{}),...(c.condition!==undefined?{condition:c.condition}:{}),prosperity:c.prosperity,...(skin&&c.earned!==false?{earned:paletteFor({...NO_FACTS,age:c.era,systems:{methods:false,ladderC:false,ladderD:false}} as any)}:{}),x:c.x,y:0,z:c.z,yaw:c.yaw??0,progress:c.progress??1};});
 const L=o.look??[0,1.2,0],cam=new THREE.PerspectiveCamera(o.fov,o.width/o.height,.3,1500);
 cam.position.set(L[0]+Math.sin(o.yaw)*Math.cos(o.pitch)*o.dist,L[1]+Math.sin(o.pitch)*o.dist,L[2]+Math.cos(o.yaw)*Math.cos(o.pitch)*o.dist);cam.lookAt(...L);cam.updateMatrixWorld();
 layer.sync(inst as any,cam.position,o.tier===null||o.tier===undefined?undefined:()=>o.tier as any);
 if(o.people!==false){const body=new THREE.MeshStandardMaterial({color:'#7b5a44'}),skinM=new THREE.MeshStandardMaterial({color:'#c08a68'});
  for(const c of o.cells){const fp=(BUILDINGS as any)[c.type]||{w:6,d:6},p=new THREE.Group(),b=new THREE.Mesh(new THREE.CapsuleGeometry(.21,1.1,3,8),body),h=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),skinM);b.position.y=.8;h.position.y=1.72;b.castShadow=h.castShadow=true;p.add(b,h);p.position.set(c.x+(c.w??fp.w)*.36,0,c.z+(c.d??fp.d)*.5+.7);s.add(p);}}
 r.render(s,cam);const calls=r.info.render.calls;r.render(s,cam);
 const out=document.createElement('canvas');out.width=o.width;out.height=o.height;const q=out.getContext('2d')!;q.drawImage(canvas,0,0);q.font='600 13px sans-serif';q.textBaseline='middle';
 for(const c of o.cells){if(!c.label)continue;const fp=(BUILDINGS as any)[c.type]||{w:6,d:6},v=new THREE.Vector3(c.x-(c.w??fp.w)*.5,0,c.z+(c.d??fp.d)*.5+1.6).project(cam),x=(v.x*.5+.5)*o.width,y=(1-(v.y*.5+.5))*o.height,tw=q.measureText(c.label).width+8;q.fillStyle='rgba(20,16,10,.7)';q.fillRect(x-4,y-9,tw,18);q.fillStyle='#fff';q.fillText(c.label,x,y);}
 const st=layer.stats(),url=out.toDataURL('image/jpeg',.88);layer.dispose();r.dispose();return {url,st,calls};
};
(window as any).hwReady=true;
