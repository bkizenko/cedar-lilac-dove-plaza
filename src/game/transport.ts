import {bridgeWorkApproach} from './bridgeWorkApproach';
import {mayRiseAbove} from './dryGround';
import type {Game} from './sim';
import type {Building,Unit} from './types';

/** kind/piers: span technique (bridgeSpans.ts); absent on beam bridges and old saves. piers are distances from bank A. */
export type BridgeSpan={ax:number;az:number;bx:number;bz:number;kind?:'beam'|'trestle'|'arch'|'truss'|'suspension';piers?:number[]};
export const BRIDGE_WIDTH=5.2;
export const MAX_BRIDGE_SPAN=28;
/** Largest step from a bank onto the deck; walking and routing both refuse a 2.45 m ledge. */
export const MAX_DECK_STEP=2;
/** A deck that must clear water far above a bank leaves a ledge nobody can climb. */
export function bridgeDeckStepOk(g:Game,s:BridgeSpan){const top=bridgeDeckTop(g,s);return top-g.height(s.ax,s.az)<=MAX_DECK_STEP&&top-g.height(s.bx,s.bz)<=MAX_DECK_STEP;}

/** Points looked at by planBridge, so that a long search can be spread over several steps (crossings.ts). */
export const bridgeSurvey={points:0};
/** Short timber crossings need two gentle dry banks, not an ocean-spanning road. */
export function planBridge(g:Game,x:number,z:number,opts?:{maxSpan?:number;accept?:(s:BridgeSpan)=>boolean}):BridgeSpan|null {
  const maxSpan=opts?.maxSpan??MAX_BRIDGE_SPAN;
  if(g.height(x,z)>g.waterAt(x,z)+.12)return null;
  let best:BridgeSpan|null=null,bestLength=Infinity;
  const mayBeBank=mayRiseAbove(g,.55);let sites:Building[]|null=null; // buildings near enough to matter, looked up once
  for(let i=0;i<16;i++){
    const a=i*Math.PI/16,dx=Math.sin(a),dz=Math.cos(a);
    const bank=(sign:number,reach:number)=>{
      for(let r=2;r<=reach;r+=.5){
        const px=x+sign*dx*r,pz=z+sign*dz*r;
        if(!mayBeBank(px,pz))continue;
        bridgeSurvey.points++;
        if(g.height(px,pz)<=g.waterAt(px,pz)+.55)continue;
        // Dry frontage across the entire deck, plus room to walk off the end.
        let clear=true;
        for(const along of [0,1.5])for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2]){
          const sx=px+sign*dx*along+dz*side,sz=pz+sign*dz*along-dx*side;
          const h=g.height(sx,sz);
          if(h<=g.waterAt(sx,sz)+.28||Math.abs(h-g.height(px,pz))>1.5||
            (sites??=g.state.buildings.filter(b=>b.hp>0&&Math.abs(x-b.x)<b.w*.4+maxSpan/2+6&&Math.abs(z-b.z)<b.d*.4+maxSpan/2+6)).some(b=>Math.abs(sx-b.x)<b.w*.4+.6&&Math.abs(sz-b.z)<b.d*.4+.6)){clear=false;break;}
        }
        if(clear)return {x:px,z:pz,r};
      }
      return null;
    };
    // One shore missing, or both together no shorter than the best crossing so far: nothing further to survey on this line.
    const left=bank(-1,Math.min(maxSpan/2,bestLength));if(!left)continue;
    const right=bank(1,Math.min(maxSpan/2,bestLength-left.r+1e-6));if(!right)continue;
    const length=Math.hypot(right.x-left.x,right.z-left.z);
    if(length<5||length>maxSpan||length>=bestLength||Math.abs(g.height(left.x,left.z)-g.height(right.x,right.z))>length*.18)continue;
    let water=0,valid=true;
    for(let t=0;t<=length;t+=.5){const px=left.x+(right.x-left.x)*t/length,pz=left.z+(right.z-left.z)*t/length,h=g.height(px,pz);
      if(h<g.waterAt(px,pz)-3.5||h>Math.max(g.height(left.x,left.z),g.height(right.x,right.z))+1){valid=false;break;}
      if(h<g.waterAt(px,pz)+.12)water++;
    }
    const candidate={ax:left.x,az:left.z,bx:right.x,bz:right.z};
    if(valid&&water>=4&&!bridgeDeckBlocked(g,candidate)&&bridgeDeckStepOk(g,candidate)&&(!opts?.accept||opts.accept(candidate))){best=candidate;bestLength=length;}
  }
  return best;
}

export function onBridge(span:BridgeSpan,x:number,z:number,margin=0){
  const dx=span.bx-span.ax,dz=span.bz-span.az,px=x-span.ax,pz=z-span.az;
  // Walk/raster queries are usually hundreds of metres from every bridge.
  // Reject only outside a deliberately wider axis envelope than the deck
  // (including custom margins); retain the identical projection at its edges.
  const pad=BRIDGE_WIDTH+2*Math.abs(margin);
  if(Math.abs(px)>Math.abs(dx)+pad||Math.abs(pz)>Math.abs(dz)+pad)return false;
  const length=Math.hypot(dx,dz);
  const along=(px*dx+pz*dz)/length;
  const across=Math.abs(px*dz-pz*dx)/length;
  return along>=-margin&&along<=length+margin&&across<=BRIDGE_WIDTH/2-margin;
}
/** Freeboard of the deck over the highest water under it (renderer and sim share this). */
export const BRIDGE_FREEBOARD=.6;
const deckTops=new WeakMap<BridgeSpan,{key:string;top:number}>();
/** Highest water surface under the deck (centre and both edges) plus freeboard. Owned local water
 * (worldgen 21) can sit well above the sea-level water read at a dry bank, so the deck clears the
 * river itself, not the bank's water reading. Cached per span and water level. */
export function bridgeDeckTop(g:Game,span:BridgeSpan){
  const w=g.world,key=`${w.waterY}|${w.seaTideY??0}|${w.baseWaterY}`,old=deckTops.get(span);if(old&&old.key===key)return old.top;
  const dx=span.bx-span.ax,dz=span.bz-span.az,len=Math.hypot(dx,dz)||1;let water=-Infinity;
  for(let t=0;t<=len;t+=.5)for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2])water=Math.max(water,g.waterAt(span.ax+dx*t/len+dz*side/len,span.az+dz*t/len-dx*side/len));
  const top=water+BRIDGE_FREEBOARD;deckTops.set(span,{key,top});return top;
}
export function bridgeHeight(g:Game,span:BridgeSpan,x:number,z:number){
  const dx=span.bx-span.ax,dz=span.bz-span.az;
  const t=Math.max(0,Math.min(1,((x-span.ax)*dx+(z-span.az)*dz)/(dx*dx+dz*dz)));
  return Math.max(g.height(span.ax,span.az)*(1-t)+g.height(span.bx,span.bz)*t+.18,bridgeDeckTop(g,span));
}
export function bridgeApproach(g:Game,u:Unit,b:Building){return bridgeWorkApproach(g,u,b);}

/** Survey the full deck, including islands between otherwise clear banks. */
function bridgeDeckBlocked(g:Game,s:BridgeSpan){
 const dx=s.bx-s.ax,dz=s.bz-s.az,len=Math.hypot(dx,dz);
 for(let t=0;t<=len;t+=.5)for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2]){
  const x=s.ax+dx*t/len+dz*side/len,z=s.az+dz*t/len-dx*side/len;
  if(g.state.buildings.some(b=>b.hp>0&&Math.abs(x-b.x)<b.w*.4+.6&&Math.abs(z-b.z)<b.d*.4+.6))return true;
 }
 return false;
}

/** Validate a player-drawn crossing without silently moving either bank. */
export function validBridgeSpan(g:Game,s:BridgeSpan,maxSpan=MAX_BRIDGE_SPAN){
 if(![s.ax,s.az,s.bx,s.bz].every(Number.isFinite))return false;
 const dx=s.bx-s.ax,dz=s.bz-s.az,len=Math.hypot(dx,dz);
 if(len<5||len>maxSpan)return false;
 const a=g.height(s.ax,s.az),b=g.height(s.bx,s.bz);
 // Each bank is judged against its own water, as planBridge does: owned rivers sit above a dry bank's
 // reading, and the deck clears them (bridgeDeckTop) as long as the step up stays climbable.
 if(a<=g.waterAt(s.ax,s.az)+.55||b<=g.waterAt(s.bx,s.bz)+.55||Math.abs(a-b)>len*.18)return false;
 let water=0;
 for(let t=-1.5;t<=len+1.5;t+=.5){
  for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2]){
   const x=s.ax+dx*t/len+dz*side/len,z=s.az+dz*t/len-dx*side/len,h=g.height(x,z);
   // No hump under the deck; behind each bank, the same 1.5 m frontage rule planBridge uses.
   if(h<g.waterAt(x,z)-3.5||(t>=0&&t<=len?h>Math.max(a,b)+1:Math.abs(h-(t<0?a:b))>1.5))return false;
   if((t<=0||t>=len)&&h<=g.waterAt(x,z)+.28)return false;
   if(g.state.buildings.some(site=>site.hp>0&&Math.abs(x-site.x)<site.w*.4+.6&&Math.abs(z-site.z)<site.d*.4+.6))return false;
   if(side===0&&t>=0&&t<=len&&h<g.waterAt(x,z)+.12)water++;
  }
 }
 return water>=4&&bridgeDeckStepOk(g,s);
}
export function bridgeCostScale(span?:BridgeSpan){return span?Math.max(1,Math.hypot(span.bx-span.ax,span.bz-span.az)/16):1;}
