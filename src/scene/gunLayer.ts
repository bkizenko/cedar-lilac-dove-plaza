import * as T from 'three';
import type {Game} from '../game/sim';
import {GUNS,type GunKind} from '../game/guns/rules';
import type {Gun} from '../game/guns/state';
import {topOf,WALL_TOP} from '../game/wallTop';
import {engineShape,Shape} from './siegeEngines';
/** The pieces in the field, their horses, what flies, smoke, earth and fire. Plain shapes in one batch a kind. Front is +z, metres. */
const WOOD='#8d6a43',DARK='#5f4630',IRON='#4b4f55',BRASS='#a8823c',OLIVE='#5b6350',GREEN='#56603f',STONE='#8f8b82',ROPE='#cfb889';
const PARTS:Partial<Record<GunKind,(s:Shape)=>Shape>>={
 cannon:s=>s.wheels(.74,.86,[.15]).box(WOOD,.26,.3,2.9,-.26,.62,-1,.17).box(WOOD,.26,.3,2.9,.26,.62,-1,.17).box(DARK,1.7,.16,.16,0,.74,.15).rod(BRASS,.25,.17,2.3,0,1.08,.75,.05,10).rod(BRASS,.21,.21,.14,0,1.13,1.85,.05,10).ball(BRASS,.13,0,1,-.5).rod('#17171a',.1,.1,.06,0,1.14,1.93,.05,8).box(DARK,.5,.12,.12,0,.35,-2.3),
 howitzer:s=>s.wheels(.74,.86,[.1]).box(WOOD,.26,.32,2.7,-.28,.62,-1,.17).box(WOOD,.26,.32,2.7,.28,.62,-1,.17).box(DARK,1.7,.16,.16,0,.74,.1).rod(BRASS,.3,.27,1.4,0,1.2,.45,.38,10).rod('#17171a',.19,.19,.06,0,1.46,1.11,.38,8).box(DARK,.5,.12,.12,0,.35,-2.2),
 quickGun:s=>s.wheels(.7,.8,[0],'#3f463a').box(OLIVE,.4,.26,2.9,0,.55,-1.3,.17).box(OLIVE,1.45,1.05,.08,0,1.15,.35,-.12).box('#464d40',.34,.22,1.7,0,1,.5).rod('#3b4137',.14,.09,2.5,0,1.18,1.15,.03,8).box('#464d40',.32,.3,.4,0,1.18,-.25).box(OLIVE,.7,.1,.3,0,.2,-2.75),
 airGun:s=>s.wheels(.5,.95,[-.7,.7],'#23251f').box(OLIVE,1.5,.24,2.6,0,.7,0).box('#464d40',.5,1.1,.5,0,1.2,0).box(OLIVE,1.6,1,.07,0,1.95,.55,-.35).rod('#3b4137',.1,.07,2.9,-.2,2.5,1.1,.75,7).rod('#3b4137',.1,.07,2.9,.2,2.5,1.1,.75,7).box('#464d40',.7,.4,.7,0,1.75,.05,-.7).box(DARK,2.6,.1,.16,0,.2,-1).box(DARK,2.6,.1,.16,0,.2,1),
 modernHowitzer:s=>{for(const x of [-.75,.75])s.box(GREEN,.24,.26,4.6,x*1.5,.35,-2.4,0);return s.wheels(.6,1.2,[.3],'#23251f').box(GREEN,2,.4,1.5,0,.8,0).box(GREEN,.7,.7,1.6,0,1.5,-.2,-.6).rod(GREEN,.2,.13,5.6,0,2.4,1.9,.6,10).box('#3c4430',.42,.42,.6,0,4.05,4.3,-.6);},
};
const OLD:Partial<Record<GunKind,Parameters<typeof engineShape>[0]>>={boltThrower:'ballista',stoneThrower:'catapult',trebuchet:'trebuchet',bombard:'bombard',mortar:'mortar',heavyHowitzer:'heavyGun',ram:'ram'};
const pieceShape=(k:GunKind)=>PARTS[k]?PARTS[k]!(new Shape()).done():engineShape(OLD[k]!);
const horse=()=>{const c='#6b4a30',s=new Shape();s.box(c,.5,.62,1.5,0,1.15,0).box(c,.26,.75,.34,0,1.65,.8,.5).box(c,.24,.26,.6,0,1.98,1.12,.25).box('#2b1d14',.1,.6,.3,0,1.8,.66,.5).box('#2b1d14',.12,.7,.12,0,1.05,-.82,-.25);for(const x of [-.17,.17])for(const z of [-.55,.55])s.box(c,.15,.95,.17,x,.46,z);return s.done();};
const limber=()=>new Shape().wheels(.6,.8,[0]).box(WOOD,1.1,.5,.7,0,1,0).box(DARK,.14,.14,3,0,.7,1.6).done(),truck=()=>new Shape().wheels(.5,.95,[-1.6,1.6],'#23251f').box(GREEN,1.9,.35,5,0,.8,0).box(GREEN,1.8,1.3,1.5,0,1.6,1.6).box('#2f3a44',1.6,.5,.06,0,1.9,2.37).box('#6d7350',1.8,1.2,3,0,1.6,-.9).done();
type Puff={x:number;y:number;z:number;vx:number;vy:number;vz:number;at:number;life:number;from:number;to:number;kind:'smoke'|'dust'|'flash'|'soot'|'water'};
const PUFFS=260;
export class GunLayer{
 private meshes=new Map<string,T.InstancedMesh>();private n=new Map<string,number>();private puffs:Puff[]=[];private fired=new Map<number,number>();private told=0;private game:Game|null=null;private dead=false;
 private solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});private mats:Record<string,T.Material>={shot:new T.MeshStandardMaterial({color:'#2c2d30',roughness:.7}),rock:new T.MeshStandardMaterial({color:STONE,roughness:1}),
  smoke:new T.MeshLambertMaterial({color:'#e8e4da',transparent:true,opacity:.42,depthWrite:false}),soot:new T.MeshLambertMaterial({color:'#4b463f',transparent:true,opacity:.5,depthWrite:false}),dust:new T.MeshLambertMaterial({color:'#8f7a58',transparent:true,opacity:.55,depthWrite:false}),water:new T.MeshLambertMaterial({color:'#dceaf0',transparent:true,opacity:.55,depthWrite:false}),flash:new T.MeshBasicMaterial({color:'#ffc760',transparent:true,opacity:.95,depthWrite:false})};
 private m=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private s=new T.Vector3();private e=new T.Euler(0,0,0,'YXZ');private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 private mesh(key:string,make:()=>T.BufferGeometry,cap:number,mat:T.Material){let m=this.meshes.get(key);if(!m){m=new T.InstancedMesh(make(),mat,cap);m.name='gun-'+key;m.count=0;m.frustumCulled=false;this.meshes.set(key,m);this.scene.add(m);}return m;}
 private put(key:string,m:T.InstancedMesh,x:number,y:number,z:number,yaw=0,scale=1,pitch=0,sy=scale){const i=this.n.get(key)??0;if(i>=m.instanceMatrix.count)return;this.n.set(key,i+1);this.e.set(pitch,yaw,0);m.setMatrixAt(i,this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(scale,sy,scale)));}
 private puff(p:Puff){if(this.puffs.length>=PUFFS)this.puffs.shift();this.puffs.push(p);}
 private shotSmoke(g:Game,q:Gun){
  const def=GUNS[q.kind],now=g.state.time,s=Math.sin(q.facing),c=Math.cos(q.facing),up=def.lay==='high'?.7:.08,x=q.x+s*(def.muzzle[0]+.5),z=q.z+c*(def.muzzle[0]+.5),y=g.height(q.x,q.z)+def.muzzle[1]+.1,big=q.kind==='bombard'||q.kind==='heavyHowitzer'?1.7:q.kind==='quickGun'||q.kind==='modernHowitzer'?.7:1;if(!def.powder)return;
  this.puff({x,y,z,vx:s*3,vy:up,vz:c*3,at:now,life:.12,from:.5*big,to:1.3*big,kind:'flash'});const white=def.age<7,k=white?9:3;
  for(let i=0;i<k;i++){const a=Math.sin(i*12.9898+q.fired*4.1)*.5,v=2.5+i*1.1;this.puff({x:x+s*i*.35,y,z:z+c*i*.35,vx:(s+c*a*.35)*v,vy:.35+up*2+i*.03,vz:(c-s*a*.35)*v,at:now,life:(white?5.5:1.6)+i*.25,from:.4*big,to:(1.5+i*.12)*big,kind:'smoke'});}
 }
 sync(g:Game,camera:T.Camera,quality:'low'|'med'|'high',shadows=false){
  if(this.dead)return;const st=g.state.guns,now=g.state.time;if(this.game!==g){this.game=g;this.puffs=[];this.fired.clear();this.told=now;}const ladders=g.state.ladders?.list;const piles=g.state.piles;if(!st&&!ladders?.length&&!piles?.length&&!this.meshes.size)return;void camera;this.n.clear();
  for(const q of st?.list??[]){
   if(q.team!==0&&!g.visibleAt(q.x,q.z))continue;const y=g.height(q.x,q.z),def=GUNS[q.kind],was=this.fired.get(q.id);if(q.firedAt!==undefined&&was!==q.firedAt){this.fired.set(q.id,q.firedAt);if(now-q.firedAt<.6&&!def.touch)this.shotSmoke(g,q);}
   const s=Math.sin(q.facing),c=Math.cos(q.facing),age=now-(q.firedAt??-9),kick=def.lay==='high'&&!def.powder&&age<.5?Math.sin(age*6.3)*.06:0,slope=Math.atan2(g.height(q.x-s,q.z-c)-g.height(q.x+s,q.z+c),2),wreck=q.phase==='wreck',butt=def.touch?age<.25?.6*(1-age/.25):-.5*q.load:0;
   this.put(q.kind,this.mesh(q.kind,()=>pieceShape(q.kind),24,this.solid),q.x+s*butt,y-(wreck?.25:0),q.z+c*butt,q.facing,1,slope+kick+(wreck?.5:0),wreck?.75:1);
   if(wreck||!def.team)continue;
   // hitched while it travels, waiting behind while it shoots
   const hitched=q.phase==='travel',d=hitched?3.2:-10,x=q.x+s*d,z=q.z+c*d;
   if(def.horses){this.put('limber',this.mesh('limber',limber,24,this.solid),x,g.height(x,z),z,q.facing);const step=hitched?Math.sin(now*9)*.05:0;for(let i=0;i<def.horses;i++){const f=d+2.2+Math.floor(i/2)*2.3,w=i%2?.55:-.55,hx=q.x+s*f+c*w,hz=q.z+c*f-s*w;this.put('horse',this.mesh('horse',horse,120,this.solid),hx,g.height(hx,hz)+Math.abs(step)*(i%2?1:.4),hz,q.facing,1,step);}}
   else this.put('truck',this.mesh('truck',truck,24,this.solid),x+s*(hitched?2:0),g.height(x,z),z+c*(hitched?2:0),q.facing);
  }
  for(const p of piles??[])if(p.team===0||g.visibleAt(p.x,p.z)){const y=g.height(p.x,p.z);this.put('cart',this.mesh('cart',()=>new Shape().wheels(.62,1.02,[0],DARK).box(WOOD,1.7,.14,2.8,0,.78,0).box(WOOD,.09,.45,2.8,-.82,1.05,0).box(WOOD,.09,.45,2.8,.82,1.05,0).box(WOOD,.12,.12,2.2,-.5,.72,2.2).box(WOOD,.12,.12,2.2,.5,.72,2.2).done(),24,this.solid),p.x,y,p.z,.4);
   if(p.arrows>0)this.put('sheaves',this.mesh('sheaves',()=>{const o=new Shape();for(const [x,z] of [[-.45,-.8],[.45,-.7],[-.4,.2],[.42,.3],[0,-.25]])o.box('#a98a55',.42,.62,.42,x,1.2,z).box('#e9e2d0',.38,.14,.38,x,1.57,z).box('#b4472f',.44,.08,.44,x,1.2,z);return o.done();},24,this.solid),p.x,y,p.z,.4);
   if(p.shots>0)this.put('kegs',this.mesh('kegs',()=>{const o=new Shape();for(const [x,h,z] of [[-.4,1.1,.9],[.4,1.1,.9],[-.4,1.1,.1],[.4,1.1,.1],[0,1.62,.5]])o.box('#7a5231',.52,.56,.52,x,h,z).box(IRON,.55,.06,.55,x,h-.14,z).box(IRON,.55,.06,.55,x,h+.14,z);return o.done();},24,this.solid),p.x,y,p.z,.4);}
  // lying, raised, leaning on the wall, or on its way back with those who were on it
  for(const l of ladders??[]){const b=g.state.buildings.find(b=>b.id===l.b);if(!b||l.team!==0&&!g.visibleAt(l.x,l.z))continue;const y=g.height(l.x,l.z),gap=Math.hypot(b.x-l.x,b.z-l.z)-.5,high=topOf(b)-y+.7,lean=Math.atan2(gap,high),fell=l.fell===undefined?9:now-l.fell,pitch=l.up<=0?lean:fell<1?lean-(lean+1.5)*fell*fell:-1.5+(lean+1.5)*Math.max(0,1-l.up/WALL_TOP.raiseSeconds);
   this.put('ladder',this.mesh('ladder',()=>{const o=new Shape();for(const x of [-.32,.32])o.box(WOOD,.09,1,.09,x,.5,0);for(let i=1;i<10;i++)o.box(ROPE,.62,.014,.07,0,i/10,0);return o.done();},40,this.solid),l.x,y+.08,l.z,Math.atan2(b.x-l.x,b.z-l.z),1,pitch,Math.hypot(gap,high));}
  for(const b of st?.air??[]){if(!g.visibleAt(b.x,b.z)&&b.team!==0)continue;const flat=Math.hypot(b.vx,b.vz),yaw=Math.atan2(b.vx,b.vz),pitch=-Math.atan2(b.vy,flat);
   if(b.kind==='bolt')this.put('bolt',this.mesh('bolt',()=>new Shape().rod(WOOD,.045,.045,1.5,0,0,0,0,5).rod(IRON,.08,.01,.3,0,0,.85,0,5).box(ROPE,.3,.02,.3,0,0,-.6).done(),80,this.solid),b.x,b.y,b.z,yaw,1,pitch);
   else{const r=b.kind==='stone'?(b.by==='trebuchet'?.42:.24):b.by==='bombard'?.42:b.kind==='shell'?.17:.15;this.put(b.kind==='stone'||b.by==='bombard'?'rock':'shot',this.mesh(b.kind==='stone'||b.by==='bombard'?'rock':'shot',()=>new T.IcosahedronGeometry(1,1),160,this.mats[b.kind==='stone'||b.by==='bombard'?'rock':'shot']),b.x,b.y,b.z,0,r);}}
  for(const b of st?.bursts??[]){if(b.at<=this.told||now-b.at>.6||!g.visibleAt(b.x,b.z))continue;const y=Math.max(b.y,g.height(b.x,b.z));
   if(b.kind==='shell'){this.puff({x:b.x,y:y+.5,z:b.z,vx:0,vy:1,vz:0,at:now,life:.16,from:b.r*.15,to:b.r*.42,kind:'flash'});for(let i=0;i<9;i++){const a=i*2.4;this.puff({x:b.x,y:y+.4,z:b.z,vx:Math.cos(a)*b.r*.45,vy:2.4+(i%3)*1.4,vz:Math.sin(a)*b.r*.45,at:now,life:1.6+(i%4)*.5,from:.3,to:b.r*.26,kind:i%3?'soot':'dust'});}}
   else for(let i=0;i<(b.r>1.5?8:4);i++){const a=i*2.4;this.puff({x:b.x,y:y+.1,z:b.z,vx:Math.cos(a)*b.r*.7,vy:1.6+(i%3)*.9*b.r*.6,vz:Math.sin(a)*b.r*.7,at:now,life:.7+(i%3)*.25,from:.14,to:.32*b.r+.15,kind:b.kind==='splash'?'water':'dust'});}}
  this.told=now;
  const wind=g.state.guns?.4:0;this.puffs=this.puffs.filter(p=>now>=p.at&&now-p.at<p.life);
  for(const p of this.puffs){const t=now-p.at,k=t/p.life,drag=1-Math.exp(-t*2.2),fade=k>.6?1-(k-.6)/.4:1,size=(p.from+(p.to-p.from)*Math.sqrt(k))*fade;this.put(p.kind,this.mesh(p.kind,()=>new T.IcosahedronGeometry(1,1),PUFFS,this.mats[p.kind]),p.x+p.vx*drag/2.2+wind*t,p.y+(p.kind==='smoke'?p.vy*t:p.vy*drag/2.2*(1-.25*t)),p.z+p.vz*drag/2.2,0,Math.max(.01,size));}
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;m.castShadow=shadows&&quality!=='low'&&!(k in this.mats&&k!=='shot'&&k!=='rock');if(m.count)m.instanceMatrix.needsUpdate=true;}
 }
 dispose(){if(this.dead)return;this.dead=true;for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.solid.dispose();for(const m of Object.values(this.mats))m.dispose();}
}
