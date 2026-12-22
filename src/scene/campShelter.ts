import {beam,fitToFootprint,part,range,seededRandom,type BuildingSpec,type Part} from './buildingParts';
import type {FamilyContext} from './buildingHelpers';

/** Lashed pole shelter. The bed is set back from the weather end. Both slopes
 * come to ground and the crossing poles stand proud of the ridge. No masonry,
 * milled boards, ceramic stores, windows or heraldry in the founding camp. */
export function campShelter(ctx:FamilyContext,variantKey:string):BuildingSpec{
 const {footprint,climate}=ctx,r=seededRandom(ctx.seed);
 const half=footprint.w*range(r,.37,.425),end=footprint.d*.36;
 const height=(climate==='cold'?2.85:climate==='arid'?2.25:2.55)+range(r,-.14,.14);
 const cover=climate==='wet'?'straw':'thatch';
 const parts:Part[]=[
  part('box','mud',[half*1.93,.09,end*2],[0,0,0]),
  part('prism',cover,[2*half,height,end*2],[0,.035,0]),
  // The opening narrows with the ridge. An unrolled sleeping mat lies inside.
  {...part('box','recess',[1.29,1.53,.055],[0,.07,end]),taper:[.62,1]},
  part('box','straw',[1.16,.055,.53],[0,.055,end+.20],1),
  beam('woodDark',[0,height,-end-.25],[0,height,end+.43],.14,2)
 ];
 const frames=climate==='cold'?4:3;
 for(const side of [-1,1]){
  for(let j=0;j<frames;j++){
   const z=-end+(end*2)*j/(frames-1);
   const over=j===0||j===frames-1?.105:.03;
   parts.push(beam('trunk',[side*(half+.045),0,z],[-side*half*over,height*(1+over),z],j===0||j===frames-1?.115:.085,1));
  }
  // Lash the thatch to the spars, then tuck loose bundles into the windward edge.
  for(const t of [.3,.63]){
   const x=side*(half*(1-t)+.06),y=height*t+.02;
   parts.push(beam('woodMid',[x,y,-end-.08],[x,y,end+.08],.065,0));
  }
  for(let i=0;i<10;i++){
   const z=end*((i+.5)/5-1),len=range(r,.18,.38);
   parts.push(beam(i%3===0?'straw':cover,[side*(half+.07),0,z],[side*(half*(1-len)+.035),height*len,z],range(r,.12,.2),0));
  }
  // Splayed posts and threshold distinguish the front from the closed weather end.
  parts.push(beam('woodDark',[side*.69,0,end+.05],[side*.41,1.64,end+.05],.083,1));
 }
 for(const z of [-end,end])for(const h of [-.055,.02,.095])
  parts.push(part('box','straw',[.35,.05,.21],[0,height+h,z],0));
 parts.push(beam('woodMid',[-.54,1.53,end+.07],[.54,1.53,end+.07],.09,1));
 return fitToFootprint({family:'roundhouse',variantKey,parts,footprint,entry:{x:0,z:end,width:1.12},
  notes:{reference:'Camp shelter of crossed poles, tied thatch and reed bedding'},tex:{era:0,wear:.32}});
}
