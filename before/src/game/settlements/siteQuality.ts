import type {Game} from '../sim';
import {soilQuality,cropWater} from '../ecology';
import {settlementWaterBank} from '../survivalNeeds';

type Point={x:number;z:number};
type Known=(x:number,z:number)=>boolean;
export const SETTLEMENT_SITE_RULES={waterDistance:75,plotRings:[18,30,42],plotDirections:8,plotHalfSpan:3,plotRelief:1.8,minDryClearance:.6,minOpenPlots:2,fertileSoil:.55} as const;

/** A town needs space beyond its hall footprint. Assess real, surveyed,
 * connected, dry ground at the scale of a small dwelling or field, rather
 * than treating a single high-soil terrain vertex as arable land. */
export function settlementGround(g:Game,site:Point,known:Known){
 const R=SETTLEMENT_SITE_RULES;
 let open=0,fertile=0,potential=0;
 for(const ring of R.plotRings)for(let i=0;i<R.plotDirections;i++){
  const a=i*Math.PI/4,x=site.x+ring*Math.cos(a),z=site.z+ring*Math.sin(a);
  if(!known(x,z)||!g.walkable(x,z)||!g.workBoard.connected(g,site.x,site.z,x,z))continue;
  if(g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-x)<b.w/2+R.plotHalfSpan&&Math.abs(b.z-z)<b.d/2+R.plotHalfSpan))continue;
  let low=Infinity,high=-Infinity,valid=true;
  for(const dx of [-R.plotHalfSpan,0,R.plotHalfSpan])for(const dz of [-R.plotHalfSpan,0,R.plotHalfSpan]){
   const qx=x+dx,qz=z+dz,h=g.height(qx,qz);
   if(!known(qx,qz)||h<g.waterAt(qx,qz)+R.minDryClearance){valid=false;break;}
   low=Math.min(low,h);high=Math.max(high,h);
  }
  if(!valid||high-low>R.plotRelief)continue;
  const soil=soilQuality(g,x,z)*cropWater(g,x,z);
  open++;potential+=soil;if(soil>=R.fertileSoil)fertile++;
 }
 return {open,fertile,potential,usable:open>=R.minOpenPlots};
}

export function settlementWater(g:Game,site:Point,team:number,known:Known){
 return settlementWaterBank(g,site,team,SETTLEMENT_SITE_RULES.waterDistance,known);
}
