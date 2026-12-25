import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import {collectPartyPlacements,collectPilePlacements,PILE_RULES} from './tradeVisuals';
import type {PartyPlacement,PilePlacement,PileShape} from './tradeVisuals';
import {shipClassById,shipDrive} from '../game/tradeFleet';
import {windNow,propulsion} from '../game/wind';
import {BoatOars,hullMatrix} from './boatOars';
import {hullFromRecipe,hullRecipe,type HullRecipe} from './shipHulls';
import {FIRST_TRADE_SHIPS,loadShipSet,type ShipSet} from './shipSet';
import {bob,rowerLean,sailTrim,strokePhase} from './boatMotion';
function part(g:THREE.BufferGeometry,color:number,x=0,y=0,z=0){
 const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.translate(x,y,z);const c=new THREE.Color(color),a=new Float32Array(n.attributes.position.count*3);
 for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));n.deleteAttribute('uv');return n;
}
function merge(parts:THREE.BufferGeometry[]){const r=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());r.computeBoundingSphere();return r;}
const walkerGeo=()=>merge([part(new THREE.BoxGeometry(.5,.9,.32),0x7a5a3a,0,.75),part(new THREE.BoxGeometry(.3,.3,.3),0xd2a679,0,1.35),part(new THREE.BoxGeometry(.46,.5,.3),0x8d6b45,0,.95,-.28)]);
const WOOD=0x6b4a2b,DARK=0x4a3524,CLOTH=0xe8e0cc,RED=0xb4583a,ROPE=0xa88f62;
const box=(w:number,h:number,d:number,x:number,y:number,z:number,color:number,rx=0,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);return part(g,color,x,y,z);};
/** E2: rig that moves. Sails and yards (braced to the wind, furled under oars) and oar banks (stroking in time, drawn by
 * src/scene/boatOars.ts) are per-instance pieces, not merged into the hull, so they can be animated. Sail boxes are authored
 * fore-and-aft (thin in x) as before and turned square across by the brace. */
type SailPiece={w:number;h:number;d:number;x?:number;y:number;z:number;color:number};
const SAILS:Record<string,readonly SailPiece[]>={
 sailboat:[{w:.05,h:3,d:2.2,y:3.2,z:.5,color:CLOTH},{w:.1,h:.1,d:2.6,y:1.8,z:.5,color:DARK}],
 trader:[{w:.05,h:4,d:3.2,y:4.4,z:.9,color:CLOTH},{w:.1,h:.1,d:3.6,y:2.4,z:.9,color:DARK}],
 merchantman:[{w:.05,h:5,d:3.8,y:5.4,z:2.3,color:CLOTH},{w:.05,h:4.2,d:3.2,y:4.8,z:-.5,color:CLOTH},{w:.1,h:.1,d:4.2,y:2.7,z:2.2,color:DARK},{w:.1,h:.1,d:3.6,y:2.4,z:-.6,color:DARK}],
 cog:[{w:.05,h:6.2,d:5.2,y:6.6,z:.6,color:CLOTH},{w:.05,h:6.2,d:.9,x:.04,y:7.4,z:.6,color:RED}],
 galleon:[{w:.05,h:5.4,d:4.8,y:7.2,z:2.5,color:CLOTH},{w:.05,h:5.6,d:5,y:7.4,z:-.7,color:CLOTH},{w:.05,h:3.6,d:3.2,y:5.2,z:-3.5,color:CLOTH},{w:.1,h:.1,d:4.6,y:2.2,z:2.5,color:DARK}],
};
/** Oar banks per class: pairs, oar length, beam at the rowlocks, span along the hull, rowlock height, seat height. */
const OARS:Record<string,{n:number;len:number;beam:number;span:number;y:number;seat:number}>={raft:{n:2,len:1.2,beam:1.8,span:1.5,y:.45,seat:.28},dugout:{n:3,len:1.5,beam:1.1,span:2.2,y:.45,seat:.35},sailboat:{n:3,len:1.6,beam:2,span:2.4,y:.6,seat:.72},trader:{n:4,len:1.8,beam:2.8,span:3.4,y:.8,seat:.97}};
const DECK:Record<string,number>={raft:.3,dugout:.45,sailboat:.75,trader:1,merchantman:1.3,cog:1.6,galleon:1.8,steamer:1.9};
/** The same lofted hulls as the ships people build themselves (shipHulls.ts); masts and castles stand where the sails and oars above expect them. */
const TRADE:Record<string,HullRecipe>={
 dugout:hullRecipe({id:'dugout',length:4.8,beam:1.1,freeboard:.55,sheerBow:.22,sheerStern:.16,tone:'#8a6238',strakes:2,deckDrop:.22,wall:.1,fullness:1.8,floor:.3,stations:10,features:[{k:'row',span:true,n:3,z0:-1.2,z1:1.2,dx:0,dy:.06,w:.8,h:.06,d:.2}]}),
 sailboat:hullRecipe({id:'sailboat',length:6.4,beam:2,freeboard:.75,sheerBow:.4,sheerStern:.25,tone:'#86603a',strakes:4,lap:.03,deckDrop:.12,bowPow:1.7,stations:12,features:[{k:'mast',z:.4,h:4.6,r:.09},{k:'box',z:-1.7,y:.2,w:1,h:.36,d:.9}]}),
 trader:hullRecipe({id:'trader',length:8.6,beam:2.8,freeboard:1.02,sheerBow:.55,sheerStern:.45,tone:'#7a5836',strakes:5,lap:.035,deckDrop:.14,bowPow:1.9,floor:.45,stations:14,features:[{k:'mast',z:.8,h:6,r:.12},{k:'box',z:-2.3,y:.55,w:1.8,h:1,d:1.8},{k:'box',z:-2.3,y:1.1,w:2,h:.1,d:2},{k:'barrels',n:4,z0:-.8,z1:2.4,r:.26,h:.5}]}),
 merchantman:hullRecipe({id:'merchantman',length:11.8,beam:3.6,freeboard:1.35,sheerBow:.5,sheerStern:.6,tone:'#6f4f33',draft:.4,strakes:6,lap:.04,deckDrop:.16,bowPow:2,floor:.5,stations:14,features:[{k:'mast',z:2.2,h:7.6,r:.13},{k:'mast',z:-.6,h:6.4,r:.12},{k:'box',z:-3.4,y:.7,w:2.5,h:1.3,d:2.4},{k:'box',z:-3.4,y:1.4,w:2.7,h:.1,d:2.6},{k:'box',z:.8,y:.12,w:1.5,h:.26,d:1.4},{k:'barrels',n:3,z0:3.2,z1:4.2,r:.28,h:.55}]}),
 cog:hullRecipe({id:'cog',length:13.2,beam:4.2,freeboard:1.75,sheerBow:.25,sheerStern:.35,tone:'#80603c',draft:.45,rocker:.08,bowLen:.22,bowPow:2.5,bowTip:.2,sternLen:.22,sternTip:.55,fullness:1.9,floor:.6,strakes:7,lap:.05,deckDrop:.25,wall:.12,stations:14,features:[{k:'mast',z:.4,h:9,r:.16},{k:'box',z:-4.1,y:.95,w:3.1,h:1.5,d:2.5},{k:'box',z:-4.1,y:1.75,w:3.4,h:.12,d:2.8},{k:'box',z:4.5,y:.6,w:2.3,h:1,d:1.7},{k:'box',z:4.5,y:1.15,w:2.6,h:.1,d:2},{k:'box',z:-6.3,y:-.5,w:.12,h:1.8,d:.5},{k:'box',z:-1.4,y:.14,w:1.8,h:.3,d:1.8}]}),
 galleon:hullRecipe({id:'galleon',length:16,beam:4.8,freeboard:2,sheerBow:.4,sheerStern:1.1,tone:'#6a4a2e',draft:.55,bowLen:.3,bowPow:2,bowTip:.08,sternLen:.12,sternTip:.75,fullness:1.7,floor:.55,strakes:7,lap:.04,deckDrop:.25,wall:.12,stations:16,features:[{k:'mast',z:2.4,h:10,r:.16},{k:'mast',z:-.8,h:10.5,r:.18},{k:'mast',z:-3.6,h:6.5,r:.13},{k:'box',z:-5.6,y:1.1,w:3.6,h:2,d:3.2},{k:'box',z:-5.6,y:2.2,w:3.9,h:.12,d:3.5},{k:'box',z:-6.6,y:2.8,w:3,h:1.1,d:1.3},{k:'box',z:5.4,y:.6,w:2.5,h:1.1,d:1.9},{k:'box',z:.8,y:.14,w:1.9,h:.3,d:1.6}]}),
 steamer:hullRecipe({id:'steamer',length:16.6,beam:4.6,freeboard:1.95,sheerBow:.35,sheerStern:.15,tone:'#4a4440',draft:.6,bowLen:.3,bowPow:1.6,sternLen:.16,sternTip:.5,fullness:2.2,floor:.65,strakes:4,deckDrop:.1,wall:.1,stations:14,features:[{k:'box',z:-1.5,y:.95,w:3.2,h:1.8,d:5},{k:'box',z:-1.5,y:1.9,w:3.4,h:.12,d:5.2},{k:'mast',z:5,h:8,r:.11},{k:'box',z:4,y:.14,w:1.8,h:.3,d:1.6}]}),
};
const painted=(g:THREE.BufferGeometry)=>{g.deleteAttribute('uv');return g;};
const SHIP_GEO:Record<string,()=>THREE.BufferGeometry>={
 raft:()=>merge([...[-1,-.6,-.2,.2,.6,1].map((x,i)=>{const c=new THREE.CylinderGeometry(.2,.21,4.1+(i%3)*.25,6);c.rotateX(Math.PI/2);return part(c,i%2?0x7a5a3a:0x8c6a44,x,.14,0);}),box(2.6,.08,.16,0,.36,-1.1,ROPE),box(2.6,.08,.16,0,.36,1.1,ROPE),box(.12,1.4,.12,0,1,.4,DARK)]),
 ...Object.fromEntries(Object.entries(TRADE).map(([id,rc])=>[id,()=>{const h=painted(hullFromRecipe(rc));if(id!=='steamer')return h;return merge([h,part(new THREE.CylinderGeometry(.55,.65,4.4,8),0x1c1a18,0,5.9,.6),part(new THREE.CylinderGeometry(.6,.6,.5,8),0xb4583a,0,7.3,.6)]);}])),
};
/** A sail one metre each way, filled by the wind; its thickness is a twentieth of the scale the pieces carry. */
function bellied(){const g=new THREE.PlaneGeometry(1,1,4,4),p=g.attributes.position;g.rotateY(Math.PI/2);for(let i=0;i<p.count;i++)p.setX(i,9*Math.cos(p.getY(i)*Math.PI*.92)*(1-.5*Math.pow(Math.abs(p.getZ(i))*2,2)));g.computeVertexNormals();return g;}
const SHIP_IDS=Object.keys(SHIP_GEO);
const crateGeo=()=>merge([part(new THREE.BoxGeometry(.6,.5,.6),0x9a7440,0,.25)]);
const logGeo=()=>{const c=new THREE.CylinderGeometry(.16,.16,.9,6);c.rotateZ(Math.PI/2);return merge([part(c,0x6e4f30,0,.16)]);};
const sackGeo=()=>merge([part(new THREE.CylinderGeometry(.24,.3,.55,7),0xc9b48a,0,.28)]);
const GEO:Record<PileShape,()=>THREE.BufferGeometry>={crate:crateGeo,log:logGeo,sack:sackGeo};
const SHAPES:PileShape[]=['crate','log','sack'];
/** Trade parties (land walkers, ships) and overflow stockpiles beside full stores. Instanced, derived each sync from existing game records. */
export class TradeVisualLayer{
 private root=new THREE.Group();private scene:THREE.Scene;private disposed=false;
 private mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,flatShading:true});
 private walkers:THREE.InstancedMesh;private boats=new Map<string,THREE.InstancedMesh>();private piles=new Map<PileShape,THREE.InstancedMesh>();
 private parties:PartyPlacement[]=[];private pilePlacements:PilePlacement[]=[];private pileTime=-1e9;private nSpars=0;private pileCount=0;
 private sails:THREE.InstancedMesh;private spars:THREE.InstancedMesh;private sailMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,side:THREE.DoubleSide,flatShading:true});private oarMat=new THREE.MeshStandardMaterial({color:ROPE,roughness:.9});private crewMat=new THREE.MeshStandardMaterial({color:0x8d6b45,roughness:.95});private oars:BoatOars;private hull=new THREE.Matrix4();private local=new THREE.Matrix4();private e=new THREE.Euler(0,0,0,'YXZ');private c=new THREE.Color();
 private m=new THREE.Matrix4();private q=new THREE.Quaternion();private p=new THREE.Vector3();private s=new THREE.Vector3();private up=new THREE.Vector3(0,1,0);
 constructor(scene:THREE.Scene,set:ShipSet=loadShipSet()){
  this.scene=scene;this.root.name='trade-visuals';
  const mk=(geo:THREE.BufferGeometry,cap:number,name:string)=>{const im=new THREE.InstancedMesh(geo,this.mat,cap);im.name=name;im.count=0;im.visible=false;im.frustumCulled=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(im);return im;};
  this.walkers=mk(walkerGeo(),PILE_RULES.maxPartyInstances,'trade-party-walkers');for(const id of SHIP_IDS)this.boats.set(id,mk((set==='old'?FIRST_TRADE_SHIPS:SHIP_GEO)[id](),PILE_RULES.maxPartyInstances,'trade-party-ship-'+id));
  for(const sh of SHAPES)this.piles.set(sh,mk(GEO[sh](),PILE_RULES.maxPileInstances,'stockpile-'+sh));
  this.spars=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),this.sailMat,PILE_RULES.maxPartyInstances*6);this.spars.name='trade-party-spars';this.spars.count=0;this.spars.visible=false;this.spars.frustumCulled=false;this.spars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(this.spars);
  this.sails=new THREE.InstancedMesh(set==='old'?new THREE.BoxGeometry(1,1,1):bellied(),this.sailMat,PILE_RULES.maxPartyInstances*6);this.sails.name='trade-party-sails';this.sails.count=0;this.sails.visible=false;this.sails.frustumCulled=false;this.sails.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(this.sails);
  this.oars=new BoatOars(this.root as unknown as THREE.Scene,this.oarMat,this.crewMat);
  scene.add(this.root);
 }
 sync(g:Game,shadows=false){
  if(this.disposed)return;
  collectPartyPlacements(g,this.parties);let w=0,ns=0;this.nSpars=0;const nb:Record<string,number>={},wind=windNow(g.state);this.oars.begin();
  for(const o of this.parties){
   if(!(o.mode==='sea'?true:g.visibleAt(o.x,o.z)))continue;
   const bob=o.walking&&o.mode==='land'?Math.abs(Math.sin(g.state.time*6+o.id))*.05:0;
   this.p.set(o.x,g.travelHeight(o.x,o.z)+bob,o.z);this.q.setFromAxisAngle(this.up,o.yaw);this.s.set(1,1,1);this.m.compose(this.p,this.q,this.s);
   if(o.mode==='sea'){const id=o.ship&&this.boats.has(o.ship)?o.ship:'sailboat';ns=this.ship(g,o,id,wind,ns);this.boats.get(id)!.setMatrixAt(nb[id]=(nb[id]||0),this.hull);nb[id]++;}else this.walkers.setMatrixAt(w++,this.m);
  }
  this.finish(this.walkers,w,shadows);this.finish(this.sails,ns,shadows);this.finish(this.spars,this.nSpars,shadows);if(this.nSpars&&this.spars.instanceColor)this.spars.instanceColor.needsUpdate=true;if(ns&&this.sails.instanceColor)this.sails.instanceColor.needsUpdate=true;this.oars.end(shadows);for(const [id,im] of this.boats)this.finish(im,nb[id]||0,shadows);
  if(g.state.time-this.pileTime>=PILE_RULES.refreshSeconds||g.state.time<this.pileTime){
   this.pileTime=g.state.time;this.pilePlacements.length=0;
   for(const t of g.state.tribes)if(t.alive!==false)collectPilePlacements(g,t.id,this.pilePlacements);
   this.pileCount=this.pilePlacements.length;
  }
  const n:Record<PileShape,number>={crate:0,log:0,sack:0};
  for(let i=0;i<this.pileCount;i++){
   const o=this.pilePlacements[i];if(!g.visibleAt(o.x,o.z))continue;
   const mesh=this.piles.get(o.shape)!;this.p.set(o.x,g.travelHeight(o.x,o.z)+o.layer*.45,o.z);this.q.setFromAxisAngle(this.up,o.yaw);this.s.set(o.scale,o.scale,o.scale);this.m.compose(this.p,this.q,this.s);mesh.setMatrixAt(n[o.shape]++,this.m);
  }
  for(const sh of SHAPES)this.finish(this.piles.get(sh)!,n[sh],shadows);
 }
 /** One trade ship: picks sail or oar from the real wind and its rig, heels and braces under sail, strokes its oars in time under oars. */
 private ship(g:Game,o:PartyPlacement,id:string,wind:ReturnType<typeof windNow>,ns:number){
  const cls=shipClassById(id),drive=cls?shipDrive(cls):{sail:false,oars:true},moving=o.walking,p=propulsion(drive,o.yaw,wind),sailing=moving&&p.mode!=='oar',rowing=moving&&p.mode==='oar'&&drive.oars;
  const trim=sailTrim(o.yaw,wind,sailing),b=bob(g.state.time,o.id,wind.strength);
  hullMatrix(this.hull,o.x,g.waterAt(o.x,o.z)+b.y,o.z,o.yaw,trim.heel,b.pitch);
  for(const sp of SAILS[id]??[]){if(ns>=this.sails.instanceMatrix.count)break;const furled=!sailing&&sp.color!==DARK;this.e.set(0,Math.PI/2+(sailing?trim.yaw:0),0,'YXZ');this.q.setFromEuler(this.e);
   this.p.set(sp.x??0,furled?sp.y+sp.h*.42:sp.y,sp.z);this.s.set(sp.w,furled?sp.h*.12:sp.h,sp.d);this.local.compose(this.p,this.q,this.s);this.m.multiplyMatrices(this.hull,this.local);if(sp.color===DARK){if(this.nSpars<this.spars.instanceMatrix.count){this.spars.setMatrixAt(this.nSpars,this.m);this.spars.setColorAt(this.nSpars++,this.c.set(sp.color));}continue;}this.sails.setMatrixAt(ns,this.m);this.sails.setColorAt(ns,this.c.set(sp.color));ns++;}
  const oar=OARS[id],deck=DECK[id]??.8,phase=strokePhase(g.state.time,o.id,moving?1:0);
  if(oar&&drive.oars){this.oars.addOars(this.hull,oar.span/.55,oar.beam,phase,rowing,oar.y,oar.n,oar.len);
   const lean=rowerLean(phase,rowing),crew=Math.min(cls?.crew??2,oar.n*2);for(let i=0;i<oar.n&&i*2<crew;i++){const z=oar.n===1?0:oar.span*(.5-i/(oar.n-1));for(const side of[1,-1])this.oars.addRower(this.hull,side*Math.max(.15,oar.beam/2-.45),oar.seat,z,lean);}}
  if(!rowing){this.oars.addRower(this.hull,0,deck,-(DECK[id]??1)*2.2,0,false);if(sailing)this.oars.addRower(this.hull,.3,deck,0,.1,false);}
  return ns;
 }
 private finish(mesh:THREE.InstancedMesh,count:number,shadows:boolean){mesh.count=count;mesh.visible=count>0;mesh.castShadow=shadows;mesh.receiveShadow=shadows;if(count>0)mesh.instanceMatrix.needsUpdate=true;}
 dispose(){if(this.disposed)return;this.disposed=true;for(const im of [this.walkers,...this.boats.values(),...this.piles.values()]){im.geometry.dispose();im.dispose();}this.mat.dispose();this.sails.geometry.dispose();this.sails.dispose();this.spars.geometry.dispose();this.spars.dispose();this.sailMat.dispose();this.oars.dispose();this.oarMat.dispose();this.crewMat.dispose();this.scene.remove(this.root);}
}
