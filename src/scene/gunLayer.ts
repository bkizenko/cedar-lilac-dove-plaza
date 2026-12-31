import {CHARIOT_BACK} from '@/game/longBodies';
import * as T from 'three';
import type {Game} from '../game/sim';
import {GUNS,type GunKind} from '../game/guns/rules';
import type {Gun} from '../game/guns/state';
import {inward,topOf,WALL_TOP} from '../game/wallTop';
import {engineShape,Shape} from './siegeEngines';
import {gunShapes,vehicleShapes} from './vehicles';
/** The pieces in the field, their horses, what flies, smoke, earth and fire. Plain shapes in one batch a kind. Front is +z, metres. */
const WOOD='#8d6a43',DARK='#5f4630',IRON='#4b4f55',BRASS='#a8823c',OLIVE='#5b6350',GREEN='#56603f',STONE='#8f8b82',ROPE='#cfb889';
/** The barrel in turned steps from breech to muzzle: [start, back radius, front radius, length], tipped up by `up`. */
function tube(s:Shape,color:string,y:number,up:number,steps:[number,number,number,number][],bore:number){
 const at=(z:number)=>[y+Math.sin(up)*z,Math.cos(up)*z] as const;for(const [z,a,b,l] of steps){const [py,pz]=at(z+l/2);s.rod(color,a,b,l,0,py,pz,up,14);const [ry,rz]=at(z+.03);s.rod(color,a*1.09,a*1.09,.06,0,ry,rz,up,14);}
 const [z0,a0]=steps[0],last=steps[steps.length-1],end=last[0]+last[3],[my,mz]=at(end),[by,bz]=at(end+.045),[cy,cz]=at(z0-.1);
 s.rod(color,last[2],last[2]*1.28,.09,0,my,mz,up,14).rod('#141416',bore,bore,.02,0,by,bz,up,12).rod(color,.05,a0*.8,.12,0,...at(z0-.04),up,12).ball(color,.085,0,cy,cz);const [ty,tz]=at(steps[1][0]+.12);return s.axle(color,.075,.86,ty,tz);
}
/** Two cheeks that run together into the trail, spoked wheels, axle, irons, a handspike, rammer and bucket. */
function carriage(s:Shape,r:number,x:number){
 for(const e of [-1,1]){s.spoked(r,e*x,.12);s.box(WOOD,.13,.4,1.35,e*.33,.9,.02,-.06).box(WOOD,.13,.26,2.1,e*.22,.53,-1.5,-.3).box(IRON,.15,.05,.5,e*.33,1.12,.12,-.06);}
 return s.box(WOOD,.62,.2,.2,0,.78,.12).axle(IRON,.05,x*2+.3,r,.12).box(WOOD,.5,.14,.16,0,.62,-.9).box(WOOD,.36,.18,.5,0,.24,-2.4,-.3).box(IRON,.4,.05,.3,0,.13,-2.52,-.3).axle(IRON,.03,.34,.34,-2.6).rod(DARK,.035,.03,1.1,.1,.6,-2.55,.75,5).rod(WOOD,.03,.03,2,.46,.72,-.7,.1,5).rod(DARK,.09,.09,.22,.46,.82,.32,.1,7).rod(DARK,.11,.13,.24,-.55,.5,-.3,1.57,8);
}
const PARTS:Partial<Record<GunKind,(s:Shape)=>Shape>>={
 cannon:s=>{carriage(s,.76,.88);tube(s,BRASS,1.12,.05,[[-.62,.29,.27,.5],[-.12,.255,.23,.5],[.42,.215,.17,.75]],.105);return s.box(DARK,.06,.34,.06,0,.86,-.62).box(IRON,.16,.05,.16,0,.72,-.62);},
 howitzer:s=>{carriage(s,.76,.88);tube(s,BRASS,1.16,.34,[[-.42,.27,.25,.4],[.02,.31,.3,.55],[.45,.3,.27,.4]],.19);return s.box(DARK,.06,.3,.06,0,.86,-.5);},
 quickGun:s=>{const g='#3f463a';for(const x of [-.82,.82])s.spoked(.7,x,0,OLIVE,12);s.axle(g,.06,1.6,.7,0).box(OLIVE,.4,.24,2.9,0,.44,-1.35,-.17).box(g,.62,.16,.12,0,.28,-2.72).box(g,.16,.42,.1,0,.08,-2.8,.3);
  s.box(OLIVE,.62,1,.05,-.5,1.12,.36,-.12).box(OLIVE,.62,1,.05,.5,1.12,.36,-.12).box(OLIVE,.4,.34,.05,0,.76,.33,-.12).box(OLIVE,.4,.24,.05,0,1.5,.4,-.12).box(g,.3,.2,1.9,0,1,.45,-.03);
  tube(s,'#464d40',1.2,.03,[[-.55,.17,.17,.45],[.1,.13,.12,.9],[1,.105,.085,1.1]],.055);return s.axle(IRON,.03,.4,1.2,-.62,.28).box(DARK,.34,.05,.3,-.42,.86,-.85).box(IRON,.05,.4,.05,-.42,.66,-.85).ball(IRON,.07,.28,1.02,-.35);},
};
const OLD:Partial<Record<GunKind,Parameters<typeof engineShape>[0]>>={boltThrower:'ballista',stoneThrower:'catapult',trebuchet:'trebuchet',bombard:'bombard',mortar:'mortar',heavyHowitzer:'heavyGun',ram:'ram'};
const pieceShape=(k:GunKind)=>k==='airGun'||k==='modernHowitzer'?gunShapes[k]():PARTS[k]?PARTS[k]!(new Shape()).done():engineShape(OLD[k]!);
const horse=()=>{const c='#6b4a30',s=new Shape();s.box(c,.5,.62,1.5,0,1.15,0).box(c,.26,.75,.34,0,1.65,.8,.5).box(c,.24,.26,.6,0,1.98,1.12,.25).box('#2b1d14',.1,.6,.3,0,1.8,.66,.5).box('#2b1d14',.12,.7,.12,0,1.05,-.82,-.25);for(const x of [-.17,.17])for(const z of [-.55,.55])s.box(c,.15,.95,.17,x,.46,z);return s.done();};
/** A light war car: two spoked wheels, a floor of straps, a low rail of bent wood with hide on it, a pole and yoke, a quiver and spears in their case. */
export const chariotShape=()=>{const s=new Shape(),W='#8a6238',D2='#5d4023',HIDE='#b58d5c',R='#9a3d2a';s.spoked(.55,.78,-.2,D2,8).spoked(.55,-.78,-.2,D2,8).axle(D2,.045,1.62,.55,-.2);s.box(W,1.12,.06,.98,0,.6,0).box(D2,1.16,.09,.07,0,.6,.5).box(D2,1.16,.09,.07,0,.6,-.48);
 for(let i=0;i<9;i++)s.box('#c7a874',.04,.012,.94,-.5+i*.125,.637,0);
 // the front, bowed, in facets, with its hide and painted band
 for(let i=-2;i<=2;i++){const a=i*.42,x=Math.sin(a)*.56,z=.12+Math.cos(a)*.42;const g=new T.BoxGeometry(.27,.62,.035);g.rotateY(a);s.solid(g,i%2?HIDE:'#a87f50',x,.96,z);const t=new T.BoxGeometry(.28,.05,.06);t.rotateY(a);s.solid(t,D2,x,1.29,z);const b=new T.BoxGeometry(.275,.1,.045);b.rotateY(a);s.solid(b,R,x,1.13,z);}
 for(const e of[-1,1]){s.box(HIDE,.035,.46,.5,e*.56,.88,-.04).box(D2,.055,.05,.62,e*.56,1.12,-.06,.18).box(D2,.05,.5,.05,e*.56,.86,-.42).box(R,.04,.07,.5,e*.565,.98,-.04);}
 // case of spears, quiver
 s.box('#7a4a2c',.13,.6,.16,.62,.95,.2,-.4);for(let i=0;i<4;i++)s.rod(W,.014,.014,1.5,.6+i*.02,1.25,-.02-i*.03,1.15,4).rod(IRON,.028,.004,.2,.6+i*.02,2,.32-i*.03,1.15,4);
 s.rod(W,.045,.035,2.5,0,.74,1.55,.1,7).box(D2,1.3,.08,.09,0,1.17,2.5);for(const e of[-1,1])s.rod('#4a3a2a',.012,.012,1.9,e*.4,1.25,1.25,-.03,4).box(D2,.3,.07,.07,e*.42,1.2,2.5);
 return s.done();};
const limber=()=>new Shape().spoked(.72,.84,0).spoked(.72,-.84,0).axle(IRON,.05,1.9,.72,0).box(WOOD,1.15,.16,.8,0,.86,0).box('#7a5a36',1.05,.42,.6,0,1.15,0).box(DARK,1.12,.07,.68,0,1.4,0).box(IRON,.08,.46,.63,-.35,1.15,0).box(IRON,.08,.46,.63,.35,1.15,0).box(WOOD,.12,.12,4.6,0,.84,2.5).box(WOOD,1.3,.08,.08,0,.84,.75).box(WOOD,1.3,.08,.08,0,.84,3.1).box(WOOD,.14,.14,.7,0,.74,-.6).done(),truck=vehicleShapes.truck;
type Puff={x:number;y:number;z:number;vx:number;vy:number;vz:number;at:number;life:number;from:number;to:number;kind:'smoke'|'dust'|'flash'|'soot'|'plume'|'water'};
const PUFFS=420;
/** Where the horses of a piece stand: before the limber, two and two. */
export function gunTeam(q:Gun){const def=GUNS[q.kind],out:{i:number;x:number;z:number;moving:boolean}[]=[];if(!def.horses||q.phase==='wreck')return out;const s=Math.sin(q.facing),c=Math.cos(q.facing),hitched=q.phase==='travel',d=hitched?3.4:-12;for(let i=0;i<def.horses;i++){const f=d+2.3+Math.floor(i/2)*2.5,w=i%2?.62:-.62;out.push({i,x:q.x+s*f+c*w,z:q.z+c*f-s*w,moving:hitched});}return out;}
type Scar={x:number;z:number;r:number;at:number};const SCARS={most:90,seconds:150};
export class GunLayer{
 /** the world draws the teams with the horses everybody rides */
 realHorses=false;private scars:Scar[]=[];
 private meshes=new Map<string,T.InstancedMesh>();private n=new Map<string,number>();private puffs:Puff[]=[];private fired=new Map<number,number>();private told=0;private game:Game|null=null;private dead=false;
 private solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});private mats:Record<string,T.Material>={shot:new T.MeshStandardMaterial({color:'#2c2d30',roughness:.7}),rock:new T.MeshStandardMaterial({color:STONE,roughness:1}),
  smoke:new T.MeshLambertMaterial({color:'#e8e4da',transparent:true,opacity:.42,depthWrite:false}),soot:new T.MeshLambertMaterial({color:'#4b463f',transparent:true,opacity:.5,depthWrite:false}),plume:new T.MeshLambertMaterial({color:'#38332e',transparent:true,opacity:.42,depthWrite:false}),dust:new T.MeshLambertMaterial({color:'#8f7a58',transparent:true,opacity:.55,depthWrite:false}),water:new T.MeshLambertMaterial({color:'#dceaf0',transparent:true,opacity:.55,depthWrite:false}),flash:new T.MeshBasicMaterial({color:'#ffc760',transparent:true,opacity:.95,depthWrite:false})};
 private m=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private s=new T.Vector3();private e=new T.Euler(0,0,0,'YXZ');private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 private mesh(key:string,make:()=>T.BufferGeometry,cap:number,mat:T.Material){let m=this.meshes.get(key);if(!m){m=new T.InstancedMesh(make(),mat,cap);m.name='gun-'+key;m.count=0;m.frustumCulled=false;if((mat as T.Material).transparent)m.renderOrder=4;this.meshes.set(key,m);this.scene.add(m);}return m;}
 private put(key:string,m:T.InstancedMesh,x:number,y:number,z:number,yaw=0,scale=1,pitch=0,sy=scale){const i=this.n.get(key)??0;if(i>=m.instanceMatrix.count)return;this.n.set(key,i+1);this.e.set(pitch,yaw,0);m.setMatrixAt(i,this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(scale,sy,scale)));}
 private puff(p:Puff){if(this.puffs.length>=PUFFS)this.puffs.shift();this.puffs.push(p);}
 private shotSmoke(g:Game,q:Gun){
  const def=GUNS[q.kind],now=g.state.time,s=Math.sin(q.facing),c=Math.cos(q.facing),up=def.lay==='high'?.7:.08,x=q.x+s*(def.muzzle[0]+.5),z=q.z+c*(def.muzzle[0]+.5),y=g.height(q.x,q.z)+def.muzzle[1]+.1,big=q.kind==='bombard'||q.kind==='heavyHowitzer'?1.7:q.kind==='quickGun'||q.kind==='modernHowitzer'?.7:1;if(!def.powder)return;
  this.puff({x,y,z,vx:s*3,vy:up,vz:c*3,at:now,life:.12,from:.5*big,to:1.3*big,kind:'flash'});const white=def.age<7,k=white?9:3;
  for(let i=0;i<k;i++){const r=(n:number)=>{const h=Math.sin((i+1)*n+q.fired*4.1)*43758.5453;return h-Math.floor(h);},a=(r(12.9898)-.5)*1.5,v=1.5+r(78.233)*6;this.puff({x:x+s*.3,y:y+r(3.7)*.3,z:z+c*.3,vx:(s+c*a)*v,vy:.15+up*2+r(39.42)*.9,vz:(c-s*a)*v,at:now,life:(white?3.2:1.4)+r(17.1)*2,from:.35*big,to:(.8+r(51.7)*1.5)*big,kind:'smoke'});}
 }
 sync(g:Game,camera:T.Camera,quality:'low'|'med'|'high',shadows=false){
  if(this.dead)return;const st=g.state.guns,now=g.state.time;if(this.game!==g){this.game=g;this.puffs=[];this.scars=[];this.fired.clear();this.told=now;}const ladders=g.state.ladders?.list;const piles=g.state.piles,steps=g.state.units.filter(u=>u.wallStand?.top&&u.hp>0&&(u.team===0||g.visibleAt(u.x,u.z))&&g.state.buildings.some(b=>b.id===u.wallStand!.b&&b.type==='palisade'));if(!steps.length&&!st&&!ladders?.length&&!piles?.length&&!this.meshes.size&&!g.state.units.some(u=>u.horse==='chariot'))return;void camera;this.n.clear();
  for(const q of st?.list??[]){
   if(q.team!==0&&!g.visibleAt(q.x,q.z))continue;const y=g.height(q.x,q.z),def=GUNS[q.kind],was=this.fired.get(q.id);if(q.firedAt!==undefined&&was!==q.firedAt){this.fired.set(q.id,q.firedAt);if(now-q.firedAt<.6&&!def.touch)this.shotSmoke(g,q);}
   const s=Math.sin(q.facing),c=Math.cos(q.facing),age=now-(q.firedAt??-9),kick=def.lay==='high'&&!def.powder&&age<.5?Math.sin(age*6.3)*.06:0,slope=Math.atan2(g.height(q.x-s,q.z-c)-g.height(q.x+s,q.z+c),2),wreck=q.phase==='wreck',butt=def.touch?age<.25?.6*(1-age/.25):-.5*q.load:0;
   this.put(q.kind,this.mesh(q.kind,()=>pieceShape(q.kind),24,this.solid),q.x+s*butt,y-(wreck?.25:0),q.z+c*butt,q.facing,1,slope+kick+(wreck?.5:0),wreck?.75:1);
   if(wreck||!def.team)continue;
   // hitched while it travels, waiting behind while it shoots
   const hitched=q.phase==='travel',d=hitched?3.4:-12,x=q.x+s*d,z=q.z+c*d;
   if(def.horses){this.put('limber',this.mesh('limber',limber,24,this.solid),x,g.height(x,z),z,q.facing);if(!this.realHorses)for(const h of gunTeam(q))this.put('horse',this.mesh('horse',horse,120,this.solid),h.x,g.height(h.x,h.z)+(hitched?Math.abs(Math.sin(now*9+h.i))*.05:0),h.z,q.facing);}
   else this.put('truck',this.mesh('truck',truck,24,this.solid),x+s*(hitched?2:0),g.height(x,z),z+c*(hitched?2:0),q.facing);
  }
  for(const p of piles??[])if(p.cart&&(p.team===0||g.visibleAt(p.x,p.z))){const y=g.height(p.x,p.z);this.put('cart',this.mesh('cart',()=>new Shape().wheels(.62,1.02,[0],DARK).box(WOOD,1.7,.14,2.8,0,.78,0).box(WOOD,.09,.45,2.8,-.82,1.05,0).box(WOOD,.09,.45,2.8,.82,1.05,0).box(WOOD,.12,.12,2.2,-.5,.72,2.2).box(WOOD,.12,.12,2.2,.5,.72,2.2).done(),24,this.solid),p.x,y,p.z,.4);
   if(p.arrows>0)this.put('sheaves',this.mesh('sheaves',()=>{const o=new Shape();for(const [x,z] of [[-.45,-.8],[.45,-.7],[-.4,.2],[.42,.3],[0,-.25]])o.box('#a98a55',.42,.62,.42,x,1.2,z).box('#e9e2d0',.38,.14,.38,x,1.57,z).box('#b4472f',.44,.08,.44,x,1.2,z);return o.done();},24,this.solid),p.x,y,p.z,.4);
   if(p.shots>0)this.put('kegs',this.mesh('kegs',()=>{const o=new Shape();for(const [x,h,z] of [[-.4,1.1,.9],[.4,1.1,.9],[-.4,1.1,.1],[.4,1.1,.1],[0,1.62,.5]])o.box('#7a5231',.52,.56,.52,x,h,z).box(IRON,.55,.06,.55,x,h-.14,z).box(IRON,.55,.06,.55,x,h+.14,z);return o.done();},24,this.solid),p.x,y,p.z,.4);}
  for(const u of g.state.units)if(u.horse==='chariot'&&u.hp>0&&!u.boat&&(u.team===0||g.visibleAt(u.x,u.z)))this.put('chariot',this.mesh('chariot',chariotShape,90,this.solid),u.x-Math.sin(u.facing)*CHARIOT_BACK,g.travelHeight(u.x,u.z)+Math.abs(Math.sin(u.stride*.9))*.025*Math.min(1,Math.hypot(u.vx,u.vz)/4),u.z-Math.cos(u.facing)*CHARIOT_BACK,u.facing);
  // lying, raised, leaning on the wall, or on its way back with those who were on it
  for(const l of ladders??[]){const b=g.state.buildings.find(b=>b.id===l.b);if(!b||l.team!==0&&!g.visibleAt(l.x,l.z))continue;const y=g.height(l.x,l.z),gap=Math.hypot(b.x-l.x,b.z-l.z)-.5,high=topOf(b)-y+.7,lean=Math.atan2(gap,high),fell=l.fell===undefined?9:now-l.fell,pitch=l.up<=0?lean:fell<1?lean-(lean+1.5)*fell*fell:-1.5+(lean+1.5)*Math.max(0,1-l.up/WALL_TOP.raiseSeconds);
   this.put('ladder',this.mesh('ladder',()=>{const o=new Shape();for(const x of [-.32,.32])o.box(WOOD,.09,1,.09,x,.5,0);for(let i=1;i<10;i++)o.box(ROPE,.62,.014,.07,0,i/10,0);return o.done();},40,this.solid),l.x,y+.08,l.z,Math.atan2(b.x-l.x,b.z-l.z),1,pitch,Math.hypot(gap,high));}
  for(const b of st?.air??[]){if(!g.visibleAt(b.x,b.z)&&b.team!==0)continue;const flat=Math.hypot(b.vx,b.vz),yaw=Math.atan2(b.vx,b.vz),pitch=-Math.atan2(b.vy,flat);
   if(b.kind==='bolt')this.put('bolt',this.mesh('bolt',()=>new Shape().rod(WOOD,.045,.045,1.5,0,0,0,0,5).rod(IRON,.08,.01,.3,0,0,.85,0,5).box(ROPE,.3,.02,.3,0,0,-.6).done(),80,this.solid),b.x,b.y,b.z,yaw,1,pitch);
   else{const r=b.kind==='stone'?(b.by==='trebuchet'?.42:.24):b.by==='bombard'?.42:b.kind==='shell'?.17:.15;this.put(b.kind==='stone'||b.by==='bombard'?'rock':'shot',this.mesh(b.kind==='stone'||b.by==='bombard'?'rock':'shot',()=>new T.IcosahedronGeometry(1,1),160,this.mats[b.kind==='stone'||b.by==='bombard'?'rock':'shot']),b.x,b.y,b.z,0,r);}}
  for(const b of st?.bursts??[]){if(b.at<=this.told||now-b.at>.6||!g.visibleAt(b.x,b.z))continue;const y=Math.max(b.y,g.height(b.x,b.z));if(b.kind!=='splash'&&b.y<g.height(b.x,b.z)+.6){this.scars.push({x:b.x,z:b.z,r:b.kind==='shell'?b.r*.34:Math.min(1.7,b.r*.42),at:now});if(this.scars.length>SCARS.most)this.scars.shift();}
   if(b.kind==='shell'){this.puff({x:b.x,y:y+.5,z:b.z,vx:0,vy:1,vz:0,at:now,life:.16,from:b.r*.15,to:b.r*.42,kind:'flash'});for(let i=0;i<9;i++){const a=i*2.4;this.puff({x:b.x,y:y+.4,z:b.z,vx:Math.cos(a)*b.r*.45,vy:2.4+(i%3)*1.4,vz:Math.sin(a)*b.r*.45,at:now,life:1.6+(i%4)*.5,from:.3,to:b.r*.26,kind:i%3?'soot':'dust'});}
    // a big one: a ball of fire that climbs and goes dark, earth thrown wide, and a column of smoke that stands for a while
    if(b.r>=4)for(let i=0;i<Math.min(16,5+b.r*.7);i++){const a=i*2.4,o=b.r*(.1+.05*(i%5));this.puff({x:b.x+Math.cos(a)*o,y:y+.4,z:b.z+Math.sin(a)*o,vx:Math.cos(a)*b.r*.22,vy:2+b.r*(.22+.1*(i%4)),vz:Math.sin(a)*b.r*.22,at:now,life:.3+(i%4)*.16,from:b.r*.16,to:b.r*.3,kind:'flash'});}
    if(b.r>=4)for(let i=0;i<Math.min(14,4+b.r*.6);i++){const a=i*2.4,o=b.r*.12*(i%4);this.puff({x:b.x+Math.cos(a)*o,y:y+.6+i*.25,z:b.z+Math.sin(a)*o,vx:Math.cos(a)*.35,vy:.9+i*.16+b.r*.05,vz:Math.sin(a)*.35,at:now,life:3.5+(i%5)*1.1+b.r*.12,from:b.r*.12,to:b.r*(.2+.03*(i%4)),kind:'plume'});}
    if(b.r>=4)for(let i=0;i<10;i++){const a=i*.63+b.x,v=b.r*(.7+.12*(i%4));this.puff({x:b.x,y:y+.3,z:b.z,vx:Math.cos(a)*v,vy:4+(i%5)*1.5,vz:Math.sin(a)*v,at:now,life:.9+(i%3)*.3,from:.35,to:.12+b.r*.02,kind:'dust'});}}
   else for(let i=0;i<(b.r>1.5?8:4);i++){const a=i*2.4;this.puff({x:b.x,y:y+.1,z:b.z,vx:Math.cos(a)*b.r*.7,vy:1.6+(i%3)*.9*b.r*.6,vz:Math.sin(a)*b.r*.7,at:now,life:.7+(i%3)*.25,from:.14,to:.32*b.r+.15,kind:b.kind==='splash'?'water':'dust'});}}
  // torn ground, dark in the middle, with the thrown-up earth round it
  this.scars=this.scars.filter(c=>now>=c.at&&now-c.at<SCARS.seconds);for(const c of this.scars){const k=Math.min(1,(SCARS.seconds-now+c.at)/20),tilt=Math.atan2(g.height(c.x,c.z-c.r)-g.height(c.x,c.z+c.r),2*c.r),y=g.height(c.x,c.z);
   this.put('scar',this.mesh('scar',()=>{const o=new Shape();for(let i=0;i<9;i++){const a=i*.7;o.ball(i%2?'#6d5236':'#5c452e',.26+(i%3)*.05,Math.cos(a)*.86,-.07,Math.sin(a)*.86);}const d=new T.CylinderGeometry(.84,.84,.05,14);return o.solid(d,'#2e241a',0,.02,0).done();},SCARS.most,this.solid),c.x,y,c.z,c.x*7%6.28,c.r*k,tilt*Math.cos(c.x*7%6.28),c.r*k*.5);}
  this.told=now;
  const wind=g.state.guns?.4:0;this.puffs=this.puffs.filter(p=>now>=p.at&&now-p.at<p.life);
  for(const p of this.puffs){const t=now-p.at,k=t/p.life,drag=1-Math.exp(-t*2.2),fade=k>.6?1-(k-.6)/.4:1,size=(p.from+(p.to-p.from)*Math.sqrt(k))*fade;this.put(p.kind,this.mesh(p.kind,()=>new T.IcosahedronGeometry(1,1),PUFFS,this.mats[p.kind]),p.x+p.vx*drag/2.2+wind*t,p.y+(p.kind==='smoke'||p.kind==='plume'?p.vy*t:p.vy*drag/2.2*(1-.25*t)),p.z+p.vz*drag/2.2,0,Math.max(.01,size));}
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;m.castShadow=shadows&&quality!=='low'&&!(k in this.mats&&k!=='shot'&&k!=='rock');if(m.count)m.instanceMatrix.needsUpdate=true;}
 }
 dispose(){if(this.dead)return;this.dead=true;for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.solid.dispose();for(const m of Object.values(this.mats))m.dispose();}
}
