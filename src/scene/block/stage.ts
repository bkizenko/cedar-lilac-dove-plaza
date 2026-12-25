/** ONE BLOCK PERSON ON STAGE: the poses, tools and things of ../human/stage on the blocks of the shared rig. */
import * as THREE from 'three';
import {HumanStage,UNIT,type Performer,type Tools} from '../human/stage';
import {arrowShape} from '../arrowShape';
import type {Solved} from '../human/skeleton';
import {BlockCrowd} from './parts';
import {solveBlock} from './frame';
/** arrows in shields and bodies, all together */const STUCK=300;
const _p=new THREE.Vector3(),_d=new THREE.Vector3(),_z=new THREE.Vector3(0,0,1),_one=new THREE.Vector3(1,1,1),_q=new THREE.Quaternion(),_m=new THREE.Matrix4();
export class BlockStage extends HumanStage{
 readonly blocks=new BlockCrowd();private arrows:THREE.InstancedMesh|null=null;private stuck=0;
 constructor(){super(true);this.coarse=2;this.root.name='block-stage';this.root.add(this.blocks.root);this.reach=.86;}
 override begin(){super.begin();this.blocks.begin();this.stuck=0;}
 protected override body(p:Performer):Solved|null{
  const c=this.blocks,{row,fresh}=c.row(p.id),S=p.scale;let tool=this.solved.get(p.id);
  if(!p.hold||fresh||!tool){const s=solveBlock(p.pose,p.cls??'adult',c.rows,c.skinAt(row),p.female);if(!tool){tool={R:new Float64Array(12),L:new Float64Array(12)};this.solved.set(p.id,tool);}tool.R.set(s.toolR);tool.L.set(s.toolL);for(let i=9;i<12;i++){tool.R[i]/=UNIT;tool.L[i]/=UNIT;}if(p.slide)for(let i=0;i<3;i++)tool.R[9+i]+=tool.R[3+i]*p.slide;}
  c.place(row,p.x,p.y,p.z,p.yaw,S[0],S[1],S[2],p.light??1);for(const b of p.blocks??[])if(b.epoch===c.epoch)c.wear(row,b);return null;
 }
 protected override things(p:Performer,tool:Tools){super.things(p,tool);if(p.sticks?.length)this.stick(p,tool);}
 /** Arrows go with the shield or the body they hit. */
 private stick(p:Performer,tool:Tools){
  const mesh=this.arrows??=(()=>{const m=new THREE.InstancedMesh(arrowShape(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),STUCK);m.frustumCulled=false;m.name='stuck-arrows';m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(m);return m;})();
  const c=this.blocks,o0=c.skinAt(c.row(p.id).row),A=c.rows,S=p.scale,sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
  for(const a of p.sticks!){if(this.stuck>=STUCK)return;const [x,y,z]=a.at,[i,j,k]=a.dir;let X:number,Y:number,Z:number,I:number,J:number,K:number;
   if(a.joint<0){const m=tool.L;X=(m[0]*x+m[3]*y+m[6]*z+m[9])*UNIT;Y=(m[1]*x+m[4]*y+m[7]*z+m[10])*UNIT;Z=(m[2]*x+m[5]*y+m[8]*z+m[11])*UNIT;I=m[0]*i+m[3]*j+m[6]*k;J=m[1]*i+m[4]*j+m[7]*k;K=m[2]*i+m[5]*j+m[8]*k;}
   else{const o=o0+a.joint*12;X=A[o]*x+A[o+1]*y+A[o+2]*z+A[o+3];Y=A[o+4]*x+A[o+5]*y+A[o+6]*z+A[o+7];Z=A[o+8]*x+A[o+9]*y+A[o+10]*z+A[o+11];I=A[o]*i+A[o+1]*j+A[o+2]*k;J=A[o+4]*i+A[o+5]*j+A[o+6]*k;K=A[o+8]*i+A[o+9]*j+A[o+10]*k;}
   X*=S[0];Y*=S[1];Z*=S[2];const wx=cs*I+sn*K,wz=-sn*I+cs*K;_d.set(wx,J,wz).normalize();
   _p.set(p.x+cs*X+sn*Z,p.y+Y,p.z-sn*X+cs*Z).addScaledVector(_d,-.3);_q.setFromUnitVectors(_z,_d);mesh.setMatrixAt(this.stuck++,_m.compose(_p,_q,_one));}
 }
 override end(shadows:boolean){const a=super.end(shadows);if(this.arrows){const m=this.arrows;m.count=this.stuck;m.visible=this.stuck>0;if(this.stuck){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,this.stuck*16);m.instanceMatrix.needsUpdate=true;a.draws++;a.triangles+=this.stuck*18;}}this.blocks.end(shadows);const b=this.blocks.stats;return {draws:a.draws+b.draws,triangles:a.triangles+b.triangles,pieces:a.pieces+b.parts};}
 override dispose(){this.blocks.dispose();this.arrows?.geometry.dispose();(this.arrows?.material as THREE.Material|undefined)?.dispose();this.arrows?.dispose();super.dispose();}
}
