/** ANIMALS ON STAGE (animals v3): any number of beasts from shared bodies, one draw for each kind, sex and level of detail. */
import type {QuadId} from '../animalSpecs';
import {QUADS} from '../animalSpecs';
import {HumanCrowd} from '../human/crowd';
import type {Q} from '../human/mesh';
import {BEAST_TINTS,beastMaterials} from './coat';
import {BEAST_JOINTS,anatomy,mixBeast,newBeastPose,solveBeast,type BeastPose} from './frame';
import {moveBeast,type BeastGait} from './move';
import {beastMesh} from './shape';

export type Beast={id:number;species:QuadId;sex:'m'|'f';horns:boolean;x:number;y:number;z:number;yaw:number;/** multiple of the measured grown size */size:number;age:number;q:Q;gait:BeastGait;phase:number;/** metres a second at grown size */speed:number;/** seconds */t:number;seed:number;tint:readonly [number,number,number];/** 0..1 */winter:number;/** 0..1 fawn's spots, -1..0 piglet's stripes */spots:number;/** second colour of a kept animal's coat, and how much of it (0..1) */patch?:[string,number]|null;pitch?:number;roll?:number;/** keep the last pose */hold?:boolean};
type Mem={gait:BeastGait;from:BeastPose;now:BeastPose;blend:number;key:string;seen:number;last:number};
const _p=newBeastPose();
export class BeastStage{
 readonly crowd=new HumanCrowd(64,{joints:BEAST_JOINTS,mesh:beastMesh,materials:beastMaterials as never,tints:BEAST_TINTS,name:'beasts'});private mem=new Map<number,Mem>();private frame=0;
 get root(){return this.crowd.root;}
 begin(){this.frame++;this.crowd.begin();if(this.frame%600===0)for(const [k,m] of this.mem)if(this.frame-m.seen>500)this.mem.delete(k);}
 beast(b:Beast,seconds=0):number{
  const c=this.crowd,{row,fresh}=c.row(b.id),A=anatomy(QUADS[b.species]);let m=this.mem.get(b.id);if(!m){m={gait:b.gait,from:newBeastPose(),now:newBeastPose(),blend:1,key:'',seen:0,last:0};this.mem.set(b.id,m);}m.seen=this.frame;
  if(!b.hold||fresh){
   if(m.gait!==b.gait){m.gait=b.gait;mixBeast(m.from,m.now,m.now,0);m.blend=0;}
   // lying down and getting up take their time; a change of pace is quick
   if(m.blend<1)m.blend=seconds>0?Math.min(1,m.blend+seconds/(b.gait==='lie'?1.6:b.gait==='graze'||b.gait==='drink'?.9:b.gait==='dead'?.7:.35)):1;
   moveBeast(_p,A,b.gait,b.phase,b.speed,b.t,b.seed);if(m.blend<1){const t=m.blend*m.blend*(3-2*m.blend);mixBeast(m.now,m.from,_p,t);}else mixBeast(m.now,_p,_p,0);
   if(b.gait==='dead'){const w=Math.max(...A.spec.T.map(q=>q[3])),k=m.blend;m.now.roll=(b.seed%2<1?1:-1)*1.5*k;m.now.y=-(A.y0-w*1.02)*k;for(let i=0;i<4;i++){const l=A.legs[i],s=Math.sign(m.now.roll||1),o=i*5;m.now.leg[o]=(-s*(A.y0*.82)-l.foot[0]*(1-.3))*k;m.now.leg[o+1]=(w*(.55+.6*(l.sd===s?-.5:.5)))*k;}}
   if(b.pitch)m.now.pitch+=b.pitch;if(b.roll)m.now.roll+=b.roll;solveBeast(A,m.now,b.age,c.poseArray,c.skinAt(row));if(b.pitch)m.now.pitch-=b.pitch;if(b.roll)m.now.roll-=b.roll;
  }
  const key=b.tint.join()+b.winter.toFixed(2)+b.spots.toFixed(1)+(b.patch?.join()??'');if(m.key!==key||fresh){m.key=key;const t=new Uint8Array(BEAST_TINTS*4),s=(v:number)=>Math.max(0,Math.min(255,Math.round(255*Math.pow(Math.max(0,v)/2,1/2.2)))),n=b.patch?parseInt(b.patch[0].slice(1),16):0;t.set([s(b.tint[0]),s(b.tint[1]),s(b.tint[2]),Math.round(b.winter*255),n>>16,n>>8&255,n&255,Math.round((b.patch?.[1]??0)*255),0,(b.seed*37)%256,0,Math.round((b.spots*.5+.5)*255)]);c.tints(row,t);}
  c.place(row,b.x,b.y,b.z,b.yaw,b.size,b.size,b.size,0);c.wear(row,`${b.species}|${b.sex}|${b.horns?'h':'n'}`,b.q);return row;
 }
 end(shadows:boolean){this.crowd.end(shadows);return this.crowd.stats;}
 dispose(){this.crowd.dispose();}
}
