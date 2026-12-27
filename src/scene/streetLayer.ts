import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {allTowns,homeStanding,townStanding} from '../game/wealth/standing';
import {homeHoard} from '../game/wealth/view';
/** What the ground round a house says of the people in it: mud, ash and refuse where they are poor or the town is foul; laid stone, planted urns, lights and carved figures
 *  where they are rich, and a paved court before a splendid hall. All of it follows game/wealth/standing.ts; nothing here can be clicked or walked into. Render only. */
export const STREET={refresh:1.5,most:180,mostLow:80,poor:.3,rich:.64,/** a rank must pass a line by this much before the picture changes */hold:.05,lift:.055} as const;
type Kind='refuse'|'boards'|'urn'|'lamp'|'figure'|'jars';
const roll=(i:number,k:number)=>((Math.imul(i*73+k*151+11,0x45d9f3b)>>>0)%1000)/1000;
const tint=(g:THREE.BufferGeometry,color:string,k=1)=>{const q=g.index?g.toNonIndexed():g;for(const a of Object.keys(q.attributes))if(a!=='position'&&a!=='normal')q.deleteAttribute(a);const c=new THREE.Color(color).multiplyScalar(k),n=q.getAttribute('position').count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);q.setAttribute('color',new THREE.BufferAttribute(a,3));return q;};
const at=(g:THREE.BufferGeometry,x:number,y:number,z:number,ry=0,rx=0,rz=0)=>{if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);g.translate(x,y,z);return g;};
const lathe=(p:[number,number][],n=12)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(...q)),n);
const SHAPES:Record<Kind,()=>THREE.BufferGeometry>={
 // ash and earth with bones, sherds and husks in it
 refuse(){const P:THREE.BufferGeometry[]=[],g=new THREE.SphereGeometry(1,16,7,0,Math.PI*2,0,Math.PI/2),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=1+.18*Math.sin(x*5+1)+.14*Math.cos(z*6);p.setXYZ(i,x*.95*k,p.getY(i)*.34*k-.03,z*.75*k);}g.computeVertexNormals();P.push(tint(g,'#5d5345'));
  for(let i=0;i<26;i++){const a=roll(i,1)*6.28,d=Math.sqrt(roll(i,2)),x=Math.cos(a)*d*.95,z=Math.sin(a)*d*.75,y=.32*Math.max(0,1-d*d)+.02,s=i%4,m=s===0?new THREE.CylinderGeometry(.018,.024,.34,5):s===1?new THREE.SphereGeometry(.09,7,4,0,4,0,1.5):s===2?new THREE.BoxGeometry(.16,.03,.1):new THREE.TetrahedronGeometry(.08);P.push(tint(at(m,x,y,z,roll(i,4)*6,roll(i,5),1.3*roll(i,6)),['#cfc4aa','#9a5b3c','#4a4034','#8b7a52'][s],.85+.3*roll(i,7)));}return mergeGeometries(P)!;},
 // broken boards and a split basket leaning together
 boards(){const P:THREE.BufferGeometry[]=[];for(let i=0;i<7;i++)P.push(tint(at(new THREE.BoxGeometry(.13+.06*roll(i,1),1.1+.5*roll(i,2),.035),-.4+i*.13,.42+.1*roll(i,3),.1*roll(i,4),.5*(roll(i,5)-.5),-.5-.3*roll(i,6),.5*(roll(i,7)-.5)),'#6d5a45',.75+.4*roll(i,8)));P.push(tint(at(lathe([[.02,0],[.2,.02],[.27,.3],[.25,.31],[.18,.05]]),.62,.12,.25,0,1.2,.3),'#8a7148'));return mergeGeometries(P)!;},
 urn(){const P=[tint(lathe([[0,0],[.2,0],[.22,.06],[.13,.12],[.3,.36],[.36,.6],[.33,.64],[.29,.6],[0,.58]],14),'#b8a98c')];for(let i=0;i<9;i++){const a=i*2.4,r=i<1?0:.2,g=new THREE.IcosahedronGeometry(.27-.1*(i>5?1:0),1),p=g.getAttribute('position');for(let k=0;k<p.count;k++){const n=.86+.3*roll(Math.round(p.getX(k)*40)+k%3,i);p.setXYZ(k,p.getX(k)*n,p.getY(k)*n,p.getZ(k)*n);}g.computeVertexNormals();P.push(tint(at(g,Math.cos(a)*r,.82+(i%3)*.2,Math.sin(a)*r),i%3?'#4f7038':'#64843f',.9+.2*roll(i,2)));}for(let i=0;i<10;i++){const a=i*1.9;P.push(tint(at(new THREE.SphereGeometry(.045,6,5),Math.cos(a)*.36,.8+.06*(i%7),Math.sin(a)*.36),i%2?'#d8b45a':'#c0583f'));}return mergeGeometries(P)!;},
 lamp(){return mergeGeometries([tint(lathe([[0,0],[.2,0],[.2,.1],[.09,.2],[.05,.5],[.045,2.1],[.1,2.16],[.16,2.24],[0,2.26]],10),'#4a4038'),tint(at(lathe([[0,0],[.12,.02],[.15,.18],[.1,.3],[0,.36]],8),0,2.26,0),'#f3cf82',1.25),tint(at(new THREE.ConeGeometry(.2,.16,8),0,2.68,0),'#4a4038')])!;},
 // a robed figure on a plinth, one hand raised
 figure(){const s='#d9d2c2',arm=(x:number,y:number,rz:number,rx:number,l:number)=>tint(at(new THREE.CylinderGeometry(.055,.07,l,7),x,y,.04,0,rx,rz),s);return mergeGeometries([tint(at(new THREE.BoxGeometry(1.02,.2,1.02),0,.1,0),'#a79f8e'),tint(at(new THREE.BoxGeometry(.78,.78,.78),0,.59,0),'#c3bba9'),tint(at(new THREE.BoxGeometry(.92,.1,.92),0,1.03,0),'#a79f8e'),
  tint(at(lathe([[.3,0],[.32,.05],[.25,.55],[.2,.95],[.25,1.25],[.24,1.42],[.09,1.52],[.08,1.6],[0,1.6]],14),0,1.08,0),s),tint(at(new THREE.SphereGeometry(.135,12,9),0,2.79,.01),s),tint(at(new THREE.TorusGeometry(.13,.025,5,12),0,2.84,0,0,Math.PI/2),'#c79a3e'),arm(.33,2.68,-.7,0,.55),arm(-.28,2.2,.25,-.5,.6),tint(at(new THREE.CylinderGeometry(.02,.02,1.5,6),-.36,1.9,.24),'#c79a3e')])!;},
 jars(){const P:THREE.BufferGeometry[]=[];for(let i=0;i<4;i++)P.push(tint(at(lathe([[0,0],[.08,0],[.2,.28],[.21,.42],[.09,.6],[.11,.68],[.07,.67],[0,.6]],12),(i%2)*.44-.2,0,Math.floor(i/2)*.4-.2,i,0,.05*(roll(i,1)-.5)),i%2?'#a5623f':'#b57a52',.95+.1*roll(i,2)));return mergeGeometries(P)!;},
};
type Spot={k:Kind;x:number;z:number;yaw:number;s:number};
type Class=-1|0|1;
export class StreetLayer{
 private group=new THREE.Group();private meshes=new Map<Kind,THREE.InstancedMesh>();private ground:THREE.Mesh;private when=-1e9;private clock=0;private key='';private classes=new Map<number,Class>();private spots:Spot[]=[];private scene:THREE.Scene;private m=new THREE.Matrix4();private q=new THREE.Quaternion();private v=new THREE.Vector3();private sc=new THREE.Vector3();
 constructor(scene:THREE.Scene){
  this.scene=scene;this.group.name='streets';const rough=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92});
  for(const k of Object.keys(SHAPES) as Kind[]){const m=new THREE.InstancedMesh(SHAPES[k](),rough,STREET.most);m.name='street-'+k;m.count=0;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.raycast=()=>{};this.meshes.set(k,m);this.group.add(m);}
  this.ground=new THREE.Mesh(new THREE.BufferGeometry(),groundMaterial());this.ground.renderOrder=4;this.ground.receiveShadow=true;this.ground.frustumCulled=false;this.ground.visible=false;this.ground.raycast=()=>{};this.group.add(this.ground);scene.add(this.group);
 }
 /** `facing`: the yaw a building is drawn with. `skip`: buildings that lie in the ground or the water and have no forecourt. */
 sync(g:Game,look:{x:number;z:number},low:boolean,facing:(b:Building)=>number,seen:(b:Building)=>boolean){
  const now=performance.now()/1000;if(now-this.when<STREET.refresh)return;this.when=now;this.clock++;
  const list:{b:Building;c:Class;hall:boolean;dirt:number;v:number}[]=[],alive=new Set<number>();
  for(const b of g.state.buildings){
   if(b.hp<=0||b.build<1||!LIVED.has(b.type)||b.fabric?.built.camp||!seen(b))continue;const v=homeStanding(g,b);if(v===undefined)continue;alive.add(b.id);
   const old=this.classes.get(b.id)??0,up=STREET.rich-(old===1?STREET.hold:-STREET.hold),down=STREET.poor+(old===-1?STREET.hold:-STREET.hold),c:Class=v>=up?1:v<=down?-1:0;this.classes.set(b.id,c);
   list.push({b,c,hall:b.type==='townhall',dirt:0,v});}
  for(const id of this.classes.keys())if(!alive.has(id))this.classes.delete(id);
  const towns=allTowns(g);for(const e of list){let d=Infinity,t=towns[0];for(const q of towns)if(q.team===e.b.team){const s=(q.x-e.b.x)**2+(q.z-e.b.z)**2;if(s<d){d=s;t=q;}}e.dirt=t&&t.team===e.b.team?Math.round(t.dirt*5)/5:0;}
  const key=g.terrainRevision()+'|'+list.map(e=>`${e.b.id}:${e.c}:${e.dirt}:${Math.round(e.b.x)},${Math.round(e.b.z)}`).join(';');
  if(key!==this.key){this.key=key;this.lay(g,list,facing);}
  const near=this.spots.map(s=>({s,d:(s.x-look.x)**2+(s.z-look.z)**2})).filter(q=>q.d<170*170).sort((a,b)=>a.d-b.d).slice(0,low?STREET.mostLow:STREET.most),n=new Map<Kind,number>();
  for(const {s} of near){const m=this.meshes.get(s.k)!,i=n.get(s.k)??0;n.set(s.k,i+1);m.setMatrixAt(i,this.m.compose(this.v.set(s.x,g.height(s.x,s.z)-.02,s.z),this.q.setFromAxisAngle(UP,s.yaw),this.sc.setScalar(s.s)));}
  for(const [k,m] of this.meshes){m.count=n.get(k)??0;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;}
 }
 private lay(g:Game,list:readonly {b:Building;c:Class;hall:boolean;dirt:number;v:number}[],facing:(b:Building)=>number){
  const P:number[]=[],C:number[]=[],K:number[]=[],spots:Spot[]=[],solid=g.state.buildings.filter(b=>b.hp>0),soil=solid.filter(b=>b.type==='farm'||b.type==='pen'||b.type==='vineyard'||b.type==='quarry'||b.type==='fishpond'),free=(x:number,z:number,r:number)=>g.height(x,z)>g.waterAt(x,z)+.2&&!solid.some(b=>Math.abs(b.x-x)<b.w/2+r&&Math.abs(b.z-z)<b.d/2+r);
  const vertex=(x:number,z:number,a:number,kind:number)=>{P.push(x,g.height(x,z)+STREET.lift,z);C.push(Math.max(0,a));K.push(kind);};
  /** A frame of ground round a rectangle, whole at the wall and gone at its outer edge. */
  const apron=(b:Building,wide:number,kind:number,strength:number)=>{
   // under the house as well: walls are round or narrower than the plot, and a green rim showed between them and the mud
   const deep=-Math.min(b.w,b.d)/2+.05,rows=kind>0?[[deep,strength],[wide,strength],[wide+.3,0]]:[[deep,strength],[-.1,strength],[wide*.5,strength*.8],[wide+.5,0]],N=Math.max(16,Math.round((b.w+b.d)*1.1)),ring=(k:number,i:number):[number,number,number]=>{
    const u=((i%N)+.5)/N*Math.PI*2,c=Math.cos(u),s=Math.sin(u),far=rows[k][0]+(k===rows.length-1&&kind<0?(roll(b.id+i%N,3)-.4)*.9:0),hw=b.w/2+far,hd=b.d/2+far,t=Math.min(hw/Math.max(1e-6,Math.abs(c)),hd/Math.max(1e-6,Math.abs(s)));return[b.x+c*t,b.z+s*t,rows[k][1]];};
   for(let k=1;k<rows.length;k++)for(let i=0;i<N;i++){const a=ring(k-1,i),q=ring(k-1,i+1),c=ring(k,i),d=ring(k,i+1);if([a,q,c,d].some(e=>g.height(e[0],e[1])<g.waterAt(e[0],e[1])+.12))continue;for(const e of [a,q,d,a,d,c])vertex(e[0],e[1],e[2],kind);}
  };
  const court=(b:Building,r:number)=>{const N=40,R=7;for(let k=0;k<R;k++)for(let i=0;i<N;i++){const e=(k:number,i:number):[number,number,number]=>{const u=(i%N)/N*Math.PI*2,q=r*k/R;return[b.x+Math.cos(u)*q,b.z+Math.sin(u)*q,k===R?0:1];},a=e(k,i),q=e(k,i+1),c=e(k+1,i),d=e(k+1,i+1);if([a,q,c,d].some(p=>g.height(p[0],p[1])<g.waterAt(p[0],p[1])+.12)||soil.some(f=>Math.abs(f.x-(a[0]+d[0])/2)<f.w/2+.6&&Math.abs(f.z-(a[1]+d[1])/2)<f.d/2+.6))continue;for(const p of [a,q,d,a,d,c])vertex(p[0],p[1],p[2],1);}};
  for(const {b,c,hall,dirt,v} of list){
   const yaw=facing(b),fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx,out=Math.abs(fx)*b.w/2+Math.abs(fz)*b.d/2,side=Math.abs(rx)*b.w/2+Math.abs(rz)*b.d/2,put=(k:Kind,f:number,r:number,s=1,turn=yaw)=>{const x=b.x+fx*f+rx*r,z=b.z+fz*f+rz*r;if(free(x,z,.25))spots.push({k,x,z,yaw:turn,s});},R=(k:number)=>roll(b.id,k),home=b.type==='hut'||b.type==='house';
   if(c===1&&!(hall&&v>.75))apron(b,hall?2.6:1.35,1,.96);
   if(hall&&v>.75)court(b,Math.max(b.w,b.d)/2+5+8*(v-.75)*4);
   if(c===-1||dirt>=.6)apron(b,c===-1?2.1:1.3,-1,c===-1?.95:.65);
   if(c===1&&(home||hall)){put('urn',out+.5,side-.35,hall?1.3:1);put('urn',out+.5,-side+.35,hall?1.3:1);if(home&&R(1)<.4||hall){put('lamp',out+.95,side+.4);if(hall)put('lamp',out+.95,-side-.4);}}
   if(hall&&v>.75)for(const s of [1,-1]){put('figure',out+3.4,s*(side*.55+1),1.15,yaw);if(v>.9)put('figure',out+6.2,s*(side*.55+1),1.15,yaw);}
   if(home){const fine=homeHoard(g,b);if(fine?.marbleSlab)put('figure',out*.2,side+1.05,.72);if((fine?.wine??0)+(fine?.pottery??0)>=2)put('jars',out*.35,-side-.6,1);}
   // refuse lies where nobody carries it away: behind the poor, and everywhere in a foul town
   const heaps=(c===-1&&home?1:0)+(dirt>=.4&&R(2)<dirt?1:0);for(let i=0;i<heaps;i++){const s=R(4+i)<.5?1:-1;put('refuse',-out*(.2+.8*R(6+i)),s*(side+1+.5*R(8+i)),.75+.5*R(10+i),R(12+i)*6);}
   if(c===-1&&home&&R(3)<.6)put('boards',-out-.55,side*(R(14)-.5),1,yaw+Math.PI);
  }
  this.spots=spots;const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(P,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));o.setAttribute('cover',new THREE.Float32BufferAttribute(C,1));o.setAttribute('laid',new THREE.Float32BufferAttribute(K,1));
  this.ground.geometry.dispose();this.ground.geometry=o;this.ground.visible=P.length>0;
 }
 dispose(){this.scene.remove(this.group);for(const m of this.meshes.values()){m.geometry.dispose();m.dispose();}this.ground.geometry.dispose();(this.ground.material as THREE.Material).dispose();}
}
const UP=new THREE.Vector3(0,1,0);
const LIVED=new Set<Building['type']>(['hut','house','townhall','market','temple','university','library','theatre','bathhouse','guildHall','mootHall','inn','schoolhouse','hospital','monastery','countingHouse','mint']);
/** One material for both: worn slabs in broken rows where stone is laid, wet and dry mud where it is not. */
function groundMaterial(){
 const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.95,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float cover;attribute float laid;varying float vCover;varying float vLaid;varying vec2 vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCover=cover;vLaid=laid;vAt=position.xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vCover;varying float vLaid;varying vec2 vAt;float wetGround;
float sH(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float sN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sH(i),sH(i+vec2(1.0,0.0)),f.x),mix(sH(i+vec2(0.0,1.0)),sH(i+1.0),f.x),f.y);}`)
  .replace('#include <map_fragment>',`
 float big=sN(vAt*0.7),fine=sN(vAt*3.1);wetGround=0.0;
 if(vLaid>0.0){vec2 q=vec2(vAt.x/0.82,vAt.y/0.54);float row=floor(q.y);q.x+=0.5*mod(row,2.0)+0.25*sH(vec2(row,3.0));vec2 f=fract(q),e=min(f,1.0-f)*vec2(0.82,0.54);float joint=smoothstep(0.015,0.05,min(e.x,e.y)),one=sH(vec2(floor(q.x),row));
  diffuseColor.rgb=mix(vec3(0.17,0.15,0.115),mix(vec3(0.43,0.375,0.285),vec3(0.57,0.515,0.41),one)*(0.88+0.2*fine),joint);diffuseColor.a=vCover*smoothstep(0.02,0.3,vCover+0.15*one);}
 else{float grit=sN(vAt*9.0),wet=smoothstep(0.62,0.9,big)*0.8;wetGround=wet*0.6;
  diffuseColor.rgb=mix(vec3(0.36,0.262,0.17)*(0.8+0.28*fine+0.2*grit),vec3(0.215,0.165,0.115)*(0.9+0.2*grit),wet);
  // the edge breaks up into crumbs instead of fading like smoke
  diffuseColor.a=smoothstep(0.22,0.5,vCover*1.05+(fine-0.5)*0.34*(1.0-vCover*0.5)+(grit-0.5)*0.3*(1.0-vCover*0.5))*0.92;}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,0.55,wetGround);');};
 m.customProgramCacheKey=()=>'street-ground-v2';return m;
}
