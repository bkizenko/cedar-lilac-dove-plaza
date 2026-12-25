/** The fighting ships one can choose for a battle, each with the crew of its time. The hulls themselves are the ones every people builds (ships/hulls.ts). */
import {boatClass} from '../boatClasses';
export const SHIP_KINDS=['longCanoe','longship','warGalley','bridgeGalley','engineGalley','castleCog','gunSloop','gunShip','gunBoat','turretShip'] as const;
export type ShipKind=typeof SHIP_KINDS[number];
type Hand='spearman'|'swordsman'|'archer'|'pikeman'|'matchlock'|'flintlock'|'boltRifle';
export type ShipDef={name:string;age:number;until:number;/** share of the crew by arms; the rest take spears or swords */crew:readonly (readonly [Hand,number])[]};
export const SHIPS:Readonly<Record<ShipKind,ShipDef>>=Object.freeze({
 longCanoe:{name:'War canoe',age:0,until:1,crew:[['archer',.4],['spearman',.6]]},
 longship:{name:'Longship',age:2,until:4,crew:[['archer',.3],['swordsman',.4],['spearman',.3]]},
 warGalley:{name:'Ram galley',age:3,until:3,crew:[['archer',.35],['spearman',.65]]},
 bridgeGalley:{name:'Boarding galley',age:3,until:3,crew:[['archer',.15],['swordsman',.85]]},
 engineGalley:{name:'Catapult galley',age:3,until:3,crew:[['archer',.5],['spearman',.5]]},
 castleCog:{name:'Castle cog',age:4,until:5,crew:[['archer',.55],['swordsman',.45]]},
 gunSloop:{name:'Sloop',age:5,until:6,crew:[['matchlock',.4],['swordsman',.6]]},
 gunShip:{name:'Ship of the line',age:5,until:6,crew:[['matchlock',.45],['swordsman',.55]]},
 gunBoat:{name:'Gunboat',age:7,until:9,crew:[['boltRifle',1]]},
 turretShip:{name:'Turret ship',age:7,until:9,crew:[['boltRifle',1]]},
});
export const isShipKind=(k:unknown):k is ShipKind=>typeof k==='string'&&Object.hasOwn(SHIPS,k);
export const shipSeats=(k:ShipKind)=>boatClass({planId:k}).seats;
/** Who stands at which arms, for one full crew; the last takes the helm. */
export function shipHands(k:ShipKind):Hand[]{const n=shipSeats(k),out:Hand[]=[];for(const [h,share] of SHIPS[k].crew)for(let i=0,c=Math.round(n*share);i<c&&out.length<n;i++)out.push(h);while(out.length<n)out.push(SHIPS[k].crew.at(-1)![0]);return out;}
export const mostShips=12;
