/** ONE BLOCK PERSON ON STAGE: the poses, tools and things of ../human/stage on the blocks of the shared rig. */
import {HumanStage,UNIT,type Performer} from '../human/stage';
import type {Solved} from '../human/skeleton';
import {BlockCrowd} from './parts';
import {solveBlock} from './frame';
export class BlockStage extends HumanStage{
 readonly blocks=new BlockCrowd();
 constructor(){super(true);this.coarse=2;this.root.name='block-stage';this.root.add(this.blocks.root);this.reach=.86;}
 override begin(){super.begin();this.blocks.begin();}
 protected override body(p:Performer):Solved|null{
  const c=this.blocks,{row,fresh}=c.row(p.id),S=p.scale;let tool=this.solved.get(p.id);
  if(!p.hold||fresh||!tool){const s=solveBlock(p.pose,p.cls??'adult',c.rows,c.skinAt(row),p.female);if(!tool){tool={R:new Float64Array(12),L:new Float64Array(12)};this.solved.set(p.id,tool);}tool.R.set(s.toolR);tool.L.set(s.toolL);for(let i=9;i<12;i++){tool.R[i]/=UNIT;tool.L[i]/=UNIT;}if(p.slide)for(let i=0;i<3;i++)tool.R[9+i]+=tool.R[3+i]*p.slide;}
  c.place(row,p.x,p.y,p.z,p.yaw,S[0],S[1],S[2],p.light??1);for(const b of p.blocks??[])if(b.epoch===c.epoch)c.wear(row,b);return null;
 }
 override end(shadows:boolean){const a=super.end(shadows);this.blocks.end(shadows);const b=this.blocks.stats;return {draws:a.draws+b.draws,triangles:a.triangles+b.triangles,pieces:a.pieces+b.parts};}
 override dispose(){this.blocks.dispose();super.dispose();}
}
