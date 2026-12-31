/** Planes, rockets and tanks in the field (their shapes: vehicles.ts). Nothing is built until the first one exists, and everything is drawn in at most four calls. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {vehicleShapes} from './vehicles';
import {seatOf,TANK_SEAT,tankLook} from '../game/tankSeat';
import {flightAt} from '../game/eras/flights';
const MAX=96;
const ease=(from:number,to:number,most:number)=>{const d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+Math.max(-most,Math.min(most,d));};
export const engineShapes=vehicleShapes as Pick<typeof vehicleShapes,'plane'|'rocket'|'tank'|'tank2'|'tank3'|'tankTop'|'tank2Top'|'tank3Top'>;
const turn=new THREE.Matrix4(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),c=new THREE.Color();
import {burnHere,WRECK_FIRES} from './wreckFires';
/** Field paint: the people's colour, worn down by mud and olive. */
const paints=new Map<string,string>();const paint=(team:string)=>{let p0=paints.get(team);if(!p0)paints.set(team,p0='#'+new THREE.Color(team).lerp(new THREE.Color('#6b6a4c'),.6).getHexString());return p0;};
export class EngineLayer{
 private meshes:Partial<Record<keyof typeof engineShapes,THREE.InstancedMesh>>={};
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private mesh(k:keyof typeof engineShapes){let i=this.meshes[k];if(!i){i=new THREE.InstancedMesh(engineShapes[k](),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7,metalness:.25,vertexColors:true,flatShading:true}),MAX);i.frustumCulled=false;i.castShadow=true;i.count=0;this.scene.add(i);this.meshes[k]=i;}return i;}
 private put(k:keyof typeof engineShapes,n:number,x:number,y:number,z:number,yaw:number,pitch:number,color:string){if(n>=MAX)return;const i=this.mesh(k);m.compose(p.set(x,y,z),q.setFromEuler(e.set(pitch,yaw,0,'YXZ')),one);i.setMatrixAt(n,m);i.setColorAt(n,c.set(color));i.count=n+1;}
 private alive=new Map<number,{x:number;z:number;facing:number;hull:number;age:number}>();private hulks:{x:number;z:number;facing:number;hull:number;age:number;at:number}[]=[];private lastAt=0;private last:Game|null=null;
 /** A tank that is knocked out stands there black and burning for a while. */
 private lost(g:Game,tanks:[number,number,number]){const now=g.state.time;if(this.last!==g){this.last=g;this.alive.clear();this.hulks=[];}
  if(this.alive.size){const here=new Set<number>();for(const u of g.state.units)if(u.type==='tank'&&u.hp>0)here.add(u.id);for(const [id,w] of this.alive)if(!here.has(id)){this.alive.delete(id);this.hulks.push({...w,at:now});if(this.hulks.length>30)this.hulks.shift();burnHere(g,w.x,g.height(w.x,w.z)+1.1,w.z,WRECK_FIRES.tank,1.1);}}
  this.hulks=this.hulks.filter(w=>now>=w.at&&now-w.at<WRECK_FIRES.tank*1.6);
  for(const w of this.hulks){const k=tankLook(w.age);this.tank(k,tanks[k]++,w.x,g.height(w.x,w.z)-.12,w.z,w.hull,w.facing+.35,.05,'#2b2825');}
 }
 /** Hull, and on it the turret, which turns by itself. */
 private tank(k:number,n:number,x:number,y:number,z:number,hull:number,facing:number,pitch:number,color:string){
  const low=(['tank','tank2','tank3'] as const)[k],top=(['tankTop','tank2Top','tank3Top'] as const)[k];if(n>=MAX)return;this.put(low,n,x,y,z,hull,pitch,color);const r=TANK_SEAT.ring[k],i=this.mesh(top);
  m.compose(p.set(x,y,z),q.setFromEuler(e.set(pitch,hull,0,'YXZ')),one);turn.makeRotationY(facing-hull).setPosition(r.x,0,r.z);m.multiply(turn).multiply(turn.makeTranslation(-r.x,0,-r.z));i.setMatrixAt(n,m);i.setColorAt(n,c.set(color));i.count=n+1;
 }
 private puffed=-1;
 /** Something of its own left to draw? */
 get busy(){return this.hulks.length>0||this.alive.size>0;}
 sync(game:Game,seen:(x:number,z:number)=>boolean){
  for(const i of Object.values(this.meshes))i!.count=0;let planes=0,rockets=0;const tanks:[number,number,number]=[0,0,0];const now=game.state.time;
  for(const f of game.state.future?.flights??[]){const at=flightAt(f,now);if(f.team!==0&&!seen(at.x,at.z))continue;const s=at.home?-1:1,yaw=Math.atan2((f.tx-f.x)*s,(f.tz-f.z)*s),k=Math.max(0,Math.min(1,(now-f.at)/Math.max(.01,f.hit-f.at))),ground=game.height(at.x,at.z),color=game.tribe(f.team)?.color??'#888888';
   if(f.kind==='rocket')this.put('rocket',rockets++,at.x,ground+4+90*Math.sin(Math.PI*k),at.z,yaw,-Math.atan(1.2*Math.cos(Math.PI*k)),color);
   else for(let i=0;i<Math.min(6,f.n);i++){const side=(i%2?1:-1)*Math.ceil(i/2)*7,back=Math.ceil(i/2)*6;this.put('plane',planes++,at.x+Math.cos(yaw)*side-Math.sin(yaw)*back,ground+26,at.z-Math.sin(yaw)*side-Math.cos(yaw)*back,yaw,0,color);}}
  // Leaving this world: straight up from the pad, slowly at first.
  for(const v of game.state.future?.voyages??[]){const t=now-v.at;if(v.home||t<0||t>LIFT_SECONDS)continue;const pad=game.state.buildings.find(b=>b.team===v.team&&b.type==='spaceport'&&b.hp>0);if(!pad||v.team!==0&&!seen(pad.x,pad.z))continue;const y=pad.y+5+t*2+t*t*1.6;this.put('rocket',rockets++,pad.x,y,pad.z,0,-Math.PI/2,game.tribe(v.team)?.color??'#888888');if(Math.abs(now-this.puffed)>.25){this.puffed=now;burnHere(game,pad.x,y-4,pad.z,.6,1.6);}}
  this.lost(game,tanks);
  const gone=Math.max(0,Math.min(.25,now-this.lastAt));this.lastAt=now;
  for(const u of game.state.units)if(u.type==='tank'&&u.hp>0&&(u.team===0||seen(u.x,u.z))){
   const age=game.tribe(u.team)?.age??7,k=tankLook(age),was=this.alive.get(u.id),own=seatOf(u),way=u.facing??0,v=Math.hypot(u.vx??0,u.vz??0);
   // the hull follows the way it goes, the turret the way it looks; neither in a jerk
   const hull=own?own.hull:!was?way:v>.5?ease(was.hull,Math.atan2(u.vx,u.vz),TANK_SEAT.turn*1.6*gone):was.hull,facing=own||!was?way:ease(was.facing,way,TANK_SEAT.slew*gone);
   this.alive.set(u.id,{x:u.x,z:u.z,facing,hull,age});const s=Math.sin(hull),c=Math.cos(hull),y=game.height(u.x,u.z);
   this.tank(k,tanks[k]++,u.x,y+(k===2?.35+.05*Math.sin(now*2+u.id):0),u.z,hull,facing,-Math.atan((game.height(u.x+s*1.8,u.z+c*1.8)-game.height(u.x-s*1.8,u.z-c*1.8))/3.6),paint(game.tribe(u.team)?.color??'#6a6a52'));
  }
  for(const i of Object.values(this.meshes)){i!.instanceMatrix.needsUpdate=true;if(i!.instanceColor)i!.instanceColor.needsUpdate=true;}
 }
 dispose(){for(const i of Object.values(this.meshes)){this.scene.remove(i!);i!.geometry.dispose();(i!.material as THREE.Material).dispose();}this.meshes={};}
}
/** Is there anything of the kind to draw? */
const LIFT_SECONDS=11;
export const enginesAbout=(g:Game)=>!!g.state.future?.flights.length||!!g.state.future?.voyages.some(v=>!v.home&&g.state.time-v.at<LIFT_SECONDS)||g.state.units.some(u=>u.type==='tank'&&u.hp>0);
