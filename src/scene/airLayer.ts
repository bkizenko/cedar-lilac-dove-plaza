import * as T from 'three';
import type {Game} from '../game/sim';
import {AIRCRAFT,type AirKind} from '../game/air/rules';
import type {Craft} from '../game/air/state';
import {battleColours} from './peopleAdapter';
import {Shape} from './siegeEngines';
import {ROTORS} from './jetAge';
import {planeBody,planePaint} from './vehicles';
/** Balloons and planes in plain blocks: one batch for the body and one for the painted parts of each kind, one for all propellers, one for all smoke. Front is +z, metres. */
const DARK='#3a352e';
const PROPS:Record<AirKind,[number,number,number,number][]>={balloon:[],helicopter:[],jet:[],wingBomber:[],drone:[],biplane:[[0,0,2.34,1.15]],biplaneBomber:[[-1.95,.15,1.95,1.25],[1.95,.15,1.95,1.25]],fighter:[[0,0,3.25,1.35]],bomber:[-4.7,-2.5,2.5,4.7].map(x=>[x,-.02,2.46,1.1])};
type Puff={x:number;y:number;z:number;at:number;life:number;size:number;dark:number};
export class AirLayer{
 private meshes=new Map<string,T.InstancedMesh>();private n=new Map<string,number>();private puffs:Puff[]=[];private told=0;private trail=new Map<number,number>();private game:Game|null=null;private dead=false;
 private solid=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.85});private soft=new T.MeshLambertMaterial({transparent:true,opacity:.62,depthWrite:false});private bright=new T.MeshBasicMaterial({color:'#ffd27a'});private line=new T.MeshLambertMaterial({color:'#cfc3a2'});private haze=new T.MeshBasicMaterial({color:'#20262a',transparent:true,opacity:.13,depthWrite:false});private side=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2));
 private m=new T.Matrix4();private b=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private s=new T.Vector3();private e=new T.Euler(0,0,0,'YXZ');private c=new T.Color();private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 private put(key:string,make:()=>T.BufferGeometry,cap:number,mat:T.Material,m:T.Matrix4,colour?:string){let mesh=this.meshes.get(key);if(!mesh){mesh=new T.InstancedMesh(make(),mat,cap);mesh.name='air-'+key;mesh.count=0;mesh.frustumCulled=false;mesh.raycast=()=>{};if(mat.transparent)mesh.renderOrder=4;this.meshes.set(key,mesh);this.scene.add(mesh);}
  const i=this.n.get(key)??0;if(i>=cap)return;this.n.set(key,i+1);mesh.setMatrixAt(i,m);if(colour)mesh.setColorAt(i,this.c.set(colour));}
 private at(x:number,y:number,z:number,sx=1,sy=sx,sz=sx,pitch=0,yaw=0,roll=0){this.e.set(pitch,yaw,roll);return this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(sx,sy,sz));}
 private puff(p:Puff){this.puffs.push(p);if(this.puffs.length>280)this.puffs.shift();}
 private craft(g:Game,c:Craft,now:number){
  const k=c.kind,team=battleColours.get(g)?.[c.team]??g.tribe(c.team)?.color??'#888888',wreck=c.phase==='wreck',up=c.kind==='balloon'?(wreck?.4:4.4):(wreck?.7:0),flat=wreck&&k==='balloon'?.35:1;
  this.b.copy(this.at(c.x,c.y+up,c.z,1,flat,1,-c.nose,c.yaw,c.bank));const paint=wreck||c.phase==='falling'?'#3b3631':c.picked?'#ffffff':team;
  if(!wreck||k!=='balloon')this.put(k,()=>planeBody[k](),24,this.solid,this.b);this.put(k+'-paint',()=>planePaint[k](),24,this.solid,this.b,c.picked&&!wreck?lighter(team):paint);
  if(c.phase==='up')for(const [x,y,z,r] of PROPS[k]){this.e.set(0,0,now*38+c.id);this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e),this.s.set(r,r,1)).premultiply(this.b);this.put('prop',()=>new Shape().box(DARK,2,.16,.06).box(DARK,.16,2,.06).box('#c9a53f',.28,.28,.3,0,0,.1).done(),70,this.solid,this.m);}
  if(c.phase!=='wreck'){for(const [x,y,z,r,edge] of ROTORS[k]??[]){this.e.set(0,(now*(edge?31:k==='drone'?44:23)+c.id)%6.283,0);this.q.setFromEuler(this.e);if(edge)this.q.premultiply(this.side);this.m.compose(this.p.set(x,y,z),this.q,this.s.set(r,edge?.5:1,r)).premultiply(this.b);this.put('rotor',()=>new Shape().box('#2b2f30',2,.025,.07).box('#2b2f30',.07,.025,2).box('#c9a53f',.12,.027,.075,.92).box('#c9a53f',.12,.027,.075,-.92).done(),110,this.solid,this.m);if(!edge)this.put('disc',()=>new T.CylinderGeometry(1,1,.01,28),110,this.haze,this.m);}
   // the fire behind a jet
   if(k==='jet')for(const s of[-1,1]){const l=.35+c.speed*.007+.1*Math.sin(now*50+c.id+s);this.m.compose(this.p.set(s*.42,.05,-4.9-l),this.q.setFromEuler(this.e.set(-Math.PI/2,0,0)),this.s.set(.27,l,.27)).premultiply(this.b);this.put('burn',()=>new T.ConeGeometry(1,2,8),50,this.bright,this.m);}}
  if(k==='balloon'&&c.phase==='up'){const y=g.height(c.x,c.z),h=c.y-y;this.put('rope',()=>new T.BoxGeometry(.07,1,.07),12,this.line,this.at(c.x,y+h/2,c.z,1,h,1));}
  if(c.firedAt!==undefined&&now-c.firedAt<.09&&c.phase==='up'){const l=AIRCRAFT[k].tail?-3.4:k==='drone'?1:k==='helicopter'?3.4:2.6,s=Math.sin(c.yaw),o=Math.cos(c.yaw);this.put('flash',()=>new T.OctahedronGeometry(1,0),60,this.bright,this.at(c.x+s*l,c.y+.5,c.z+o*l,.3,.3,.7,0,c.yaw));}
  const smoking=c.phase==='falling'||wreck&&now-(c.wreckAt??now)<20||c.hp<AIRCRAFT[k].hp*.45,gap=c.phase==='falling'?.05:.16;if(smoking&&(now-(this.trail.get(c.id)??-9)>gap||now<(this.trail.get(c.id)??0))){this.trail.set(c.id,now);this.puff({x:c.x-Math.sin(c.yaw)*2,y:c.y+.3+up*.5,z:c.z-Math.cos(c.yaw)*2,at:now,life:c.phase==='falling'?2.6:1.9,size:c.phase==='falling'?1.5:.85,dark:c.phase==='up'?.55:.2});}
 }
 sync(g:Game,quality:'low'|'med'|'high',shadows=false){
  if(this.dead)return;const st=g.state.air,now=g.state.time;if(this.game!==g||now<this.told){this.game=g;this.puffs=[];this.trail.clear();this.told=now;}if(!st&&!this.meshes.size)return;this.n.clear();
  for(const c of st?.list??[])if(c.team===0||g.visibleAt(c.x,c.z))this.craft(g,c,now);
  for(const d of st?.darts??[]){this.put('dart',()=>new Shape().box('#e6e6e2',.2,.2,1.7).box('#b0392b',.21,.21,.2,0,0,.7).box('#7a8388',.7,.05,.3,0,0,-.7).box('#7a8388',.05,.7,.3,0,0,-.7).done(),40,this.solid,this.at(d.x,d.y,d.z,1,1,1,-d.nose,d.yaw));this.put('flash',()=>new T.OctahedronGeometry(1,0),60,this.bright,this.at(d.x-Math.sin(d.yaw)*1.2,d.y,d.z-Math.cos(d.yaw)*1.2,.22,.22,.6,0,d.yaw));for(let i=0;i<2;i++)this.puff({x:d.x-Math.sin(d.yaw)*(1.4+i*.7),y:d.y-Math.sin(d.nose)*(1.4+i*.7),z:d.z-Math.cos(d.yaw)*(1.4+i*.7),at:now,life:1.5,size:.42,dark:.86});}
  for(const k of st?.specks??[])if(k.at>this.told&&now-k.at<.6){if(k.kind==='flak')for(let i=0;i<4;i++)this.puff({x:k.x+Math.sin(i*2.1+k.at)*.8,y:k.y+Math.cos(i*3.3)*.6,z:k.z+Math.cos(i*2.1+k.at)*.8,at:now,life:1.3+i*.2,size:.75+i%2*.35,dark:.34});else this.puff({x:k.x,y:k.y+.2,z:k.z,at:now,life:.55,size:.5,dark:.45});}this.told=now;
  this.puffs=this.puffs.filter(p=>now>=p.at&&now-p.at<p.life);
  for(const p of this.puffs){const t=(now-p.at)/p.life,r=p.size*(.45+.75*Math.sqrt(t))*(t>.6?1-(t-.6)/.4:1),v=Math.round(255*p.dark).toString(16).padStart(2,'0');this.put('puff',()=>new T.IcosahedronGeometry(1,1),300,this.soft,this.at(p.x+t*p.life*.5,p.y+t*p.life*.55,p.z,Math.max(.01,r)),`#${v}${v}${v}`);}
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;m.castShadow=shadows&&quality!=='low'&&k!=='puff'&&k!=='flash'&&k!=='prop'&&k!=='disc'&&k!=='burn'&&k!=='dart';if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}
 }
 dispose(){if(this.dead)return;this.dead=true;for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}for(const m of [this.solid,this.soft,this.bright,this.line,this.haze])m.dispose();}
}
const lighter=(c:string)=>'#'+new T.Color(c).lerp(new T.Color('#ffffff'),.55).getHexString();
