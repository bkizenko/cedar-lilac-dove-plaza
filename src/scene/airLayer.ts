import * as T from 'three';
import type {Game} from '../game/sim';
import {AIRCRAFT,type AirKind} from '../game/air/rules';
import type {Craft} from '../game/air/state';
import {battleColours} from './peopleAdapter';
import {Shape} from './siegeEngines';
/** Balloons and planes in plain blocks: one batch for the body and one for the painted parts of each kind, one for all propellers, one for all smoke. Front is +z, metres. */
const LINEN='#d9cba4',WOOD='#80603c',DARK='#3a352e',STEEL='#8d969b',GREEN='#5a6650',GLASS='#2f4552',ROPE='#cfb889';
const BODY:Record<AirKind,(s:Shape)=>Shape>={
 balloon:s=>{s.box('#8a6a42',1.3,.9,1.3,0,-3.9,0).box(WOOD,1.45,.14,1.45,0,-3.4,0);for(const x of [-.6,.6])for(const z of [-.6,.6])s.box(ROPE,.06,2.3,.06,x*1.25,-2.4,z*1.25,z*.2,-x*.2);return s.ball('#c98f63',.24,-.3,-3.1,.1).box('#3d4a5a',.4,.5,.3,-.3,-3.45,.1);},
 biplane:s=>{s.box(LINEN,.75,.85,3.4,0,0,-.1).box(LINEN,.4,.5,1.5,0,.05,-2.3).box(DARK,.8,.8,.75,0,0,1.75).box(GLASS,.5,.16,.08,0,.55,.45).ball('#6b4a30',.24,0,.62,-.05).box(DARK,.08,.08,1.2,-.18,.55,1.1).box(DARK,.08,.08,1.2,.18,.55,1.1);for(const x of [-2.4,-.9,.9,2.4])s.box(WOOD,.07,1.5,.09,x,.35,.95).box(WOOD,.07,1.5,.09,x,.35,.2);return s.box(WOOD,.08,.8,.08,-.5,-.75,.9).box(WOOD,.08,.8,.08,.5,-.75,.9).box(DARK,.14,.62,.62,-.62,-1.1,.9).box(DARK,.14,.62,.62,.62,-1.1,.9);},
 biplaneBomber:s=>{s.box(LINEN,.95,1.05,5.4,0,0,-.3).box(LINEN,.5,.6,2.2,0,.1,-4).ball('#6b4a30',.25,0,.75,2).ball('#6b4a30',.25,0,.75,-1.4).box(DARK,.08,.08,1,0,.95,-1.9);for(const x of [-1.9,1.9])s.box(DARK,.6,.65,1.7,x,.15,.8);for(const x of [-4.2,-2.9,-1.2,1.2,2.9,4.2])s.box(WOOD,.08,1.9,.1,x,.35,1).box(WOOD,.08,1.9,.1,x,.35,0);for(const x of [-1.2,1.2])s.box(DARK,.18,.75,.75,x,-1.4,.8).box(WOOD,.09,.9,.09,x,-.9,.8);return s.box('#4b4f55',.9,.24,1.4,0,-.68,.4);},
 fighter:s=>s.box(STEEL,.85,1,4.4,0,0,.2).box(STEEL,.5,.65,2,0,.1,-2.7).box(DARK,.75,.85,.9,0,0,2.7).box(GLASS,.55,.5,1.4,0,.65,-.1).box(DARK,.09,.09,.9,-1.5,-.12,1.4).box(DARK,.09,.09,.9,1.5,-.12,1.4),
 bomber:s=>{s.box(GREEN,1.35,1.5,8.4,0,0,0).box(GREEN,.8,1,3,0,.2,-5.2).box(GLASS,1.1,1,1.1,0,0,4.6).box(GLASS,.95,.5,1.4,0,.95,2.6).box(GLASS,.7,.45,.9,0,.95,-1.6).box(DARK,.1,.1,1,0,1.15,-2.4).box(GLASS,.6,.6,.7,0,.3,-6.9);for(const x of [-4.4,-2.3,2.3,4.4])s.box(DARK,.75,.75,1.9,x,-.05,1.5);return s;},
};
/** The painted parts take the colour of the people. */
const PAINT:Record<AirKind,(s:Shape)=>Shape>={
 balloon:s=>s.ball('#ffffff',3.1,0,1.6,0).box('#ffffff',2.9,1.7,2.9,0,-.7,0).box('#e9e2d0',6.3,.5,1.4,0,1.6,0).box('#e9e2d0',1.4,.5,6.3,0,1.6,0),
 biplane:s=>s.box('#ffffff',7.2,.12,1.35,0,1.1,.6).box('#ffffff',6.6,.12,1.25,0,-.4,.55).box('#ffffff',2.5,.1,.8,0,.15,-3).box('#ffffff',.1,1.05,.85,0,.65,-3.1),
 biplaneBomber:s=>s.box('#ffffff',10.8,.15,1.8,0,1.3,.5).box('#ffffff',10.2,.15,1.7,0,-.6,.5).box('#ffffff',3.8,.12,1.1,0,.4,-5).box('#ffffff',.12,1.3,1.1,-1.2,1,-5).box('#ffffff',.12,1.3,1.1,1.2,1,-5),
 fighter:s=>s.box('#ffffff',9,.16,1.5,0,-.2,.6).box('#ffffff',3.3,.12,.9,0,.25,-3.3).box('#ffffff',.13,1.3,1.1,0,.9,-3.3),
 bomber:s=>s.box('#ffffff',15,.24,2.1,0,.15,.7).box('#ffffff',5.4,.16,1.3,0,.5,-6).box('#ffffff',.18,2,1.6,0,1.5,-6),
};
const PROPS:Record<AirKind,[number,number,number,number][]>={balloon:[],biplane:[[0,0,2.2,1.1]],biplaneBomber:[[-1.9,.15,1.75,1.2],[1.9,.15,1.75,1.2]],fighter:[[0,0,3.25,1.35]],bomber:[-4.4,-2.3,2.3,4.4].map(x=>[x,-.05,2.55,1.15])};
type Puff={x:number;y:number;z:number;at:number;life:number;size:number;dark:number};
export class AirLayer{
 private meshes=new Map<string,T.InstancedMesh>();private n=new Map<string,number>();private puffs:Puff[]=[];private told=0;private trail=new Map<number,number>();private game:Game|null=null;private dead=false;
 private solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});private soft=new T.MeshLambertMaterial({transparent:true,opacity:.62,depthWrite:false});private bright=new T.MeshBasicMaterial({color:'#ffd27a'});private line=new T.MeshLambertMaterial({color:'#cfc3a2'});
 private m=new T.Matrix4();private b=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private s=new T.Vector3();private e=new T.Euler(0,0,0,'YXZ');private c=new T.Color();private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 private put(key:string,make:()=>T.BufferGeometry,cap:number,mat:T.Material,m:T.Matrix4,colour?:string){let mesh=this.meshes.get(key);if(!mesh){mesh=new T.InstancedMesh(make(),mat,cap);mesh.name='air-'+key;mesh.count=0;mesh.frustumCulled=false;mesh.raycast=()=>{};if(mat.transparent)mesh.renderOrder=4;this.meshes.set(key,mesh);this.scene.add(mesh);}
  const i=this.n.get(key)??0;if(i>=cap)return;this.n.set(key,i+1);mesh.setMatrixAt(i,m);if(colour)mesh.setColorAt(i,this.c.set(colour));}
 private at(x:number,y:number,z:number,sx=1,sy=sx,sz=sx,pitch=0,yaw=0,roll=0){this.e.set(pitch,yaw,roll);return this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(sx,sy,sz));}
 private puff(p:Puff){this.puffs.push(p);if(this.puffs.length>280)this.puffs.shift();}
 private craft(g:Game,c:Craft,now:number){
  const k=c.kind,team=battleColours.get(g)?.[c.team]??g.tribe(c.team)?.color??'#888888',wreck=c.phase==='wreck',up=c.kind==='balloon'?(wreck?.4:4.4):(wreck?.7:0),flat=wreck&&k==='balloon'?.35:1;
  this.b.copy(this.at(c.x,c.y+up,c.z,1,flat,1,-c.nose,c.yaw,c.bank));const paint=wreck||c.phase==='falling'?'#3b3631':c.picked?'#ffffff':team;
  if(!wreck||k!=='balloon')this.put(k,()=>BODY[k](new Shape()).done(),24,this.solid,this.b);this.put(k+'-paint',()=>PAINT[k](new Shape()).done(),24,this.solid,this.b,c.picked&&!wreck?lighter(team):paint);
  if(c.phase==='up')for(const [x,y,z,r] of PROPS[k]){this.e.set(0,0,now*38+c.id);this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(r,r,1)).premultiply(this.b);this.put('prop',()=>new Shape().box(DARK,2,.16,.06).box(DARK,.16,2,.06).box('#c9a53f',.28,.28,.3,0,0,.1).done(),70,this.solid,this.m);}
  if(k==='balloon'&&c.phase==='up'){const y=g.height(c.x,c.z),h=c.y-y;this.put('rope',()=>new T.BoxGeometry(.07,1,.07),12,this.line,this.at(c.x,y+h/2,c.z,1,h,1));}
  if(c.firedAt!==undefined&&now-c.firedAt<.09&&c.phase==='up'){const l=AIRCRAFT[k].tail?-3.4:2.6,s=Math.sin(c.yaw),o=Math.cos(c.yaw);this.put('flash',()=>new T.OctahedronGeometry(1,0),24,this.bright,this.at(c.x+s*l,c.y+.5,c.z+o*l,.3,.3,.7,0,c.yaw));}
  const smoking=c.phase==='falling'||wreck&&now-(c.wreckAt??now)<20||c.hp<AIRCRAFT[k].hp*.45,gap=c.phase==='falling'?.05:.16;if(smoking&&(now-(this.trail.get(c.id)??-9)>gap||now<(this.trail.get(c.id)??0))){this.trail.set(c.id,now);this.puff({x:c.x-Math.sin(c.yaw)*2,y:c.y+.3+up*.5,z:c.z-Math.cos(c.yaw)*2,at:now,life:c.phase==='falling'?2.6:1.9,size:c.phase==='falling'?1.5:.85,dark:c.phase==='up'?.55:.2});}
 }
 sync(g:Game,quality:'low'|'med'|'high',shadows=false){
  if(this.dead)return;const st=g.state.air,now=g.state.time;if(this.game!==g||now<this.told){this.game=g;this.puffs=[];this.trail.clear();this.told=now;}if(!st&&!this.meshes.size)return;this.n.clear();
  for(const c of st?.list??[])if(c.team===0||g.visibleAt(c.x,c.z))this.craft(g,c,now);
  for(const k of st?.specks??[])if(k.at>this.told&&now-k.at<.6){if(k.kind==='flak')for(let i=0;i<4;i++)this.puff({x:k.x+Math.sin(i*2.1+k.at)*.8,y:k.y+Math.cos(i*3.3)*.6,z:k.z+Math.cos(i*2.1+k.at)*.8,at:now,life:1.3+i*.2,size:.75+i%2*.35,dark:.34});else this.puff({x:k.x,y:k.y+.2,z:k.z,at:now,life:.55,size:.5,dark:.45});}this.told=now;
  this.puffs=this.puffs.filter(p=>now>=p.at&&now-p.at<p.life);
  for(const p of this.puffs){const t=(now-p.at)/p.life,r=p.size*(.45+.75*Math.sqrt(t))*(t>.6?1-(t-.6)/.4:1),v=Math.round(255*p.dark).toString(16).padStart(2,'0');this.put('puff',()=>new T.IcosahedronGeometry(1,1),300,this.soft,this.at(p.x+t*p.life*.5,p.y+t*p.life*.55,p.z,Math.max(.01,r)),`#${v}${v}${v}`);}
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;m.castShadow=shadows&&quality!=='low'&&k!=='puff'&&k!=='flash'&&k!=='prop';if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}
 }
 dispose(){if(this.dead)return;this.dead=true;for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}for(const m of [this.solid,this.soft,this.bright,this.line])m.dispose();}
}
const lighter=(c:string)=>'#'+new T.Color(c).lerp(new T.Color('#ffffff'),.55).getHexString();
