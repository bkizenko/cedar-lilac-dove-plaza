/** CARTS AND TACK ON STAGE: every cart, sled, pack, saddle and plough of all peoples from the same few shapes as the block people, in a handful of draws.
 *  Reads what the game says stands there; decides nothing. */
import type * as THREE from 'three';
import {BlockCrowd,type BlockSet} from '../block/parts';
import {ard,cargo,cart,reinsOf,worn,CART,type Cargo,type CartKind,type Gear,type Model} from './models';
import type {QuadId} from '../animalSpecs';
const KEYS=(g:Gear)=>`${g.pack===undefined?'':g.pack?g.pack.kind+g.pack.fill:'empty'}|${g.ride??''}|${g.plough?1:0}|${g.yoke?1:0}|${g.cloth??''}|${g.trim??''}`;
export const fillOf=(share:number)=>Math.max(1,Math.min(4,Math.ceil(share*4-.05)));
export class HaulLayer{
 readonly crowd=new BlockCrowd();private sets=new Map<string,BlockSet>();private roll=new Map<string,{x:number;z:number;a:number}>();private ids=new Map<string,number>();private ends=new Map<string,ReturnType<typeof reinsOf>>();
 get root(){return this.crowd.root;}
 begin(){this.crowd.begin();if(this.ids.size>4000){this.ids.clear();this.roll.clear();}}
 private set(key:string,make:()=>Model):BlockSet{let s=this.sets.get(key);if(!s||s.epoch!==this.crowd.epoch){s=this.crowd.set(make().map(q=>this.crowd.part(q.part,q.joint,q.part.col!)));this.sets.set(key,s);}return s;}
 private row(key:string){let n=this.ids.get(key);if(n===undefined){n=this.ids.size+1;this.ids.set(key,n);}return this.crowd.row(n);}
 private joint(o:number,m:ArrayLike<number>){const P=this.crowd.rows;P[o]=m[0];P[o+1]=m[4];P[o+2]=m[8];P[o+3]=m[12];P[o+4]=m[1];P[o+5]=m[5];P[o+6]=m[9];P[o+7]=m[13];P[o+8]=m[2];P[o+9]=m[6];P[o+10]=m[10];P[o+11]=m[14];}
 /** `m`: where it stands and how it is tipped (column-major, as three.js writes it). */
 vehicle(id:string,kind:CartKind,m:THREE.Matrix4,age:number,load?:{kind:Cargo;share:number}|null){
  const e=m.elements,{row}=this.row(id),o=this.crowd.skinAt(row),c=CART[kind];this.joint(o,e);
  if(c.r){let r=this.roll.get(id);if(!r)this.roll.set(id,r={x:e[12],z:e[14],a:0});const d=(e[12]-r.x)*e[8]+(e[14]-r.z)*e[10];if(Math.abs(d)<6)r.a+=d/c.r;r.x=e[12];r.z=e[14];
   // about the axle: up and back, turn, up and forward again
   const s=Math.sin(r.a),k=Math.cos(r.a),y=c.r,z=c.axleZ,b=[1,0,0,0, 0,k,s,0, 0,-s,k,0, 0,y-(k*y-s*z),z-(s*y+k*z),1],t=new Array<number>(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)t[i*4+j]=e[j]*b[i*4]+e[4+j]*b[i*4+1]+e[8+j]*b[i*4+2]+e[12+j]*b[i*4+3];this.joint(o+12,t);}
  this.crowd.place(row,0,0,0,0,1,1,1,1);const a=age<2?0:age>5?6:2;this.crowd.wear(row,this.set(kind+a,()=>cart(kind,a)));
  if(load&&load.share>0){const f=fillOf(load.share);this.crowd.wear(row,this.set(`${kind}~${load.kind}${f}`,()=>cargo(load.kind,f,c.w*.94,c.l*.9,c.deck+.06)));}
 }
 /** Only what lies on a bed that somebody else draws. */
 load(id:string,m:THREE.Matrix4,l:{kind:Cargo;share:number},bed:{w:number;l:number;y:number;z:number}){
  if(!(l.share>0))return;const {row}=this.row(id),f=fillOf(l.share);this.joint(this.crowd.skinAt(row),m.elements);this.crowd.place(row,0,0,0,0,1,1,1,1);
  this.crowd.wear(row,this.set(`bed${bed.w}~${l.kind}${f}`,()=>cargo(l.kind,f,bed.w*.9,bed.l*.86,bed.y+.02).map(q=>({...q,part:{...q.part,pos:[q.part.pos[0],q.part.pos[1],q.part.pos[2]+bed.z] as [number,number,number]}}))));
 }
 /** What an animal wears, on the joints the animal was drawn with: `P` its joint rows, `at` the first number of its own row. */
 tack(id:number,sp:QuadId,g:Gear,P:Float32Array,at:number,x:number,y:number,z:number,yaw:number,size:number){
  const {row}=this.row('t'+id),o=this.crowd.skinAt(row),Z=this.crowd.rows;for(const [j,b] of [[0,1],[1,4],[2,2]] as const)for(let i=0;i<12;i++)Z[o+j*12+i]=P[at+b*12+i];
  if(g.ride){let r=this.ends.get(sp);if(!r)this.ends.set(sp,r=reinsOf(sp));const at=(j:number,p:readonly number[])=>[0,1,2].map(i=>Z[o+j*12+i*4]*p[0]+Z[o+j*12+i*4+1]*p[1]+Z[o+j*12+i*4+2]*p[2]+Z[o+j*12+i*4+3]);
   r.forEach((e,k)=>{const a=at(1,e.bit),b=at(0,e.hand),d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2])||1,q=o+(3+k)*12,n=[0,-d[2]/l,d[1]/l],m=Math.hypot(n[1],n[2])||1;n[1]/=m;n[2]/=m;for(let i=0;i<3;i++){Z[q+i*4]=i===0?1:0;Z[q+i*4+1]=d[i];Z[q+i*4+2]=n[i];Z[q+i*4+3]=a[i];}});}
  this.crowd.place(row,x,y,z,yaw,size,size,size,1);this.crowd.wear(row,this.set(sp+KEYS(g),()=>worn(sp,g)));
 }
 plough(id:number,m:THREE.Matrix4){const {row}=this.row('p'+id),o=this.crowd.skinAt(row);this.joint(o,m.elements);this.crowd.place(row,0,0,0,0,1,1,1,1);this.crowd.wear(row,this.set('ard',()=>ard(.95,1.2,.55)));}
 end(shadows:boolean){this.crowd.end(shadows);return this.crowd.stats;}
 dispose(){this.crowd.dispose();}
}
