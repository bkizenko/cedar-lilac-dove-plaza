/** The inside of one house: its own small scene, drawn alone while the player is in there. Made from src/game/roomPlan.ts; nothing of the world outside is drawn, so it is light on any machine. */
import {furnishShip,hullShell} from './shipRoom';
import {furnishWork} from './workRoomArt';
import {civicSkin,furnishCivic} from './civicArt';
import {furnishHome} from './homeArt';
import {buildShell,contact,HOME_SKIN,outside,shafts,skin,type Skin} from './roomShell';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import {sizeOf,type RoomPlan,type Thing} from '../game/roomPlan';
import {TEAM_STYLE} from '../game/constants';
import {BlockStage} from './block/stage';
import {BlockDresser} from './block/dress';
import {newPose} from './human/skeleton';
import {sample,type MotionId} from './human/motions';
import {gait} from './human/gait';
import type {PeopleWorld} from './characterRigLayer';
import {cultureForSkin} from './civPeople';
import {dressedOf} from '../ui/relations/dressed';

type G=THREE.BufferGeometry;type Light={x:number;y:number;z:number;big:boolean;steady?:boolean;bare?:boolean};
const col=new THREE.Color();
function paint(g:G,c:string,shade=.12){const q=g.index?g.toNonIndexed():g;for(const k of Object.keys(q.attributes))if(!['position','normal'].includes(k))q.deleteAttribute(k);const n=q.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i+=3){col.set(c);const f=1-shade*((Math.imul(i+7,2654435761)>>>0)/4294967296);for(let j=0;j<3;j++){a[(i+j)*3]=col.r*f;a[(i+j)*3+1]=col.g*f;a[(i+j)*3+2]=col.b*f;}}q.setAttribute('color',new THREE.BufferAttribute(a,3));return q;}
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),S=new THREE.Vector3(1,1,1),T=new THREE.Vector3();
export class Pile{list:G[]=[];private base=new THREE.Matrix4();
 at(x:number,z:number,r=0){this.base.makeRotationY(r).setPosition(x,0,z);return this;}
 add(g:G,c:string,x:number,y:number,z:number,rx=0,ry=0,rz=0,shade?:number){const p=paint(g,c,shade);M.compose(T.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),S);p.applyMatrix4(M).applyMatrix4(this.base);this.list.push(p);return this;}
 box(c:string,w:number,h:number,d:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){return this.add(new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);}
 rod(c:string,r0:number,r1:number,h:number,x:number,y:number,z:number,rx=0,ry=0,rz=0,n=8){return this.add(new THREE.CylinderGeometry(r1,r0,h,n),c,x,y,z,rx,ry,rz);}
 ball(c:string,r:number,x:number,y:number,z:number,sy=1,n=8){const g=new THREE.SphereGeometry(r,n,Math.max(5,n-2));g.scale(1,sy,1);return this.add(g,c,x,y,z);}
}
type Old='daub'|'wood'|'stone'|'plaster'|'panel'|'earth'|'boards'|'flags'|'hide'|'thatch';
const LOOK=(age:number,kind:RoomPlan['kind']):{wall:Old;wc:string;floor:Old;fc:string;beam:string;roof:string}=>kind==='works'?age>=10?{wall:'panel',wc:'#d3dadd',floor:'panel',fc:'#8a949a',beam:'#aab4b9',roof:'#bcc5c9'}:age>=8?{wall:'plaster',wc:'#aeb3ad',floor:'panel',fc:'#6d7575',beam:'#59646a',roof:'#959c9b'}:age>=5?{wall:'stone',wc:'#8a5a48',floor:'flags',fc:'#6f6a62',beam:'#3f4446',roof:'#5b5148'}:{wall:'wood',wc:'#76532f',floor:'earth',fc:'#665035',beam:'#4c351e',roof:'#7a6238'}:kind==='public'?age>=10?LOOK(age,'works'):age===3||age===4?{wall:'stone',wc:'#a89c84',floor:'flags',fc:'#8d8271',beam:'#553a20',roof:'#8d6a42'}:LOOK(age,'hall'):kind==='craft'?LOOK(age,'shop'):kind==='cabin'?age>=7?{wall:'panel',wc:'#aeb6b6',floor:'panel',fc:'#6f777b',beam:'#8d979b',roof:'#a2abad'}as const:{wall:'wood',wc:'#6f4c2b',floor:'boards',fc:'#80603b',beam:'#4a3320',roof:'#6a4a2b'}as const:age>=11?{wall:'panel',wc:'#cfd6da',floor:'panel',fc:'#8f989e',beam:'#a9b2b8',roof:'#b9c1c6'}as const:age>=8?{wall:'plaster',wc:'#cdbf9f',floor:'boards',fc:'#7d5836',beam:'#6d4c30',roof:'#c9c0ac'}as const:age>=5?{wall:kind==='holy'||kind==='hall'?'stone':'plaster',wc:kind==='holy'||kind==='hall'?'#8f8877':'#bfae8b',floor:kind==='home'||kind==='shop'?'boards':'flags',fc:kind==='home'||kind==='shop'?'#77532f':'#7d766a',beam:'#4f3620',roof:'#5f4427'}as const:age>=2?{wall:kind==='home'?'daub':'wood',wc:kind==='home'?'#a98a5e':'#80592f',floor:'earth',fc:'#6d5334',beam:'#553a20',roof:'#8d7440'}as const:{wall:kind==='home'?'daub':'wood',wc:kind==='home'?'#99784c':'#7a552f',floor:'earth',fc:'#654c2f',beam:'#5a4024',roof:'#88703e'}as const;
const WOOD='#7b5431',DARK='#573a20',CLAY='#a8623a',FUR=['#7d6248','#5f4a38','#a48a66'],TAU=Math.PI*2;
function furnish(p:Pile,t:Thing,age:number,team:string,lights:Light[],roof:number){
 p.at(t.x,t.z,(t.r??0)*Math.PI/2);const seed=Math.abs(Math.round(t.x*13+t.z*29));
 switch(t.k){
  case'fire':case'bigfire':{const R=t.k==='fire'?.48:.8,n=t.k==='fire'?9:13;for(let i=0;i<n;i++){const a=i/n*TAU;p.ball(i%2?'#6f6a62':'#857d70',.13+.03*(i%3),Math.cos(a)*R,.08,Math.sin(a)*R,.8,6);}p.rod('#1d1713',R*.8,R*.8,.03,0,.02,0,0,0,0,14);for(let i=0;i<4;i++)p.rod('#3a2516',.06,.05,R*1.5,0,.12+.03*i,0,Math.PI/2,i*.8,.12);
   lights.push({x:t.x,y:.55,z:t.z,big:t.k==='bigfire'});if(t.k==='fire'){for(const s of[-1,1])p.rod(DARK,.025,.025,1.15,s*.55,.57,0);p.rod(DARK,.02,.02,1.25,0,1.12,0,0,0,Math.PI/2);p.rod('#26221f',.01,.01,.42,0,.93,0);p.add(new THREE.SphereGeometry(.19,10,6,0,TAU,Math.PI*.42),'#2b2725',0,.76,0);}break;}
  case'bed':if(age<2){p.box('#8a7442',.92,.1,1.95,0,.05,0);p.box(FUR[seed%3],.86,.07,1.55,0,.13,.14);p.ball('#8f7a5c',.2,0,.17,-.74,.5);}else{for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])p.rod(DARK,.04,.04,b<0?.75:.5,a*.43,b<0?.37:.25,b*.94);p.box(WOOD,.9,.09,1.9,0,.36,0);p.box('#c9b88f',.84,.13,1.82,0,.46,0);p.box(age>=5?['#7a3b34','#4d5f73','#66713f'][seed%3]:FUR[seed%3],.88,.08,1.3,0,.55,.27);p.box('#e2d8bd',.6,.12,.32,0,.57,-.72);}break;
  case'shelf':for(const y of[.55,1.05,1.55])p.box(WOOD,1.6,.05,.36,0,y,0);for(const s of[-1,1])p.box(DARK,.06,1.65,.36,s*.78,.82,0);for(let i=0;i<Math.min(9,(t.n??4)*2);i++){const y=[.58,1.08,1.58][i%3],a=-.6+(i*.37)%1.25;p.ball(i%4?CLAY:'#c8b27c',.1+.02*(i%3),a,y+.09,0,1.05,8);}break;
  case'jar':p.ball(CLAY,.25,0,.27,0,1.1,10);p.rod('#8f4f2d',.11,.15,.14,0,.58,0,0,0,0,10);p.rod('#3a2417',.12,.12,.02,0,.655,0,0,0,0,10);break;
  case'sack':for(let i=0;i<2+(seed%2);i++)p.ball(i%2?'#b39a68':'#a68d5c',.27,(i-.7)*.16,.2+i*.23,(i%2)*.1,.78,8);break;
  case'crate':p.box('#8a6338',.74,.6,.74,0,.3,0);for(const y of[.08,.52])p.box(DARK,.78,.07,.78,0,y,0);for(let i=0;i<5;i++)p.ball(i%2?'#7b6a5a':'#5e7f74',.13,-.2+.1*i,.63,-.15+.08*(i%4),.9,6);break;
  case'logs':for(let y=0,n=4;n>0;y++,n--)for(let i=0;i<n;i++)p.rod(i%2?'#7a5432':'#6b4829',.115,.115,1.7,0,.12+y*.2,(i-(n-1)/2)*.235,0,0,Math.PI/2,8);break;
  case'stones':for(let i=0;i<9;i++)p.ball(i%2?'#8b867c':'#a09a8e',.2+.04*(i%3),Math.cos(i*2.4)*.36,.15+Math.floor(i/5)*.24,Math.sin(i*2.4)*.3,.8,5);break;
  case'table':p.box(WOOD,2.15,.08,.92,0,.78,0);for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])p.box(DARK,.09,.76,.09,a*.96,.38,b*.36);p.rod(CLAY,.13,.17,.07,-.5,.86,.1,0,0,0,12);p.ball('#c79a55',.13,.3,.88,-.1,.6);p.rod('#8a5a30',.05,.06,.14,.65,.89,.2);break;
  case'bench':p.box(WOOD,1.9,.07,.34,0,.45,0);for(const s of[-1,1])p.box(DARK,.08,.44,.3,s*.8,.22,0);break;
  case'rack':for(const y of[.45,1.35])p.box(DARK,1.9,.07,.1,0,y,-.05);for(const s of[-1,1])p.box(DARK,.09,1.6,.12,s*.92,.8,-.05);if(age>=6)for(let i=0;i<(t.n??0);i++){const a=-.78+i*.22;p.box('#6b4527',.045,.5,.07,a,.38,.06,-.08);p.rod('#2c2e31',.017,.02,.85,a,1.0,.02,-.08);p.box('#3a3c40',.05,.16,.06,a,.66,.05,-.08);}else for(let i=0;i<(t.n??0);i++){const a=-.78+i*.22;p.rod('#8a6842',.018,.018,2.05,a,1.03,.06,-.08);p.add(new THREE.ConeGeometry(.045,.24,4),age<1?'#4a4742':age<2?'#b08040':'#aeb4b8',a,2.13,-.03,-.08);}break;
  case'seat':p.box(WOOD,.9,.12,.75,0,.5,0);p.box(DARK,.9,1.35,.1,0,1.1,-.36);for(const s of[-1,1]){p.box(DARK,.1,.8,.75,s*.42,.4,0);p.ball('#c9a24c',.08,s*.42,1.83,-.36);}p.box(team,.74,.05,.6,0,.585,.03);break;
  case'banner':p.rod(DARK,.025,.025,1.05,0,2.75,.04,0,0,Math.PI/2);p.box(team,.86,1.55,.02,0,1.95,.04);p.box('#e6d6a8',.86,.06,.025,0,1.3,.045);p.ball('#e6d6a8',.15,0,2.05,.05,1,8);break;
  case'anvil':p.rod('#6b4829',.27,.24,.55,0,.27,0);p.box('#4d5054',.62,.16,.24,0,.66,0);p.add(new THREE.ConeGeometry(.1,.3,8),'#4d5054',.44,.67,0,0,0,-Math.PI/2);p.rod('#8a6842',.02,.02,.4,0,.77,.05,0,.7,Math.PI/2);p.box('#3c3e41',.1,.1,.2,.14,.78,-.06,0,.7);break;
  case'altar':p.box('#a79f8c',1.8,.95,.75,0,.47,0);p.box('#beb6a2',2,.1,.9,0,1,0);p.box(team,.6,.02,.94,0,1.055,0);p.rod('#c9a24c',.16,.09,.22,0,1.17,0,0,0,0,12);break;
  case'candle':p.rod('#8b7a45',.11,.05,1.15,0,.57,0);p.rod('#efe6cb',.045,.045,.26,0,1.27,0);lights.push({x:t.x,y:1.5,z:t.z,big:false,steady:true});break;
  case'lamp':p.rod('#3a3a3a',.012,.012,.55,0,roof-.28,0);p.ball('#fff1c4',.12,0,roof-.62,0,1,10);break;
  case'chest':p.box('#7c5530',.9,.42,.52,0,.21,0);p.rod('#85603a',.26,.26,.9,0,.42,0,0,0,Math.PI/2,12);for(const s of[-1,0,1])p.box('#4d4a45',.06,.5,.56,s*.33,.24,0);break;
  case'basket':p.rod('#a88850',.2,.28,.36,0,.18,0,0,0,0,10);for(let i=0;i<6;i++)p.ball(i%2?'#8b2f3a':'#6e7d3b',.09,Math.cos(i)*.13,.37,Math.sin(i)*.13,1,6);break;
  case'loom':for(const s of[-1,1])p.box(DARK,.08,1.8,.08,s*.68,.9,0);for(const y of[.35,1.7])p.box(WOOD,1.45,.08,.1,0,y,0);for(let i=0;i<18;i++)p.box('#ded0ac',.012,1.3,.012,-.58+i*.068,1.03,0);p.box(team,1.2,.5,.03,0,1.36,.01);break;
  case'stove':p.box('#2f3134',.78,.72,.6,0,.5,0);for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])p.rod('#232527',.03,.03,.16,a*.32,.08,b*.24);p.box('#3d4044',.86,.05,.66,0,.88,0);for(const s of[-1,1])p.rod('#1d1e20',.12,.12,.02,s*.2,.915,.03,0,0,0,12);p.box('#ff9a3c',.3,.1,.02,0,.42,.305);p.rod('#2a2c2f',.075,.075,Math.max(.6,roof-.95),.22,(roof+.9)/2,-.2,0,0,0,10);p.rod('#a9583a',.13,.15,.2,-.2,1.02,.03,0,0,0,10);lights.push({x:t.x,y:.5,z:t.z+.5,big:false,steady:true});break;
  case'sofa':{const c=['#7a4a3c','#4b6272','#6d7245','#8a6a3a'][seed%4];p.box(c,1.95,.3,.8,0,.27,0);p.box(c,1.95,.5,.2,0,.62,-.32);for(const s of[-1,1]){p.box(c,.2,.46,.8,s*.9,.42,0);p.box('#d9ccae',.36,.3,.12,s*.55,.6,-.14,0,0,s*.2);}break;}
  case'desk':p.box('#5a3a22',1.8,.09,.8,0,.8,.1);for(const s of[-1,1])p.box('#6b4629',.42,.74,.7,s*.66,.38,.1);p.box('#2f3236',.5,.09,.42,0,.5,-.62);p.box('#2f3236',.5,.62,.08,0,.86,-.82);p.box('#efe9da',.3,.015,.22,-.25,.855,.12);p.rod('#8c6b2f',.02,.05,.3,.55,.98,.05);p.ball('#3f6b4a',.12,.55,1.15,.05,.6,10);p.box(team,.5,.02,.3,.2,.85,.16);break;
  case'screen':p.box('#6a4a2c',.86,.5,.36,0,.25,0);if(age<8){p.box('#7b5531',.6,.36,.24,0,.69,0);p.ball('#d8c48c',.1,-.13,.7,.12,1,10);p.ball('#d8c48c',.035,.14,.76,.13);p.ball('#d8c48c',.035,.14,.62,.13);}else if(age<9){p.box('#4d4038',.66,.5,.36,0,.76,0);p.box('#9fb7bd',.46,.36,.02,-.05,.77,.185);for(const s of[-1,1])p.rod('#b9bdc0',.008,.008,.5,s*.12,1.2,0,0,0,s*-.4);}else{p.box('#17191c',.95,.56,.04,0,.9,0);p.box('#5fa3c4',.89,.5,.01,0,.9,.026);p.box('#17191c',.3,.1,.16,0,.56,0);}break;
  case'plant':p.rod('#a9583a',.17,.12,.3,0,.15,0,0,0,0,10);for(let i=0;i<7;i++)p.ball(i%2?'#4f7f3d':'#5f9348',.15,Math.cos(i*2.4)*.13,.5+.07*i,Math.sin(i*2.4)*.13,1.1,6);break;
  case'hide':break;
 }
}
export class Room{
 readonly scene=new THREE.Scene();readonly camera=new THREE.PerspectiveCamera(66,1,.05,60);
 private people=new BlockStage();private dresser=new BlockDresser(this.people.blocks);private dressed=new Map<number,{o:ReturnType<BlockDresser['dress']>;skin:ReturnType<typeof dressedOf>}>();private flames:THREE.Mesh[]=[];private glow:THREE.PointLight[]=[];private textures:THREE.Texture[]=[];private trash:{dispose():void}[]=[];private time=0;private pose=newPose();
 constructor(readonly plan:RoomPlan,private g:Game,team:number){
  const p=plan,L=LOOK(p.age,p.kind),pile=new Pile(),lights:Light[]=[],X=p.w/2,Z=p.d/2,H=p.h,tint=TEAM_STYLE[team]?.unit??'#a04030',day=!g.isNight();
  this.scene.background=new THREE.Color('#120d09');
  const mat=(k:Old,c:string,u:number,v:number,side:THREE.Side=THREE.FrontSide)=>{const like=p.hull&&p.hull.shape!=='wood'||k==='panel'&&p.kind==='works'&&p.age<10,to=(k==='panel'?p.age>=10&&!p.hull?'pod':'steel':k) as Skin,kind:Skin=like&&(k==='panel'||k==='plaster')?c===L.fc||c===p.hull?.floor?'grate':'steel':to,d=skin(kind,c),tex=(rgb:boolean)=>{const t=new THREE.CanvasTexture(d.map);if(rgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(u,v);this.textures.push(t);return t;},m=new THREE.MeshStandardMaterial({map:tex(true),bumpMap:tex(false),bumpScale:d.bump*2,roughness:kind==='steel'||kind==='grate'?.6:.93,metalness:kind==='steel'||kind==='grate'?.25:0,side});this.trash.push(m);return m;},mesh=(geo:G,m:THREE.Material,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.receiveShadow=true;this.trash.push(geo);this.scene.add(o);return o;};
  if(p.home){this.home(pile,tint,day);this.scene.add(this.people.root);this.dress(g);return;}
  if(p.kind==='mine')this.mine(p,pile,(geo,m,x,y,z,rx,ry)=>{mesh(geo,m,x,y,z,rx,ry);},(k,c,u,v)=>mat(k,c,u,v,THREE.DoubleSide),lights);
  else if(p.hull)hullShell(p,pile,(geo,m)=>{mesh(geo,m);},(k,c)=>mat(k,c,1,1,THREE.DoubleSide),c=>{const m=new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide});this.trash.push(m);return m;},day);
  else if(p.round){
   mesh(new THREE.CircleGeometry(X,28),mat(L.floor,L.fc,2,2),0,0,0,-Math.PI/2);mesh(new THREE.CylinderGeometry(X,X,1.75,28,1,true),mat(L.wall,L.wc,7,1,THREE.BackSide),0,.87);mesh(new THREE.ConeGeometry(X+.02,1.75,28,1,true),mat('thatch',L.roof,8,2,THREE.BackSide),0,1.75+.87);
   pile.at(0,0);for(let i=0;i<9;i++){const a=(i+.5)/9*TAU;pile.rod(L.beam,.05,.05,1.75,Math.cos(a)*(X-.06),.87,Math.sin(a)*(X-.06));const l=Math.hypot(X,1.75);pile.at(0,0,a);pile.rod(L.beam,.045,.035,l,X/2,1.75+.85,0,0,0,Math.atan2(X,1.75));pile.at(0,0);}
   pile.ball('#a9753f',.05,0,2.3,.35);for(let i=0;i<5;i++){const a=i*1.3+.6;pile.ball(i%2?'#7d8a45':'#9a6a3d',.09,Math.cos(a)*X*.55,2.05,Math.sin(a)*X*.55,1.6,6);}
  }else{
   mesh(new THREE.PlaneGeometry(p.w,p.d),mat(L.floor,L.fc,p.w/2.4,p.d/2.4),0,0,0,-Math.PI/2);
   const side=mat(L.wall,L.wc,p.d/2.6,H/2.6),front=mat(L.wall,L.wc,p.w/2.6,H/2.6);mesh(new THREE.PlaneGeometry(p.w,H),front,0,H/2,-Z);mesh(new THREE.PlaneGeometry(p.w,H),front,0,H/2,Z,0,Math.PI);mesh(new THREE.PlaneGeometry(p.d,H),side,-X,H/2,0,0,Math.PI/2);mesh(new THREE.PlaneGeometry(p.d,H),side,X,H/2,0,0,-Math.PI/2);
   const flat=p.kind==='cabin'||p.age>=8&&p.kind!=='holy'||p.kind==='works'&&p.age>=6,rise=flat?0:Math.min(2.2,X*.55);if(flat)mesh(new THREE.PlaneGeometry(p.w,p.d),mat('plaster',L.roof,2,2),0,H,0,Math.PI/2);
   else{const l=Math.hypot(X,rise),r=mat(p.age>=5?'wood':'thatch',L.roof,p.d/2,l/2,THREE.DoubleSide);for(const q of[-1,1]){const v=new Float32Array([q*X,H,-Z,0,H+rise,-Z,0,H+rise,Z,q*X,H,-Z,0,H+rise,Z,q*X,H,Z]),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(v,3));geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,0,1,1,1,0,0,1,1,1,0]),2));geo.computeVertexNormals();mesh(geo,r);}
    const gable=new THREE.Shape([new THREE.Vector2(-X,0),new THREE.Vector2(X,0),new THREE.Vector2(0,rise)]);for(const s of[-1,1])mesh(new THREE.ShapeGeometry(gable),mat(L.wall,L.wc,.4,.4,THREE.DoubleSide),0,H,s*Z);}
   pile.at(0,0);for(let i=0,n=Math.max(2,Math.round(p.d/2.2));i<=n;i++){const z=-Z+.09+i*(p.d-.18)/n;pile.box(L.beam,p.w,.2,.18,0,H-.08,z);for(const s of[-1,1])pile.box(L.beam,.17,H,.17,s*(X-.07),H/2,z);if(!flat)pile.box(L.beam,.12,rise,.12,0,H+rise/2,z);}
   for(const s of[-1,1])pile.box(L.beam,.14,.16,p.d,s*(X-.06),.08,0);
   // windows with the hour of the day in them
   const light=new THREE.MeshBasicMaterial({color:day?'#dfeaf0':'#1d2a44'});this.trash.push(light);if(p.age>=1)for(const s of[-1,1])for(let i=0,n=Math.max(1,Math.floor(p.d/4));i<n;i++){const z=-Z+(i+.5)*p.d/n+.55;mesh(new THREE.PlaneGeometry(.62,.6),light,s*(X-.02),1.65,z,0,-s*Math.PI/2);for(const[y,h]of[[1.32,.08],[1.98,.08]])pile.box(L.beam,.1,h,.8,s*(X-.05),y,z);for(const q of[-.36,.36,0])pile.box(L.beam,.08,.66,q?.09:.03,s*(X-.05),1.65,z+q);}
  }
  // the door, with a line of the light outside round it
  if(!p.hull){const dz=Z-(p.round?.12:.03),glare=new THREE.MeshBasicMaterial({color:day?'#fff3d6':'#33456b'});this.trash.push(glare);mesh(new THREE.PlaneGeometry(1.16,1.98),glare,0,.99,dz,0,Math.PI);pile.at(0,dz-.05);
  for(let i=0;i<5;i++)pile.box(i%2?'#6d4a2a':'#77522f',.2,1.9,.05,-.42+i*.21,.95,0);for(const y of[.4,1.5])pile.box(DARK,1.05,.12,.04,0,y,-.04);for(const s of[-1,1])pile.box(L.beam,.14,2.1,.16,s*.63,1.05,0);pile.box(L.beam,1.42,.16,.18,0,2.08,0);pile.ball('#b89a55',.05,.36,1,-.06);}
if(p.hull&&!p.hull.lamps){const bulb=new THREE.MeshBasicMaterial({color:'#ffd58a'}),n=Math.max(2,Math.min(5,Math.round(p.d/5)));this.trash.push(bulb);for(let i=0;i<n;i++){const z=-Z+(i+.5)*p.d/n,x=(i%2?1:-1)*.42;pile.at(0,0).rod('#2e2a24',.008,.008,.24,x,H-.3,z,0,0,0,4);pile.rod('#3a3128',.085,.085,.03,x,H-.42,z,0,0,0,8);pile.rod('#3a3128',.09,.09,.03,x,H-.64,z,0,0,0,8);for(let k=0;k<4;k++)pile.rod('#3a3128',.008,.008,.22,x+Math.cos(k*1.57)*.075,H-.53,z+Math.sin(k*1.57)*.075,0,0,0,4);mesh(new THREE.CylinderGeometry(.05,.05,.15,8),bulb,x,H-.53,z);if(i%Math.ceil(n/3)===0){const q=new THREE.PointLight('#ffdfb8',11,10,1.5);q.position.set(x,H-.6,z);q.userData={at:11};this.glow.push(q);this.scene.add(q);}}}
  for(const t of p.things){pile.at(t.x,t.z,(t.r??0)*Math.PI/2);if(!furnishWork(pile,t,p,lights,tint)&&!furnishShip(pile,t,p,lights,tint))furnish(pile,t,p.age,tint,lights,H);}
  const all=mergeGeometries(pile.list,false);for(const q of pile.list)q.dispose();if(all){const m=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:p.hull&&p.hull.shape!=='wood'?.6:.82,metalness:p.hull&&p.hull.shape!=='wood'?.15:.02});this.trash.push(m);mesh(all,m).castShadow=true;}
  if(!p.hull||p.hull.bow>=.9)contact(p.things.filter(t=>t.k!=='mast').map(t=>{const [w,d]=sizeOf(t);return{x:t.x,z:t.z,w,d};}).filter(q=>q.w>0),p,this.scene,o=>{this.trash.push(o);});else contact(p.things.map(t=>{const [w,d]=sizeOf(t);return{x:t.x,z:t.z,w,d};}).filter(q=>q.w>0),{...p,w:p.w*3,d:p.d*2},this.scene,o=>{this.trash.push(o);});
  const flame=[new THREE.MeshBasicMaterial({color:'#ff8a2a',transparent:true,opacity:.85}),new THREE.MeshBasicMaterial({color:'#ffd873',transparent:true,opacity:.95})];this.trash.push(...flame);
  for(const l of lights){const k=l.steady?.18:l.big?1.5:1;for(let i=0;i<(l.bare?0:l.steady?1:5);i++){const f=mesh(new THREE.ConeGeometry(.13*k,.5*k,6),flame[i%2],l.x+(l.steady?0:Math.cos(i*2.5)*.12*k),l.steady?l.y-.08:.34*k,l.z+(l.steady?0:Math.sin(i*2.5)*.12*k));f.userData.k=i;this.flames.push(f);}
   if(this.glow.length<4){const q=new THREE.PointLight('#ffc08a',l.steady?3:l.big?17:8.5,l.steady?6:15,1.7);q.position.set(l.x,l.steady?l.y:l.y+.65,l.z);q.userData={at:q.intensity};this.glow.push(q);this.scene.add(q);}}
  if(p.hull?.lamps){const c=p.hull.lamps,bulb=new THREE.MeshBasicMaterial({color:c}),n=Math.max(2,Math.round(p.d/4.5));this.trash.push(bulb);for(let i=0;i<n;i++){const z=-Z+(i+.5)*p.d/n;mesh(new THREE.BoxGeometry(.7,.05,.16),bulb,0,H-.2,z);if(i%Math.ceil(n/3)===0){const q=new THREE.PointLight(c,13,11,1.5);q.position.set(0,H-.45,z);q.userData={at:13,steady:1};this.glow.push(q);this.scene.add(q);}}}
  if(p.things.some(t=>t.k==='lamp')){const q=new THREE.PointLight('#fff0cf',26,16,1.5);q.position.set(0,H-.7,0);q.userData={at:26,steady:1};this.glow.push(q);this.scene.add(q);}
  {const q=this.glow[0];if(q){this.hearth=q;q.castShadow=true;q.shadow.mapSize.set(512,512);q.shadow.bias=-.004;q.shadow.normalBias=.05;q.shadow.camera.near=.15;q.shadow.camera.far=16;this.trash.push(q.shadow as unknown as {dispose():void});}for(const q of this.glow)if(p.hull){q.intensity*=1.35;q.userData.at=q.intensity;}}
  this.scene.add(new THREE.HemisphereLight(day?'#e6e8ea':'#7d86a5','#6b5a48',(day?1.15:.6)*(p.hull?.shape==='wood'||p.age<8&&['craft','works','public'].includes(p.kind)?1.35:1)));const out=new THREE.PointLight(day?'#ffe9c2':'#6e83b8',day?7:2,7,1.6);out.position.set(0,p.hull?H-.4:1.6,Z-.7);this.scene.add(out);
  this.scene.add(this.people.root);this.dress(g);
 }
 /** A gallery: rough rock close about, a set of props every two steps, the seam in the face. */
 private mine(p:RoomPlan,pile:Pile,mesh:(g:THREE.BufferGeometry,m:THREE.Material,x?:number,y?:number,z?:number,rx?:number,ry?:number)=>void,mat:(k:Old,c:string,u:number,v:number)=>THREE.Material,lights:Light[]){
  const X=p.w/2,Z=p.d/2,H=p.h,age=p.age,rough=(a:number,b:number)=>{const s=Math.sin(a*12.98+b*78.23)*43758.5;return s-Math.floor(s);};
  // one skin of rock round the gallery, from foot to foot over the crown
  const N=11,M=26,v:number[]=[],uv:number[]=[],ix:number[]=[];for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const a=i/N*Math.PI,z=-Z-.4+j/M*(p.d+.4),q=(rough(i,j)-.5)*.34*(i===0||i===N?.3:1),c=Math.cos(a),s=Math.sin(a);v.push(Math.sign(c)*Math.abs(c)**.55*(X+.12+q),Math.abs(s)**.6*(H+.12+q),z+(rough(j,i+40)-.5)*.3);uv.push(i/N*3,j/M*6);if(i<N&&j<M){const k=j*(N+1)+i;ix.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);const flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();mesh(flat,mat('earth','#857c70',1,1));
  mesh(new THREE.PlaneGeometry(p.w+.6,p.d+.6),mat('earth','#6f6457',2,6),0,0,0,-Math.PI/2);mesh(new THREE.PlaneGeometry(p.w+.8,H+.6),mat('earth','#6c655c',1.4,1),0,H/2,-Z+.05);
  const beam=age>=8?'#8a9196':'#6d4d2e';pile.at(0,0);
  for(let i=0;i<8;i++){const z=-Z+1.7+i*2.05;for(const s of[-1,1])pile.rod(beam,.085,.1,H-.12,s*(X-.2),(H-.12)/2,z,0,0,s*.05);pile.box(beam,p.w-.1,.2,.2,0,H-.1,z);if(age<8){for(const s of[-1,1])pile.box('#5a3f26',.1,.1,.55,s*(X-.5),H-.36,z,0,0,s*.75);for(let k=0;k<4;k++)pile.box(k%2?'#7a5836':'#664628',.2,.05,2.05,(k-1.5)*.82,H+.04,z+1);}}
  // the seam runs down the face and along one wall
  for(let i=0;i<16;i++){const c=['#b06a3c','#8a5a44','#5f8f7a','#caa24a'][(i*7)%4],r=.09+.12*rough(i,3);pile.ball(c,r,-1.7+i*.23,1.35+Math.sin(i*.5)*.38+rough(i,9)*.2,-Z+.12,.8,5);}for(let i=0;i<14;i++)pile.ball(['#8a5a44','#b06a3c'][i%2],.07+.08*rough(i,5),-X+.02,1.2+Math.sin(i*.45)*.3,-Z+1+i*.62,.8,5);
  for(let i=0;i<10;i++)pile.box(['#7d766b','#6a6359','#8d8578'][i%3],.2+.2*rough(i,1),.16,.22,(rough(i,2)-.5)*(p.w-1),.07,-Z+.5+rough(i,4)*1.3,0,rough(i,6)*3,0);
  // the way out for the ore: a sledge path of boards, wooden rails, then iron ones with a tub
  if(age<3)for(let i=0;i<14;i++)pile.box(i%2?'#6b4c2d':'#765637',1,.05,.34,0,.03,-Z+2.4+i*1.02);
  else{for(let i=0;i<22;i++)pile.box('#55391f',1.15,.07,.16,0,.035,-Z+1.6+i*.7);for(const s of[-1,1])pile.box(age>=5?'#8f969a':'#7a5836',.06,.08,p.d-1.6,s*.36,.1,.6);
   const c=age>=5?'#565c60':'#6b4c2d',z=-1.4;pile.box(c,.86,.5,1.25,0,.56,z);pile.box(c,.95,.07,1.35,0,.83,z);for(const s of[-1,1])for(const q of[-.4,.4])pile.rod('#2e3032',.17,.17,.07,s*.4,.24,z+q,0,0,Math.PI/2,12);for(let i=0;i<9;i++)pile.box(['#8a5a44','#7d766b','#b06a3c'][i%3],.24,.2,.26,(i%3-1)*.25,.92+(i>5?.12:0),z-.4+Math.floor(i/3)*.4,rough(i,7),i,0);}
  if(age>=7)pile.box('#2b2d30',.03,.03,p.d-1,-X+.35,H-.3,0);
  for(const [x,z] of[[-X+.32,-4.9],[X-.32,.1],[-X+.32,5.1]]as const){if(age>=7){pile.ball('#ffe2a0',.09,x,H-.42,z);pile.rod('#3a3c3e',.1,.05,.1,x,H-.3,z);}else{pile.box('#4a3320',.12,.05,.12,x,1.52,z);pile.rod('#8a6a3a',.03,.04,.14,x,1.6,z);}lights.push({x,y:age>=7?H-.42:1.78,z,steady:true,...(age>=7?{bare:true}:{})} as Light);}
 }
 /** A house as it is lived in: walls with openings, the sun through them, a fire that throws shadows. */
 private sun:THREE.DirectionalLight|null=null;private sky:THREE.HemisphereLight|null=null;private bounce:THREE.PointLight|null=null;private beams:THREE.Object3D[]=[];private hearth:THREE.PointLight|null=null;private shade=-1;private level=[0,0,0];
 private home(pile:Pile,tint:string,day:boolean){
  const p=this.plan,h=p.home!,age=Math.min(10,p.age),L=p.kind==='home'?HOME_SKIN[age]:civicSkin(p),X=p.w/2,Z=p.d/2,scene=this.scene,keep=(o:{dispose():void})=>{this.trash.push(o);},drawn=new Map<string,{map:HTMLCanvasElement;bump:number}>(),mats=new Map<string,THREE.MeshStandardMaterial>();
  const mat=(k:Skin,c:string,o:{u?:number;v?:number;side?:THREE.Side;rough?:number}={})=>{const id=[k,c,o.u,o.v,o.side,o.rough].join();let m=mats.get(id);if(m)return m;let d=drawn.get(k+c);if(!d)drawn.set(k+c,d=skin(k,c));const tex=(rgb:boolean)=>{const t=new THREE.CanvasTexture(d!.map);if(rgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(o.u??1,o.v??1);this.textures.push(t);return t;};m=new THREE.MeshStandardMaterial({map:tex(true),bumpMap:tex(false),bumpScale:d.bump*2.2,roughness:o.rough??.95,metalness:0,side:o.side??THREE.FrontSide});mats.set(id,m);keep(m);return m;};
  scene.background=new THREE.Color(day?'#cfe2ee':'#0d1420');outside(scene,keep,day,age>=10);
  const {open}=buildShell(p,L,scene,pile,mat,keep,day),lights:Light[]=[];
  // the door
  pile.at(0,Z-(p.round?.1:0));const leaf=age>=9?'#e9e6df':age===8?'#c9563c':age>=6?'#3f5a4a':age===3?'#5e2f1c':'#6d4a2a';
  if(age<1){for(let i=0;i<7;i++)pile.box(i%2?'#7a5c3c':'#846443',.17,1.72,.04,-.5+i*.167,.86,-.03-.02*(i%2));pile.rod(L.beam,.05,.045,1.9,-.62,.92,0);pile.rod(L.beam,.05,.045,1.9,.62,.92,0);pile.rod(L.beam,.05,.05,1.4,0,1.75,0,0,0,Math.PI/2);}
  else{const H=p.round?1.86:2.02;for(const s of [-1,1])pile.box(L.trim,.13,H+.1,.2,s*.57,(H+.1)/2,-.03);pile.box(L.trim,1.27,.14,.2,0,H+.06,-.03);if(age===10){for(const s of [-1,1])pile.box('#c3ced2',.49,H,.05,s*.25,H/2,-.05);pile.box('#8fe3f2',.02,H-.3,.06,0,H/2,-.055);}else if(age>=6){pile.box(leaf,1,H,.05,0,H/2,-.04);for(const s of [-1,1])for(const [y,q] of [[.5,.7],[1.42,.8]])pile.box(age>=9?'#dedad1':leaf,.36,q,.03,s*.23,y,-.068);pile.ball('#c9a24c',.04,-.4,1.0,-.1,1,8);}
   else{for(let i=0;i<5;i++)pile.box(i%2?leaf:'#77522f',.196,H,.05,-.4+i*.2,H/2,-.04);for(const y of [.4,H-.4]){pile.box(age===3?'#bd9440':'#2b2d30',.86,.06,.02,.05,y,-.075);for(let i=0;i<5;i++)pile.ball('#3a3c40',.018,-.3+i*.18,y,-.09,1,5);}if(age===3)for(let i=0;i<12;i++)pile.ball('#bd9440',.022,-.36+(i%4)*.24,.7+Math.floor(i/4)*.3,-.075,1,6);pile.add(new THREE.TorusGeometry(.055,.012,5,12),'#2b2d30',-.38,1,-.09);}}
  for(const t of p.things){pile.at(t.x,t.z,(t.r??0)*Math.PI/2);if(!furnishCivic(pile,t,p,lights,tint)&&!furnishHome(pile,t,p,lights,tint)&&!furnishWork(pile,t,p,lights,tint)&&!furnishShip(pile,t,p,lights,tint))furnish(pile,t,p.age,tint,lights,p.h);}
  const all=mergeGeometries(pile.list,false);for(const q of pile.list)q.dispose();if(all){const m=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.82,metalness:.02}),o=new THREE.Mesh(all,m);o.castShadow=o.receiveShadow=true;keep(m);keep(all);scene.add(o);}
  contact(p.things.filter(t=>t.k!=='wall'&&t.k!=='post').map(t=>{const [w,d]=sizeOf(t);return{x:t.x,z:t.z,w,d};}).filter(q=>q.w>0),p,scene,keep);
  // the sun stands where most of the windows are; at night it is the moon
  const wide=(s:number)=>h.windows.filter(q=>q.s===s).reduce((n,q)=>n+q.w*q.h,0),side=wide(1)>=wide(-1)?1:-1,dir=(p.round?new THREE.Vector3(.42,-1,-.2):new THREE.Vector3(-side*.8,-.62,.3)).normalize(),sun=new THREE.DirectionalLight(day?'#fff0d6':'#9db4e0',day?5.2:.9);
  sun.position.copy(dir).multiplyScalar(-14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const c=sun.shadow.camera,R=Math.hypot(X,Z)+1.2;c.left=c.bottom=-R;c.right=c.top=R;c.near=1;c.far=30;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun,sun.target);this.sun=sun;keep(sun.shadow as unknown as {dispose():void});
  const n0=scene.children.length;shafts(open,dir,day?'#ffe9c4':'#a9c0ea',day?.045:.02,scene,keep);this.beams=scene.children.slice(n0);
  const area=h.windows.reduce((n,q)=>n+q.w*q.h,0),fill=day?(age<3?1.5:1.05)+Math.min(.5,area*.12):.38;this.sky=new THREE.HemisphereLight(day?'#e9eef2':'#6f80a8',day?age>=8?'#b8a890':'#a88f72':'#4a3626',fill);scene.add(this.sky);
  // light thrown back from the patch of sun on the floor
  if(day){const b=new THREE.PointLight(age>=8?'#fff0dc':'#ffe4c0',p.round?3:4+area*1.4,12,1.5);b.position.set(p.round?0:side*X*.45,.7,p.round?0:.6);scene.add(b);this.bounce=b;}
  this.level=[sun.intensity,fill,this.bounce?.intensity??0];
  const flame=['#ff6a1c','#ff9a34','#ffdc84'].map((q,i)=>new THREE.MeshBasicMaterial({color:q,transparent:true,opacity:[.7,.85,.95][i],depthWrite:false}));this.trash.push(...flame);
  lights.sort((a,b)=>(a.big?0:a.steady?a.bare?2:3:1)-(b.big?0:b.steady?b.bare?2:3:1));const modern=age>=7;
  for(const l of lights){if(!l.bare){const m=l.steady?1:l.big?11:8,k=l.steady?.17:l.big?1.35:1;for(let i=0;i<m;i++){const layer=l.steady?2:i%3,g=new THREE.ConeGeometry((layer===0?.1:layer===1?.075:.045)*(l.steady?.16/.045*.5:k),(layer===0?.55:layer===1?.42:.26)*(l.steady?.42:k),6);g.translate(0,l.steady?.05:.2*k,0);const f=new THREE.Mesh(g,flame[layer]);const a=i*2.4,q=l.steady?0:.05+.035*Math.sqrt(i)*k*1.6;f.position.set(l.x+Math.cos(a)*q,l.steady?l.y-.12:l.y-.42,l.z+Math.sin(a)*q);f.userData.k=i;keep(g);scene.add(f);this.flames.push(f);}}
   if(this.glow.length<4){const lamp=!!l.steady&&!!l.bare&&modern,q=new THREE.PointLight(lamp?age>=9?'#fff0da':'#ffe6bd':'#ffb070',(l.steady?lamp?day?2.5:9:day?2.2:3.6:l.big?day?11:19:day?6.5:12)*(age>=9&&day?.7:1),l.steady?lamp?11:6:14,1.6);q.position.set(l.x,l.y+(l.steady?.05:.25),l.z);q.userData={at:q.intensity,steady:lamp};if(!l.steady&&!this.hearth){this.hearth=q;q.castShadow=true;q.shadow.mapSize.set(512,512);q.shadow.bias=-.004;q.shadow.normalBias=.04;q.shadow.camera.near=.12;q.shadow.camera.far=12;keep(q.shadow as unknown as {dispose():void});}this.glow.push(q);scene.add(q);}}
 }
 /** Draws the room. Shadows are made anew a few times a second, and only where the machine draws shadows at all. */
 render(r:THREE.WebGLRenderer){
  if(!this.sun&&this.hearth&&r.shadowMap.enabled&&(this.shade<0||this.plan.people.length>0&&this.time-this.shade>.3)){r.shadowMap.needsUpdate=true;this.shade=this.time;}
  if(this.sun){const on=r.shadowMap.enabled;this.sun.intensity=on?this.level[0]:0;this.sky!.intensity=on?this.level[1]:this.level[1]*1.5+.3;for(const b of this.beams)b.visible=on;if(on&&(this.shade<0||this.plan.people.length>0&&this.time-this.shade>.3)){r.shadowMap.needsUpdate=true;this.shade=this.time;}}
  r.render(this.scene,this.camera);
 }
 /** Somebody has come in since. */
 newcomers(){this.dress(this.g);}
 private dress(g:Game){
  this.dresser.begin();for(const q of this.plan.people){const u=g.state.units.find(u=>u.id===q.id);if(!u)continue;const w=dressedOf(g,u.team,u.id),culture=cultureForSkin(w.skin,w.worldSeed%997+1),season=w.season??'summer',world={time:0,season,era:w.era,identity:()=>({culture,teamColor:w.teamColor,look:w.look}),gearOf:()=>w.gear,roleOf:()=>u.type==='leader'?'ruler' as const:'worker' as const} as unknown as PeopleWorld;
   this.dressed.set(u.id,{o:this.dresser.dress({id:u.id,type:u.type,team:0,order:'idle',x:0,y:0,z:0,vx:0,vz:0,facing:0,hp:1},u.type==='leader'?'leader':'adult',world,0),skin:w});}
 }
 look(x:number,z:number,eye:number,yaw:number,pitch:number,fov:number,aspect:number,dt:number){
  this.time+=dt;const c=this.camera;c.position.set(x,eye,z);c.rotation.set(pitch,yaw,0,'YXZ');if(Math.abs(c.aspect-aspect)>.001||Math.abs(c.fov-fov)>.01){c.aspect=aspect;c.fov=fov;c.updateProjectionMatrix();}
  const t=this.time;for(const f of this.flames){const k=f.userData.k as number;f.scale.set(1+.14*Math.sin(t*11+k),1+.28*Math.sin(t*9+k*1.9)+.1*Math.sin(t*23+k),1+.14*Math.cos(t*10+k));f.rotation.y=t*.8+k;}
  for(const l of this.glow)if(!l.userData.steady)l.intensity=(l.userData.at as number)*(1+.09*Math.sin(t*9)+.06*Math.sin(t*23.7+1.3));
  this.people.begin();for(const q of this.plan.people){const d=this.dressed.get(q.id);if(!d)continue;const S=1.95*d.skin.look.body.height*(d.o.stub.female>.5?.955:1)*.93,throne=q.does==='throne',work=q.does==='row'||q.does==='crank'||q.does==='buildLift',pose=q.does==='step'?gait(this.pose,{phase:q.beat??0,speed:1.7,load:0,up:0,side:0,carry:null,sway:.5,swing:.5,weapon:'blade'}):sample(this.pose,(throne?'sit':q.does) as MotionId,q.beat??(t*(q.does==='sleep'?.2:work?.42:.16)+q.id*.37)%1);
   const bed=q.does==='sleep'&&this.plan.home?this.plan.home.bedY:this.plan.age>=2&&q.does==='sleep'?.52:q.does==='sleep'?.1:throne?.5:.02,back=q.does==='sleep'?.95:0;this.people.person({id:q.id,pieces:[],blocks:[d.o.sets],cls:'adult',pose,build:d.o.stub.build,female:d.o.stub.female,x:q.x+Math.sin(q.yaw)*back,y:bed,z:q.z+Math.cos(q.yaw)*back,yaw:q.yaw,scale:[S,S,S],q:0,phase:0});}
  this.people.end(false);
 }
 dispose(){this.people.dispose();for(const t of this.textures)t.dispose();for(const t of this.trash)t.dispose();}
}
