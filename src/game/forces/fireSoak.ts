/** FIRE2 soak: how wet a building is (0..1). A leaf module (no game imports) so fire.ts can read it without an import cycle with fireStrategy.ts.
 *  Absent state.fires.strategy = nothing is ever soaked and every function here is the identity, so a plain D1 fire is unchanged. */
export const STRATEGY_RULES=Object.freeze({
 /** metres of water-to-building edge a chain can span; rays cast around the building, step between probes */chainReach:90,rays:16,rayStep:2,
 /** one person per this many metres of line (+1); crew bounds */spacing:2.4,minCrew:5,maxCrew:24,
 /** idle workers within this many metres are called */callReach:140,/** people standing this near a fire see it and help unasked */seeReach:100,/** stand-off from the wall, and how near a slot counts as in place */standOff:1.5,posTol:5,
 /** soak gained per fire check at a fully manned chain; neighbours within neighbourMetres get this share; douse once soaked to douseSoak */effort:.2,neighbourShare:.4,neighbourMetres:12,douseSoak:.9,
 /** rain soak per check at full wet; slow dry-out per check (faster when dry) */rainSoak:.14,decay:.03,
 /** a full soak cuts the burn rate by burnCut and a neighbour's chance to catch by spreadCut */burnCut:.8,spreadCut:.85,
 /** a society with no water in reach clears a neighbour once the fire has reached this progress */clearFrom:.3,
 /** one carried bucket: soak added when poured, litres drawn from a cistern, how near counts as at the water or the wall, seconds between carrier checks */pour:.12,bucketLitres:20,arrive:3,carrySeconds:.5,
 maxChains:12,maxSoak:256,
});
export type Soak=Record<string,number>;
type SoakHolder={strategy?:1;soak?:Soak};
export const soakOf=(f:SoakHolder|undefined,id:number):number=>f?.strategy===1?f.soak?.[id]??0:0;
export function addSoak(f:SoakHolder,id:number,v:number):void{if(f.strategy!==1||!(v>0))return;const s=(f.soak??={});s[id]=Math.min(1,(s[id]??0)+v);}
/** Multiplier on a burn rate for a soaked building (1 = dry). */
export const burnFactor=(f:SoakHolder|undefined,id:number)=>1-STRATEGY_RULES.burnCut*soakOf(f,id);
/** Multiplier on the chance a neighbour catches or a workplace ignites (1 = dry). */
export const catchFactor=(f:SoakHolder|undefined,id:number)=>1-STRATEGY_RULES.spreadCut*soakOf(f,id);
