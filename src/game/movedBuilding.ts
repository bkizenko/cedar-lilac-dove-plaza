/** A building that is enlarged gets a new middle. What is kept in it, and the seed plot that belongs to it, are written down with the old one: a warehouse made wider cost a people all its armour when the save was next opened. */
import type {GameState} from './types';
type Spot={x:number;z:number;y?:number};
export function followBuildings(s:GameState,only?:number){
 if(!Array.isArray(s.buildings))return;const o=s as unknown as {armor?:{assets?:{holder?:Spot&{kind?:string;buildingId?:number}}[]};farmToolCargo?:{tools?:{holder?:Spot&{kind?:string;buildingId?:number}}[]}};let by:Map<number,Spot>|undefined;
 const go=(h:Spot|undefined|null,id:unknown)=>{if(!h||typeof id!=='number'||only!==undefined&&id!==only)return;by??=new Map(s.buildings.filter(b=>b&&b.hp>0).map(b=>[b.id,b]));const b=by.get(id);if(b&&(b.x!==h.x||b.z!==h.z)&&Math.hypot(b.x-h.x,b.z-h.z)<30){h.x=b.x;h.z=b.z;if(h.y!==undefined&&b.y!==undefined)h.y=b.y;}};
 for(const list of [o.armor?.assets,o.farmToolCargo?.tools])if(Array.isArray(list))for(const a of list)if(a?.holder?.kind==='cache')go(a.holder,a.holder.buildingId);
 if(Array.isArray(s.tribes))for(const t of s.tribes){const c=t as unknown as {cropTrial?:{anchor?:Spot&{kind?:string;id?:number}};inheritedCropTrials?:{anchor?:Spot&{kind?:string;id?:number}}[]};for(const q of [c?.cropTrial,...(Array.isArray(c?.inheritedCropTrials)?c.inheritedCropTrials:[])])if(q?.anchor?.kind==='building')go(q.anchor,q.anchor.id);}
}
