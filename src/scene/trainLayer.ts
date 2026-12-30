/** Trains, their track and their stations, from what game/trains.ts says runs there. Nothing is made until the first line of rail is laid. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {routeCorridors,routeRevision,type Corridor} from '../game/routeWear';
import {railLaid} from '../game/ladder/rail';
import {gapOf} from '../game/railWar';
import {TRAINS,railY,lineOf,onTrack,stationsOf,trackOf,trainKind,trainLength,trainsOf,coachesOf,type Track} from '../game/trains';
import {TEAM_STYLE} from '../game/constants';
import {trainShapes,type TrainShape} from './trainModels';
import {gradeOf,inBore,mouths} from '../game/railGrade';
import {trainPace} from './trainPace';
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),S=new THREE.Vector3(),C=new THREE.Color(),FAR=420;
const FIXED:ReadonlySet<string>=new Set(['track','bent','stop','halt','haltPaint','portal','bore']);
export const railsAbout=(g:Game)=>g.state.ladderE===1&&routeCorridors(g).some(railLaid);
/** drawn as lit from within */
const LIT:ReadonlySet<string>=new Set(['coachRoom','fastCoachRoom']),ROOM=75,/** by lamplight */kindlyLit='#a08a68';
const T=new THREE.Quaternion(),Z=new THREE.Vector3(0,0,1);
/** a soft, uneven ball of steam */
function puff(){const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1,a=Math.atan2(v,u),r=Math.hypot(u,v)*(1.12+.1*Math.sin(a*3+1)+.07*Math.sin(a*7)),k=Math.max(0,1-r),q=Math.round(255*Math.min(1,k*k*(3-2*k)*1.5));d.set([q,q,q,255],(y*n+x)*4);}const t=new THREE.DataTexture(d,n,n);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;}
export class TrainLayer{
 private meshes=new Map<string,THREE.InstancedMesh>();private counts=new Map<string,number>();private scene:THREE.Scene;private laid='';private smoke:THREE.InstancedMesh|null=null;
 private puffs:{x:number;y:number;z:number;at:number;k:number;a:number}[]=[];private last=new Map<number,{x:number;y:number;z:number;at:number}>();private n=1;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private mesh(k:TrainShape,need:number){let m=this.meshes.get(k);if(m&&m.instanceMatrix.count>=need)return m;const n=Math.max(need,m?m.instanceMatrix.count*2:8),fresh=new THREE.InstancedMesh(m?m.geometry:trainShapes[k](),m?m.material:LIT.has(k)?new THREE.MeshBasicMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.22,flatShading:true}),n);
  if(m){for(let i=0;i<m.count;i++){m.getMatrixAt(i,M);fresh.setMatrixAt(i,M);if(m.instanceColor){m.getColorAt(i,C);fresh.setColorAt(i,C);}}fresh.count=m.count;this.scene.remove(m);m.dispose();}else fresh.count=0;
  fresh.frustumCulled=false;fresh.castShadow=k!=='track'&&!LIT.has(k);fresh.receiveShadow=true;fresh.name='train-'+k;this.scene.add(fresh);this.meshes.set(k,fresh);return fresh;}
 private put(k:TrainShape,color?:string){const n=this.counts.get(k)??0,m=this.mesh(k,n+1);m.setMatrixAt(n,M);m.setColorAt(n,C.set(color??'#ffffff'));this.counts.set(k,n+1);}
 private pose(x:number,y:number,z:number,yaw:number,pitch=0,roll=0,s=1){M.compose(P.set(x,y,z),Q.setFromEuler(E.set(pitch,yaw,roll,'YXZ')),S.set(s,s,s));}
 /** Set on the line with both its ends: it dips and rises with the ground. */
 private on(g:Game,t:Track,s:number,half:number){const a=onTrack(t,s-half),b=onTrack(t,s+half),ya=railY(g,t,s-half),yb=railY(g,t,s+half),dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1;return{x:(a.x+b.x)/2,y:(ya+yb)/2,z:(a.z+b.z)/2,yaw:Math.atan2(dx,dz),pitch:-Math.atan2(yb-ya,d)};}
 private local(p:{x:number;y:number;z:number;yaw:number;pitch:number},x:number,y:number,z:number){const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return{x:p.x+c*x+s*z,y:p.y+y-Math.sin(p.pitch)*z,z:p.z-s*x+c*z};}
 private lay(g:Game){
  const lines=routeCorridors(g).filter(railLaid),key=routeRevision(g)+':'+lines.map(c=>c.id).join()+':'+trainsOf(g).map(t=>t.line+'.'+t.cars+'.'+t.team).join()+':'+lines.map(c=>gapOf(c)??'').join()+':'+Math.floor(g.state.time/30);if(key===this.laid)return;this.laid=key;
  for(const k of FIXED)this.counts.set(k,0);
  for(const c of lines){const t=trackOf(g,c),gap=gapOf(c);for(let s=1.5;s<t.len;s+=3){const q=this.on(g,t,s,1.5);if(!g.exploredAt(q.x,q.z))continue;
    // torn up: that length lies askew beside the bed
    if(gap!==undefined&&Math.abs(s-gap)<=1.5){this.pose(q.x+Math.cos(q.yaw)*1.9,g.height(q.x+Math.cos(q.yaw)*1.9,q.z-Math.sin(q.yaw)*1.9)+.28,q.z-Math.sin(q.yaw)*1.9,q.yaw+.5,q.pitch+.07);this.put('track');continue;}
    this.pose(q.x,q.y,q.z,q.yaw,q.pitch);this.put('track');const deep=q.y-.3-g.height(q.x,q.z);if(deep>.55){M.compose(P.set(q.x,q.y-.3,q.z),Q.setFromEuler(E.set(0,q.yaw,0,'YXZ')),S.set(1,deep+.3,1));this.put('bent');}}
   for(const e of [0,1]){const p=onTrack(t,e?t.len-.6:.6);if(!g.exploredAt(p.x,p.z))continue;this.pose(p.x,railY(g,t,e?t.len-.6:.6),p.z,p.yaw+(e?Math.PI:0));this.put('stop');}
   const q=gradeOf(g,t);for(const m of mouths(t,q))if(g.exploredAt(m.x,m.z)){this.pose(m.x,m.y+.34,m.z,m.yaw);this.put('portal');}
   for(const b of q.bores){const n=Math.max(1,Math.round((b.s1-b.s0)/3)),l=(b.s1-b.s0)/n;for(let i=0;i<n;i++){const s=b.s0+(i+.5)*l,o=this.on(g,t,s,l/2);this.pose(o.x,o.y,o.z,o.yaw,o.pitch);this.put('bore');}}
   const tr=trainsOf(g).find(t=>t.line===c.id);if(tr)this.halts(g,c,tr.cars,tr.team);}
  for(const k of FIXED)this.done(k);
 }
 private halts(g:Game,c:Corridor,cars:number,team:number){const st=stationsOf(g,c,cars);for(const e of [st.a,st.b]){if(!g.exploredAt(e.x,e.z))continue;const x=e.x+Math.cos(e.yaw)*e.side*.35,z=e.z-Math.sin(e.yaw)*e.side*.35;this.pose(x,Math.max(g.travelHeight(x,z)+.18,railY(g,trackOf(g,c),e.s)-.2),z,e.side>0?e.yaw:e.yaw+Math.PI);this.put('halt');this.put('haltPaint',this.paint(g,team));}}
 private paint(g:Game,team:number){return (g.tribe(team) as {color?:string}|undefined)?.color??TEAM_STYLE[team]?.unit??'#7a4a3a';}
 private done(k:string){const m=this.meshes.get(k);if(!m)return;m.count=this.counts.get(k)??0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 sync(g:Game,eye:THREE.Camera,seen:(x:number,z:number)=>boolean){
  const camera=eye.position,inside=g.isNight()?kindlyLit:'#d8d8d4';this.lay(g);for(const k of this.meshes.keys())if(!FIXED.has(k))this.counts.set(k,0);const now=g.state.time,real=performance.now();
  for(const told of trainsOf(g)){const c=lineOf(g,told);if(!c)continue;const t={...told,at:trainPace.where(g,told,real)};const track=trackOf(g,c),L=trainLength(t),mid=onTrack(track,t.at+L/2);if(Math.hypot(mid.x-camera.x,mid.z-camera.z)>FAR||t.team!==0&&!seen(mid.x,mid.z))continue;
   const kind=trainKind(t.age),color=this.paint(g,t.team),dist=t.at,wheel=(q:ReturnType<TrainLayer['on']>,z:number,r:number,k:TrainShape)=>{const w=this.local(q,0,r,z);this.pose(w.x,w.y,w.z,q.yaw,q.pitch+dist/r);this.put(k);};
   const bogies=(q:ReturnType<TrainLayer['on']>,at:readonly number[])=>{for(const z of at)for(const o of [-.68,.68])wheel(q,z+o,.4,kind?'steelWheel':'wheel');};
   const front=t.at+t.cars*TRAINS.car,coaches=coachesOf(t.cars);
   for(let i=0;i<t.cars;i++){const q=this.on(g,track,t.at+i*TRAINS.car+TRAINS.car/2,2.9);this.pose(q.x,q.y,q.z,q.yaw,q.pitch);const goods=i>=coaches&&kind<2;
    if(goods){this.put('wagon');const load=g.state.units.filter(u=>u.ride?.train===t.id&&u.carry>0),sum=load.reduce((n,u)=>n+u.carry,0),n=Math.min(14,Math.ceil(sum/8)),soft=load.some(u=>u.carryType==='food');for(let j=0;j<n;j++){const l=this.local(q,(j%2?.5:-.5),1.12+Math.floor(j/14)*.76,-3.3+Math.floor(j/2)*1.05);this.pose(l.x,l.y,l.z,q.yaw+(j*37%7-3)*.03,q.pitch);this.put(soft&&j%2?'sack':'crate');}}
    else{this.put(kind?'fastCoach':'coach');this.put(kind?'fastCoachPaint':'coachPaint',color);if(Math.hypot(q.x-camera.x,q.y-camera.y,q.z-camera.z)<ROOM){/* the benches are turned to where she runs */if(t.way<0)this.pose(q.x,q.y,q.z,q.yaw+Math.PI,-q.pitch);this.put(kind?'fastCoachRoom':'coachRoom',inside);}}
    bogies(q,!goods&&kind?[-3,3]:[-2.8,2.8]);}
   if(kind===0){const q=this.on(g,track,front+2.65,1.4);this.pose(q.x,q.y,q.z,q.yaw,q.pitch);this.put('tender');this.put('tenderPaint',color);bogies(q,[-1.35,1.35]);
    const e=this.on(g,track,front+9.75,2.2);this.pose(e.x,e.y,e.z,e.yaw,e.pitch);this.put('steam');this.put('steamPaint',color);for(const z of [-.95,-2.85])wheel(e,z,.78,'driver');for(const z of [1.6,2.7])wheel(e,z,.4,'wheel');
    const a=dist/.78,r=this.local(e,0,.78+Math.cos(a)*.33,-1.9+Math.sin(a)*.33);this.pose(r.x,r.y,r.z,e.yaw,e.pitch);this.put('rod');
    if(!g.state.paused&&!t.held&&!inBore(gradeOf(g,track),front+12,2)){const f=this.last.get(t.id),every=t.v>1?1.05/Math.max(3,t.v):.45,s=this.local(e,0,3.95,2.6);if(!f||now<f.at||now-f.at>2)this.last.set(t.id,{...s,at:now});else if(now-f.at>every){const n=Math.min(24,Math.floor((now-f.at)/every));/* all that left the chimney since the last picture, along the way she came */for(let i=1;i<=n;i++){const q=i/n;this.puffs.push({x:f.x+(s.x-f.x)*q,y:f.y+(s.y-f.y)*q,z:f.z+(s.z-f.z)*q,at:f.at+(now-f.at)*q,k:(t.v>1?1:.55)*(.8+((this.n=(this.n*7+3)%11)/11)*.5),a:this.n});}while(this.puffs.length>420)this.puffs.shift();this.last.set(t.id,{...s,at:now});}}
   }else{const q=this.on(g,track,front+7.2,4.2);this.pose(q.x,q.y,q.z,q.yaw,q.pitch);const k=kind===1?'diesel':'fast';this.put(k);this.put(kind===1?'dieselPaint':'fastPaint',color);if(kind===1)this.put('dieselTrim');bogies(q,kind===1?[-4.2,4.2]:[-4.4,4]);}
  }
  for(const k of this.meshes.keys())if(!FIXED.has(k))this.done(k);this.steam(now,eye);
 }
 private steam(now:number,eye:THREE.Camera){
  this.puffs=this.puffs.filter(p=>now>=p.at&&now-p.at<5);if(!this.puffs.length&&!this.smoke)return;
  if(!this.smoke){this.smoke=new THREE.InstancedMesh(new THREE.PlaneGeometry(3,3),new THREE.MeshStandardMaterial({color:'#f1eee8',alphaMap:puff(),transparent:true,opacity:.34,roughness:1,depthWrite:false}),440);this.smoke.frustumCulled=false;this.smoke.name='train-smoke';this.scene.add(this.smoke);}
  let n=0;for(const p of this.puffs){const a=now-p.at,s=(.36+Math.sqrt(a)*.72)*p.k*(a>3?(5-a)/2:1);if(s<=.02)continue;const w=(p.a-5)*.11*Math.sqrt(a);M.compose(P.set(p.x+a*.6+w,p.y+1.7*a-.14*a*a,p.z+a*.3-w*.7),Q.copy(eye.quaternion).multiply(T.setFromAxisAngle(Z,p.a+a*.2)),S.set(s,s,s));this.smoke.setMatrixAt(n,M);const g=.62+Math.min(.38,a*.25);this.smoke.setColorAt(n++,C.setRGB(g,g,g));}
  this.smoke.count=n;this.smoke.instanceMatrix.needsUpdate=true;if(this.smoke.instanceColor)this.smoke.instanceColor.needsUpdate=true;
 }
 dispose(){for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}this.meshes.clear();if(this.smoke){this.scene.remove(this.smoke);this.smoke.geometry.dispose();(this.smoke.material as THREE.MeshStandardMaterial).alphaMap?.dispose();(this.smoke.material as THREE.Material).dispose();this.smoke.dispose();this.smoke=null;}this.laid='';}
}
