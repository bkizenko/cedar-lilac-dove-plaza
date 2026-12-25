/** ONE PERSON ON STAGE (people v3): pose, clothes, what the hands hold and what stands before them, drawn together. The game and the picture sheets use the same. */
import * as THREE from 'three';
import {HumanCrowd} from './crowd';
import {SKIN_FLOATS,solve,type Build,type Pose,type Solved,type V3} from './skeleton';
import type {Q} from './mesh';
import {MOTIONS,type PropAt} from './motions';
import type {BlockSet} from '../block/parts';
import type {BodyClass} from '../characterRig';
import {PROPS,PROP_TINTS} from './props';
import {heldItemMesh,heldKey,conditionBucket,CONDITION_BUCKET_MID} from '../itemRegistry';
import {itemMaterial,meshGeometry} from '../itemGeometry';

/** Old rig units (1.19 to the crown) to metres of the new body. Items were cut in those units. */
export const UNIT=1.19/1.75;
export type Held={/** a rig item id with a modelled item, or a prop */id:string;skin?:string|null;era?:number;condition?:number;shieldKind?:string;/** drawn from this geometry instead (standards with the people's own cloth) */make?:{key:string;geometry:()=>THREE.BufferGeometry}};
export type Performer={id:number;pieces:readonly string[];pose:Pose;build:Build;female:number;x:number;y:number;z:number;yaw:number;scale:readonly [number,number,number];q:Q;toolR?:Held|null;toolL?:Held|null;props?:readonly PropAt[];phase:number;/** real seconds, for the eyes */seconds?:number;/** a load on the body (loads.ts key) */load?:string|null;/** keep last frame's joints (people far away move at a lower rate) */hold?:boolean;/** the thing in the right fist is held this much nearer its butt */slide?:number;sticks?:readonly Stick[];beside?:readonly Beside[];/** block people: their blocks, body class and how light their cloth is */blocks?:readonly BlockSet[];cls?:BodyClass;light?:number};
/** An arrow that stays where it hit: on a joint (a place on the resting body) or on the shield. */
export type Stick={joint:number;at:V3;dir:V3;until:number};
/** Arms on the ground by someone who fell: place and direction before the body. */
export type Beside={held:Held;x:number;z:number;turn:number};
export type Tools={R:M12;L:M12};
type Batch={mesh:THREE.InstancedMesh;n:number;used:number;tris:number};
const propTints=(()=>{const c=new Uint8Array(17*4);for(const [k,v] of Object.entries(PROP_TINTS)){const n=parseInt(v.slice(1),16);c.set([n>>16,n>>8&255,n&255,+k===0?0:255],+k*4);}c[5*4+3]=0;c[16*4+3]=0;return c;})();
const I12=new Float32Array(SKIN_FLOATS);
type M12=Float64Array;const _m=new Float64Array(12),_i=new THREE.Matrix4(),_white=new THREE.Color(1,1,1);
export class HumanStage{
 readonly crowd:HumanCrowd;/** least detail of things */protected coarse:Q=0;readonly root=new THREE.Group();private items=new Map<string,Batch>();private frame=0;protected solved=new Map<number,Tools>();/** where things stand before a person, as a share of the smooth body's reach */protected reach=1;private propRow=new Map<string,number>();
 /** `cut`: things with plain faces, like the block people */
 constructor(cut=false){this.crowd=new HumanCrowd(128,undefined,cut);this.root.name='people-v3-stage';this.root.add(this.crowd.root);}
 begin(){this.frame++;this.crowd.begin();for(const b of this.items.values())b.n=0;}
 /** Returns what the solver found, for tests and for effects at the tool. */
 person(p:Performer):Solved|null{const r=this.body(p),tool=this.solved.get(p.id);if(tool)this.things(p,tool);return r;}
 protected body(p:Performer):Solved|null{
  const c=this.crowd,{row,fresh}=c.row(p.id),S=p.scale;let r:Solved|null=null,tool=this.solved.get(p.id);
  if(!p.hold||fresh||!tool){const o=c.skinAt(row);r=solve(p.pose,p.build,c.poseArray,o);if(!tool){tool={R:new Float64Array(12),L:new Float64Array(12)};this.solved.set(p.id,tool);}tool.R.set(r.toolR);tool.L.set(r.toolL);}
  c.place(row,p.x,p.y,p.z,p.yaw,S[0]*UNIT,S[1]*UNIT,S[2]*UNIT,p.female);if(p.q<=1){const t=p.seconds??0,s=(p.id*.6180339)%1,g=Math.floor(t*(.35+.3*s)+s*9),h=(n:number)=>{const v=Math.sin((g+n)*127.1+s*311.7)*43758.5;return v-Math.floor(v);},b=(t*.27+s*5)%1;c.gaze(row,(h(1)-.5)*.2,(h(2)-.62)*.12,b<.03?Math.sin(b/.03*Math.PI):0);}for(const id of p.pieces)c.wear(row,id,p.q);
  if(p.load){let n=this.propRow.get(p.id+'~load');if(n===undefined){n=-1-this.propRow.size;this.propRow.set(p.id+'~load',n);}const l=c.row(n);c.copyRow(row,l.row);if(l.fresh)c.tints(l.row,propTints);c.wear(l.row,p.load,p.q);}
  return r;
 }
 protected things(p:Performer,tool:Tools){
  if(p.toolR)this.hold(p,p.toolR,tool.R,'R');if(p.toolL)this.hold(p,p.toolL,tool.L,'L');
  if(p.beside)p.beside.forEach((b,i)=>{const s=Math.sin(b.turn),c=Math.cos(b.turn),m=_m;m[0]=c;m[1]=0;m[2]=-s;m[3]=s;m[4]=0;m[5]=c;m[6]=0;m[7]=1;m[8]=0;m[9]=b.x;m[10]=.05;m[11]=b.z;this.hold(p,b.held,m,i?'L':'R');});
  if(p.props)p.props.forEach((a,i)=>{if(a.show&&!(p.phase>=a.show[0]&&p.phase<a.show[1]))return;
   const m=_m;if(a.on==='bow')m.set(tool.L);else if(a.on==='nock'){const A=tool.R,B=tool.L,d=[B[9]-A[9],B[10]-A[10],B[11]-A[11]],l=Math.hypot(d[0],d[1],d[2])||1,h=Math.hypot(d[0],d[2])||1;m[3]=d[0]/l;m[4]=d[1]/l;m[5]=d[2]/l;m[0]=d[2]/h;m[1]=0;m[2]=-d[0]/h;m[6]=m[1]*m[5]-m[2]*m[4];m[7]=m[2]*m[3]-m[0]*m[5];m[8]=m[0]*m[4]-m[1]*m[3];m[9]=A[9];m[10]=A[10];m[11]=A[11];}else if(a.on==='toolR'||a.on==='toolL')m.set(a.on==='toolR'?tool.R:tool.L);else{m.fill(0);m[0]=m[4]=m[8]=1;if(a.on==='R'||a.on==='L'){const t=a.on==='R'?tool.R:tool.L;m.set(t);if(a.id==='spindle'||a.id==='rope'||a.id==='armBasket'||a.id==='seedCloth'||a.id==='pestle'){m.fill(0);m[0]=m[4]=m[8]=1;m[9]=t[9];m[10]=t[10];m[11]=t[11];}}
     else if(a.on==='LR'){const R=tool.R,L=tool.L,dx=L[9]-R[9],dz=L[11]-R[11],dy=L[10]-R[10],l=Math.hypot(dx,dz)||1;if(a.id!=='pestle'&&l>.05){const cx=dx/l,sz=dz/l,h=Math.hypot(l,dy);// across the hands, tilted with them
       m[0]=dx/h;m[1]=dy/h;m[2]=dz/h;m[3]=-cx*dy/h;m[4]=l/h;m[5]=-sz*dy/h;m[6]=m[1]*m[5]-m[2]*m[4];m[7]=m[2]*m[3]-m[0]*m[5];m[8]=m[0]*m[4]-m[1]*m[3];}m[9]=(R[9]+L[9])/2;m[10]=(R[10]+L[10])/2;m[11]=(R[11]+L[11])/2;}
     else if(a.at){const k=this.reach;m[9]=a.at[0]*k;m[10]=a.at[1]*k;m[11]=a.at[2]*k;}}
   if(a.off){m[9]+=a.off[0];m[10]+=a.off[1];m[11]+=a.off[2];}
   const sp=a.spin?a.spin*p.phase*Math.PI*2:0;if(sp||a.rot)turn(m,a.rot??[0,0,0],sp);
   const n=this.prop(p.id+'~'+i,a.id,m,p);if(a.on==='bow'&&n>=0)this.string(n,m,p.phase>.1&&p.phase<.635?tool.R:null);});
 }
 /** A thing with its own row: its matrix is the first joint. */
 private prop(key:string,id:string,m:M12,p:Performer):number{
  let n=this.propRow.get(key);if(n===undefined){n=-1-this.propRow.size;this.propRow.set(key,n);}const {row,fresh}=this.crowd.row(n),o=this.crowd.skinAt(row),A=this.crowd.poseArray;
  A[o]=m[0];A[o+1]=m[3];A[o+2]=m[6];A[o+3]=m[9];A[o+4]=m[1];A[o+5]=m[4];A[o+6]=m[7];A[o+7]=m[10];A[o+8]=m[2];A[o+9]=m[5];A[o+10]=m[8];A[o+11]=m[11];
  this.crowd.place(row,p.x,p.y,p.z,p.yaw,p.scale[0]*UNIT,p.scale[1]*UNIT,p.scale[2]*UNIT,0);if(fresh)this.crowd.tints(row,propTints);this.crowd.wear(row,'prop:'+id,Math.max(this.coarse,p.q) as Q);return row;
 }
 /** The middle of the string: in the drawing hand, or back at rest. */
 private string(row:number,m:M12,hand:M12|null){const o=this.crowd.skinAt(row)+12,A=this.crowd.poseArray,r=this.crowd.skinAt(row);A.copyWithin(o,r,r+12);if(!hand)return;const y=0,z=-.125;for(let k=0;k<3;k++)A[o+k*4+3]=hand[9+k]-(A[o+k*4+1]*y+A[o+k*4+2]*z);void m;}
 private hold(p:Performer,h:Held,t:M12,side:'L'|'R'){
  if(!h.make&&Object.hasOwn(PROPS,h.id)){_m.set(t);this.prop(p.id+'~'+side,h.id,_m,p);return;}
  const b=conditionBucket(h.condition),lod=(p.q===0?0:p.q===1?1:2) as 0|1|2,far=lod===2,key=h.make?h.make.key+(far?'|f':''):heldKey(h.id,h.skin??undefined,h.era,h.shieldKind)+'|'+b+(far?'|f':'|'+lod);let e=this.items.get(key);
  if(!e){let g:THREE.BufferGeometry|null=null;if(h.make)g=h.make.geometry();else{const m=heldItemMesh(h.id,{skin:h.skin,era:h.era,lod,shieldKind:h.shieldKind,condition:CONDITION_BUCKET_MID[b]});g=m?meshGeometry(m):null;}if(!g)return;
   const mesh=new THREE.InstancedMesh(g,itemMaterial(),16);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.receiveShadow=true;mesh.name='people-held:'+key;this.root.add(mesh);e={mesh,n:0,used:this.frame,tris:(g.index?g.index.count:g.attributes.position.count)/3};this.items.set(key,e);}
  if(e.n>=e.mesh.instanceMatrix.count){const m=new THREE.InstancedMesh(e.mesh.geometry,e.mesh.material,e.mesh.instanceMatrix.count*2);(m.instanceMatrix.array as Float32Array).set(e.mesh.instanceMatrix.array as Float32Array);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;m.name=e.mesh.name;this.root.remove(e.mesh);e.mesh.dispose();this.root.add(m);e.mesh=m;}
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),S=p.scale,o=_i.elements;
  for(let k=0;k<4;k++){const u=t[k*3]*S[0],v=t[k*3+1]*S[1],w=t[k*3+2]*S[2],K=k===3?UNIT:1;o[k*4]=(c*u+s*w)*K;o[k*4+1]=v*K;o[k*4+2]=(-s*u+c*w)*K;o[k*4+3]=k===3?1:0;}
  o[12]+=p.x;o[13]+=p.y;o[14]+=p.z;e.mesh.instanceMatrix.array.set(o,e.n*16);e.n++;e.used=this.frame;
 }
 end(shadows:boolean){
  this.crowd.end(shadows);let draws=0,tris=0;
  for(const [k,b] of this.items){b.mesh.count=b.n;b.mesh.visible=b.n>0;b.mesh.castShadow=shadows&&!k.endsWith('|f');if(b.n){b.mesh.instanceMatrix.clearUpdateRanges();b.mesh.instanceMatrix.addUpdateRange(0,b.n*16);b.mesh.instanceMatrix.needsUpdate=true;draws++;tris+=b.n*b.tris;}else if(this.frame-b.used>900){this.root.remove(b.mesh);b.mesh.geometry.dispose();b.mesh.dispose();this.items.delete(k);}}
  if(this.frame%600===0&&this.solved.size>3000)this.solved.clear();
  const s=this.crowd.stats;return {draws:s.draws+draws,triangles:s.triangles+tris,pieces:s.pieces+this.items.size};
 }
 dispose(){this.crowd.dispose();for(const b of this.items.values()){b.mesh.geometry.dispose();b.mesh.dispose();}this.items.clear();this.root.removeFromParent();}
}
function turn(m:M12,r:V3,spin:number){const a=Math.cos(r[0]),b=Math.sin(r[0]),c=Math.cos(r[1]+spin),d=Math.sin(r[1]+spin),e=Math.cos(r[2]),f=Math.sin(r[2]),q=[c*e+d*b*f,a*f,c*b*f-d*e,d*b*e-c*f,a*e,d*f+c*b*e,a*d,-b,a*c],o=new Float64Array(9);for(let k=0;k<3;k++)for(let i=0;i<3;i++)o[k*3+i]=m[i]*q[k*3]+m[3+i]*q[k*3+1]+m[6+i]*q[k*3+2];m.set(o,0);}
void I12;void _white;void MOTIONS;
