/** The block people in the studio: first way (rig0) and new way side by side, by motion, gait, people and class. */
import * as THREE from 'three';
import {CharacterRigLayer} from '../../../src/scene/characterRigLayer';
import {BlockStage} from '../../../src/scene/block/stage';
import {BlockDresser} from '../../../src/scene/block/dress';
import {newPose} from '../../../src/scene/human/skeleton';
import {gait,stand,type GaitInput} from '../../../src/scene/human/gait';
import {MOTIONS,sample} from '../../../src/scene/human/motions';
import {LOOKS,individualFor,type Role} from '../../../src/scene/peopleLook';
import {cultureForCiv} from '../../../src/scene/civPeople';
import {rigOutfit,type BodyClass} from '../../../src/scene/characterRig';
import {NEUTRAL_POSE} from '../../../src/scene/animationClips';
import {carryStyleFor,quantizeChoice} from '../../../src/scene/carryStyles';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.style.margin='0';document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9b39a');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#8f9a6c',roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);const grid=new THREE.GridHelper(60,240,'#6f7a55','#7f8a62');grid.position.y=.002;scene.add(grid);
const old=new CharacterRigLayer(scene),stage=new BlockStage(),dresser=new BlockDresser(stage.blocks);scene.add(stage.root);const cam=new THREE.PerspectiveCamera(30,1,.05,300);
type Cell={civ?:string;id?:number;type?:string;cls?:BodyClass;role?:Role;season?:'summer'|'winter';item?:string;sex?:string;old?:boolean;motion?:string;gait?:Partial<GaitInput>;phase?:number;yaw?:number;pitch?:number;dist?:number;look?:number;tier?:0|1|2;carry?:string;right?:string|null;left?:string|null;era?:number;shield?:string;uniform?:string};
const worldOf=(c:Cell)=>{const look=LOOKS[(c.civ??'aureline') as keyof typeof LOOKS],cu=cultureForCiv((c.civ??'aureline') as never,7);return {time:1,season:c.season??'summer',era:c.era??1,identity:()=>({culture:cu,teamColor:'#4a6a9a',affiliation:'#365a7e',look,...(c.uniform?{uniform:c.uniform}:{})}),gearOf:()=>({garment:{item:c.item??'lightClothes',condition:.9},...(c.shield?{shield:{kind:c.shield,condition:.9}}:{})}),roleOf:()=>c.role??(c.type&&c.type!=='worker'?c.type==='leader'?'ruler':'soldier':'worker'),projectFor:()=>undefined,farmFor:()=>null,fireLitNear:()=>false,loadOf:()=>.9,aliveIds:()=>new Set([c.id??1]),visible:()=>true} as never;};
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{const id=c.id??1,cls=c.cls??'adult',wo=worldOf(c),civ=(c.civ??'aureline') as keyof typeof LOOKS,L=c.look??.85,d=c.dist??5,y=c.yaw??.5,pi=c.pitch??.14;cam.position.set(Math.sin(y)*Math.cos(pi)*d,L+Math.sin(pi)*d,Math.cos(y)*Math.cos(pi)*d);cam.lookAt(0,L,0);const u={id,type:c.type??'worker',team:0,x:0,y:0,z:0,vx:0,vz:0,facing:0,hp:10,order:'idle',sex:c.sex} as never;
  const weapon=c.type==='spearman'||c.type==='leader'?'spear' as const:c.type==='swordsman'?'blade' as const:c.type==='archer'?'bow' as const:null,arm={weapon,shield:!!c.shield};const load=c.carry?quantizeChoice(carryStyleFor({society:civ,kind:c.carry as never,load:.9,seed:id})):null;old.beginFrame(wo,cam.position,'high',false);stage.begin();
  if(c.old){const cu=cultureForCiv(civ,7),o=rigOutfit({type:(c.type??'worker') as never,bodyClass:cls,seed:id%4,gear:(wo as {gearOf():never}).gearOf(),culture:cu,season:c.season??'summer',era:c.era??1,teamColor:'#4a6a9a',affiliation:'#365a7e',look:LOOKS[civ],individual:individualFor(LOOKS[civ],cu.key,id,cls),role:(wo as {roleOf():Role}).roleOf(),unitId:id});old.write(u,[1.65,1.65,1.65],0,1,.5,{pose:NEUTRAL_POSE,sink:0,outfit:o,cls,...(load?{carry:load}:{})});}
  else{const p=newPose(),m=c.motion?MOTIONS[c.motion]:undefined,D=dresser.dress(u,cls,wo,c.tier??0),ind=D.outfit.ind,k=LOOKS[civ].body.height;if(m)sample(p,c.motion!,c.phase??0);else if(c.gait)gait(p,{phase:c.phase??0,speed:1.3,carry:load?.style??null,load:load?.mass??0,...arm,...c.gait});else stand(p,1,.37,{phase:0,speed:0,carry:load?.style??null,...arm});
   const held=(n?:string|null)=>n?{id:n,era:c.era??1,skin:civ,condition:.9,shieldKind:c.shield}:null,hh=k*(ind?.height??1),b=(ind?.build??1)*k**.35;stage.person({id,pieces:[],pose:p,build:D.stub.build,female:D.stub.female,x:0,y:0,z:0,yaw:0,scale:[1.65*b,1.65*hh,1.65*b],q:0,toolR:held(c.right??m?.toolR),toolL:held(c.left??m?.toolL),props:m?.props,phase:c.phase??0,blocks:load?[D.sets,dresser.load(load,c.tier??0)]:[D.sets],cls});}
  old.endFrame();stage.end(false);const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);});};
W.counts=()=>[stage.blocks.stats];W.ready=true;
