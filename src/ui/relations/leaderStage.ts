/** A leader in front of their own hall: the game's own people and buildings in one small scene of its own.
 * Cheap: one person, a few buildings, one light with a small shadow, thirty frames a second, nothing while hidden. */
import * as THREE from 'three';
import {BlockStage} from '@/scene/block/stage';
import {BlockDresser,type BlockDress} from '@/scene/block/dress';
import type {PeopleWorld} from '@/scene/characterRigLayer';
import {emblem} from '@/scene/human/humanLayer';
import {P,rest,newPose} from '@/scene/human/skeleton';
import {chestFrame,foot,hang} from '@/scene/human/motions';
import {itemEraForAge} from '@/scene/itemRegistry';
import type {Season} from '@/scene/cultureGrammar';
import {CarvedBuildingLayer,applyCarvedLightRig,type CarvedInstance} from '@/scene/carvedBuildingLayer';
import {cultureForSkin} from '@/scene/civPeople';
import {lookForSkin,LOOKS,type PeopleLook} from '@/scene/peopleLook';
import type {CivSkin} from '@/scene/civSkin';
import type {RigGear} from '@/scene/characterRig';
import type {Bearing,Move} from './stance';
export type Dressed={skin:CivSkin;look:PeopleLook;era:number;id:number;gear:RigGear;teamColor:string;worldSeed:number;season?:'spring'|'summer'|'autumn'|'winter'};
export const lookOfSkin=(skin:CivSkin):PeopleLook=>(LOOKS as Record<string,PeopleLook>)[skin.id.replace(/^civ:/,'')]??lookForSkin(skin);
type V3=[number,number,number];
type Body={turn:number;lean:number;chin:number;headY:number;headZ:number;aL:V3;aR:V3;stand:number;blade:number;item:V3};
/** Face to face a leader is bareheaded or crowned: a cap that hides the eyes from this near is left at the door. */
const HIDES=new Set(['furcap','flapcap','headcloth','hood','veilwrap','feltcap','widebrim','cone','turban']);
const faceToFace=(l:PeopleLook):PeopleLook=>{
 const cap=HIDES.has(l.head.rank),paint=l.mark.pattern==='eyeBand';return cap||paint?{...l,head:cap?{...l.head,rank:'circlet'}:l.head,mark:paint?{...l.mark,p:0}:l.mark}:l;};
const still=():Body=>({turn:0,lean:0,chin:0,headY:0,headZ:0,aL:[-.06,0,-.07],aR:[-.06,0,.07],stand:1,blade:0,item:[0,0,0]});
const mixV=(a:V3,b:V3,k:number):V3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const OPEN_L:V3=[-.8,.25,-.42],OPEN_R:V3=[-.8,-.25,.42],HILT:V3=[-.42,0,-.5],STAFF:V3=[-.55,0,.2];
export const MOVE_SECONDS:Record<Move,number>={nod:1.3,refuse:2.4,rise:3.2,open:2.6,weapon:3,bow:2.2};
const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);},hump=(t:number,n:number)=>ease(t*5)*ease((n-t)*3);
/** Where the body wants to be: the lasting bearing with whatever it is doing just now on top. Pure, so it can be tested without a picture. */
export function wanted(b:Bearing,moves:readonly {m:Move;t:number}[]):Body{
 const o=still();o.turn=b.turn;o.lean=b.lean;o.chin=b.chin;o.headY=-b.turn*.72;o.stand=b.stand;o.blade=b.weapon>.25?1:0;
 let open=b.open*.55,hilt=b.weapon;
 for(const {m,t} of moves){const n=MOVE_SECONDS[m],h=hump(t,n);if(t<0||t>n)continue;
  if(m==='nod'){o.chin+=.3*h*Math.max(0,Math.sin(t*5.6));o.lean+=.05*h;}
  else if(m==='refuse'){o.headY+=.42*h*Math.sin(t*7)*(t<1.4?1:.2);o.turn+=.75*ease((t-1.1)*2)*h;o.headY-=.3*ease((t-1.1)*2)*h;o.chin-=.1*h;open=0;}
  else if(m==='rise')o.stand=Math.max(o.stand,h);
  else if(m==='open')open=Math.max(open,h);
  else if(m==='weapon'){hilt=Math.max(hilt,h);o.blade=1;o.chin-=.08*h;o.lean+=.07*h;}
  else if(m==='bow'){o.lean+=.42*h;o.chin+=.25*h;open=Math.max(open,.4*h);}}
 if(!o.blade)o.aR=mixV(o.aR,STAFF,.6);
 o.aL=mixV(o.aL,OPEN_L,open);if(o.blade){o.aR=mixV(o.aR,HILT,hilt);o.item=mixV([2.75,0,.25],[2.35,0,.55],hilt);}else o.aR=mixV(o.aR,OPEN_R,open*.45);
 return o;
}
const chase=(a:Body,b:Body,k:number)=>{for(const p of ['turn','lean','chin','headY','headZ','stand'] as const)a[p]+=(b[p]-a[p])*k;a.aL=mixV(a.aL,b.aL,k);a.aR=mixV(a.aR,b.aR,k);a.item=mixV(a.item,b.item,k);a.blade=b.blade;};
const SKY={day:['#7fa3bd','#e9dcc0'],dusk:['#5b5a78','#e0a06a'],storm:['#343c46','#8d8a84']} as const;
export class LeaderStage{
 private renderer:THREE.WebGLRenderer;private scene=new THREE.Scene();private camera=new THREE.PerspectiveCamera(27,1,.1,140);private people:BlockStage;private dresser:BlockDresser;private outfit:BlockDress|null=null;private banner:ReturnType<typeof emblem>|null=null;private pose=newPose();private tall=1;private place:CarvedBuildingLayer;
 private hemi=new THREE.HemisphereLight();private sun=new THREE.DirectionalLight();private rim=new THREE.DirectionalLight('#ffd9a0',.9);private ground:THREE.Mesh<THREE.CircleGeometry,THREE.MeshStandardMaterial>;private seat:THREE.Mesh;
 private body=still();private bearing:Bearing={stand:0,turn:0,lean:0,chin:0,open:0,weapon:0,unrest:0,sky:'day'};private moves:{m:Move;t:number}[]=[];private who:Dressed|null=null;private homes:CarvedInstance[]=[];private skyTex:THREE.CanvasTexture|null=null;
 private raf=0;private last=0;private time=0;private look={x:0,y:0};private dead=false;private wide=1;
 constructor(private readonly canvas:HTMLCanvasElement){
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
  this.scene.add(this.hemi,this.sun,this.rim);applyCarvedLightRig({renderer:this.renderer,hemi:this.hemi,sun:this.sun});
  this.sun.position.set(-4,4.6,9);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);const s=this.sun.shadow.camera;s.left=s.bottom=-7;s.right=s.top=7;s.far=30;this.sun.shadow.bias=-.0008;this.sun.shadow.normalBias=.02;this.rim.position.set(6,5,-7);
  this.ground=new THREE.Mesh(new THREE.CircleGeometry(60,40),new THREE.MeshStandardMaterial({color:'#6d6244',roughness:1}));this.ground.rotation.x=-Math.PI/2;this.ground.receiveShadow=true;this.scene.add(this.ground);
  this.seat=new THREE.Mesh(new THREE.BoxGeometry(1.15,.74,.55),new THREE.MeshStandardMaterial({color:'#5b3f27',roughness:.85}));this.seat.position.set(0,.37,-.36);this.seat.castShadow=this.seat.receiveShadow=true;this.scene.add(this.seat);
  this.people=new BlockStage();this.dresser=new BlockDresser(this.people.blocks);this.scene.add(this.people.root);this.place=new CarvedBuildingLayer(this.scene);
 }
 wear(w:Dressed){
  this.who=w;const look=faceToFace(w.look);const culture=cultureForSkin(w.skin,w.worldSeed%997+1),season=(w.season??'summer') as Season;
  const gear=w.gear.garment?w.gear:{...w.gear,garment:{item:season==='winter'?'woolCoat' as const:w.era<1?'skinClothes' as const:'lightClothes' as const,condition:.95}},world={time:0,season,era:w.era,identity:()=>({culture,teamColor:w.teamColor,look}),gearOf:()=>gear,roleOf:()=>'ruler' as const} as unknown as PeopleWorld;
  this.dresser.begin();this.outfit=this.dresser.dress({id:w.id,type:'leader',team:0,order:'idle',x:0,y:0,z:0,vx:0,vz:0,facing:0,hp:1},'leader',world,0);this.tall=look.body.height*(this.outfit.stub.female>.5?.955:1);
  this.banner=emblem('standard',culture,w.teamColor,look,w.era,w.gear);
  const at=(type:string,id:number,x:number,z:number,yaw:number,w0:number,d:number):CarvedInstance=>({worldSeed:w.worldSeed,type,id,era:w.era,footprint:{w:w0,d},settlementSeed:w.id,skin:w.skin,prosperity:.7,lit:true,x,y:0,z,yaw});
  this.homes=[at('townhall',11,-1.5,-13,.12,11,9),at(w.era?'house':'hut',12,-13,-15,.6,6,6),at('hut',13,11.5,-14,-.5,5,5),at('warehouse',14,16,-24,-.4,7,6),at('hut',15,-4,-29,.2,5,5),at('hearth',16,5.4,-6.4,0,2,2)];
  this.ground.material.color.set(w.skin.palette?.ground?.hex??'#6d6244').lerp(new THREE.Color('#6a6352'),.5);
 }
 stand(b:Bearing){if(b.sky!==this.bearing.sky||!this.skyTex)this.paint(b.sky);this.bearing=b;}
 private paint(k:Bearing['sky']){
  const c=document.createElement('canvas');c.width=4;c.height=128;const x=c.getContext('2d')!,g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,SKY[k][0]);g.addColorStop(.72,SKY[k][1]);g.addColorStop(1,SKY[k][1]);x.fillStyle=g;x.fillRect(0,0,4,128);
  this.skyTex?.dispose();this.skyTex=new THREE.CanvasTexture(c);this.skyTex.colorSpace=THREE.SRGBColorSpace;this.scene.background=this.skyTex;this.scene.fog=new THREE.Fog(SKY[k][1],16,64);
  this.sun.intensity=k==='day'?3.1:k==='dusk'?2.3:1.35;this.sun.color.set(k==='day'?'#fff0d6':k==='dusk'?'#ffc089':'#cfd8e2');this.hemi.intensity=k==='storm'?1:1.25;this.rim.intensity=k==='dusk'?1.7:.8;
 }
 react(moves:readonly Move[]){let d=0;for(const m of moves){this.moves.push({m,t:-d});d+=m==='rise'?.35:MOVE_SECONDS[m]*.7;}}
 /** For those who want no motion: the settled picture, drawn once. */
 settle(){for(let i=0;i<34;i++)this.step(.1);this.draw();}
 /** Where the viewer's hand is, -1..1: the eyes follow a little. */
 watch(x:number,y:number){this.look={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y))};}
 resize(w:number,h:number){if(w<2||h<2)return;this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.wide=w/h;this.camera.updateProjectionMatrix();}
 start(){if(this.raf||this.dead)return;this.last=performance.now();const tick=(now:number)=>{this.raf=requestAnimationFrame(tick);if(document.hidden||now-this.last<31)return;const dt=Math.min(.1,(now-this.last)/1000);this.last=now;this.frame(dt);};this.raf=requestAnimationFrame(tick);}
 frame(dt:number){this.step(dt);this.draw();}
 step(dt:number){this.time+=dt;for(const x of this.moves)x.t+=dt;this.moves=this.moves.filter(x=>x.t<MOVE_SECONDS[x.m]);
  chase(this.body,wanted(this.bearing,this.moves),1-Math.exp(-dt*5.5));}
 draw(){
  const w=this.who,o=this.outfit;if(!w||!o||this.dead)return;const b=this.body,sit=1-b.stand,q=rest(this.pose),br=Math.sin(this.time*1.5),glance=Math.sin(this.time*.31)*Math.sin(this.time*.83)*(.05+.16*this.bearing.unrest),m=(x:number,y:number)=>x+(y-x)*sit;
  q[P.pelvis]=.012*Math.sin(this.time*.4)*b.stand;q[P.pelvis+1]=m(.937,.61);q[P.pelvis+2]=m(0,-.24);foot(q,1,m(.12,.16),m(.03,.2),0,10);foot(q,-1,m(-.12,-.15),m(-.03,.27),0,14);
  q[P.pelvisRot]=b.lean*.35;q[P.spine]=b.lean*.35+.02;q[P.chest]=b.lean*.3+br*.012;q[P.head]=b.chin-b.lean*.55+this.look.y*.07;q[P.head+1]=b.headY+this.look.x*.16+glance;q[P.head+2]=b.headZ;
  chestFrame(q);const arm=(sd:1|-1,a:readonly number[],rz:number)=>{const h=Math.max(0,-a[0]);hang(q,sd,h+.04+.25*sit,.1+Math.max(0,rz),.22+h*.9+.8*sit,rz<0?1.1:.2);};arm(1,b.aL,-b.aL[2]);arm(-1,b.aR,b.aR[2]);
  if(b.blade){const k=Math.min(1,Math.max(0,-b.aR[2]*2));q[P.axisR]=.25*k;q[P.axisR+1]=-1;q[P.axisR+2]=.35;q[P.axisR+3]=1;}
  else{const h=P.handR;q[h]=-.36;q[h+1]=m(1.12,.98);q[h+2]=m(.2,.24);q[h+3]=.3;q[P.axisR]=0;q[P.axisR+1]=1;q[P.axisR+2]=.02;q[P.axisR+3]=1;q[P.faceR]=-1;q[P.faceR+1]=0;q[P.faceR+2]=.3;}
  // the camera keeps the face in the left part of a wide picture, where no words stand
  const eye=1.98-.2*sit,side=this.wide>1.25?.6*Math.min(1.35,this.wide/1.6):0,far=this.wide>1.7?5.2:5.7;this.camera.position.set(side*.5,eye-.3,far);this.camera.lookAt(side,eye-.28,0);
  this.seat.visible=true;const S=1.95*this.tall;this.people.begin();
  this.people.person({id:w.id,pieces:[],blocks:[o.sets],cls:'leader',pose:q,build:o.stub.build,female:o.stub.female,x:0,y:0,z:0,yaw:b.turn,scale:[S,S,S],q:0,phase:0,toolR:b.blade?{id:w.era>=1?'blade':'axe',skin:w.look.id,era:itemEraForAge(w.era),condition:.95}:this.banner});this.people.end(true);
  this.place.sync(this.homes,this.camera.position,()=>0);this.renderer.render(this.scene,this.camera);
 }
 dispose(){this.dead=true;cancelAnimationFrame(this.raf);this.people.dispose();this.place.dispose();this.skyTex?.dispose();this.ground.geometry.dispose();this.ground.material.dispose();this.seat.geometry.dispose();(this.seat.material as THREE.Material).dispose();this.renderer.dispose();this.renderer.forceContextLoss();}
}
