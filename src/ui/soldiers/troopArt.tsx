import type {ReactNode} from 'react';
/** One plain picture for each sort of troop. */
const ART={
 spear:<><path d="M5 27 23 9"/><path d="m21 5 6-0 0 6-5 2-3-3z" fill="currentColor"/></>,
 pike:<><path d="M4 28 24 8M4 20 20 4M12 28 28 12"/><path d="m18 2 4 0 0 4M26 10l4 0 0 4M22 6l4 0 0 4"/></>,
 sword:<><path d="M27 4 11 20"/><path d="m27 4-1 5-13 13-3-3L22 6z" fill="currentColor"/><path d="m7 17 8 8M10 22l-6 6"/></>,
 bow:<><path d="M8 4c14 2 20 10 20 20"/><path d="M8 4l20 20" strokeWidth="1.3"/><path d="M4 28 21 11M21 11h-5M21 11v5"/></>,
 gun:<><path d="M3 21 28 9" strokeWidth="3.4"/><path d="M3 21l3 6 6-3-2-6" fill="currentColor"/><path d="M14 17l1 4"/></>,
 machine:<><path d="M6 14h22" strokeWidth="4"/><path d="M6 11v7M14 16l-6 11M14 16l7 11M19 17v5h4v-5"/></>,
 horse:<path d="M9 28c0-7 1-10 4-12l-5 2c-2 1-4-1-3-3l5-7c1-2 3-3 6-3l1-3 3 3c6 2 8 8 8 14v9z" fill="currentColor" stroke="none"/>,
 siege:<><path d="M5 26h22M8 26l7-14 7 14"/><path d="M4 20 26 5"/><circle cx="27" cy="5" r="2.6" fill="currentColor"/></>,
 ram:<><path d="M4 13 16 6l12 7M7 12v13M25 12v13"/><path d="M3 19h22" strokeWidth="3.6"/><path d="M24 16h5v6h-5z" fill="currentColor"/></>,
 cannon:<><path d="M8 17 28 9" strokeWidth="6"/><circle cx="11" cy="22" r="6"/><circle cx="11" cy="22" r="1.4" fill="currentColor"/><path d="M15 25l-0 0M6 24l-4 4"/></>,
 galley:<><path d="M2 19h25l3-2-4 7H7z" fill="currentColor"/><path d="M9 24l-3 5M14 24l-2 5M19 24l-1 5M14 19V5"/><path d="M8 7h12v7H8z"/></>,
 bridge:<><path d="M2 19h25l3-2-4 7H7z" fill="currentColor"/><path d="M9 24l-3 5M14 24l-2 5M19 24l-1 5"/><path d="M20 18V5M20 7 30 14" strokeWidth="3"/></>,
 engine:<><path d="M2 19h25l3-2-4 7H7z" fill="currentColor"/><path d="M9 24l-3 5M14 24l-2 5M19 24l-1 5M10 18l5-7 5 7M9 14 24 6"/><circle cx="25" cy="5" r="2.2" fill="currentColor"/></>,
 cog:<><path d="M4 14h5v4h12v-4h6v5l-4 7H9z" fill="currentColor"/><path d="M15 17V3M9 5h13l-1 8H10z"/></>,
 longship:<><path d="M3 12c0 6 3 9 7 11h12c4-2 7-5 7-11" fill="currentColor"/><path d="M16 21V4M9 6h14v9H9z"/></>,
 line:<><path d="M3 17h26l-4 9H7z" fill="currentColor"/><path d="M9 17V5M16 17V2M23 17V6M5 8h8M11 5h10M12 11h8M20 9h7"/></>,
 sloop:<><path d="M4 19h24l-4 7H8z" fill="currentColor"/><path d="M15 19V3M15 4 26 16H15M12 7 5 16h7z"/></>,
 steam:<><path d="M3 20h26l-4 7H6z" fill="currentColor"/><path d="M12 20v-5h9v5M16 15V8"/><path d="M16 5c2-3 5-2 8-3" strokeWidth="2.6"/><path d="M12 17H4"/></>,
 turret:<><path d="M1 20h30l-3 7H4z" fill="currentColor"/><path d="M12 20v-6h8v6M14 14V8M18 14V8M5 19v-3h5v3M22 19v-3h5v3M5 16 1 14M27 16l4-2"/></>,
} satisfies Record<string,ReactNode>;
export type TroopArt=keyof typeof ART;
export const TroopIcon=({art,size=30}:{art:TroopArt;size?:number})=><svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[art]}</svg>;
const SHIP_ART:Readonly<Record<string,TroopArt>>={longCanoe:'longship',longship:'longship',warGalley:'galley',bridgeGalley:'bridge',engineGalley:'engine',castleCog:'cog',gunShip:'line',gunSloop:'sloop',gunBoat:'steam',turretShip:'turret'};
export function artOf(type:string):TroopArt{
 const ship=SHIP_ART[type];if(ship)return ship;if(type==='ram')return'ram';
 if(/cavalry|lancer|horse|rider/i.test(type))return'horse';if(/pike|hoplite/i.test(type))return'pike';if(/archer|ranger/.test(type))return'bow';if(/machine/i.test(type))return'machine';
 if(/arqueb|rifle|musket|matchlock|flintlock|handCannon|repeater/i.test(type))return'gun';if(/gunner|cannon|mortar|bombard|howitzer|quickGun/i.test(type))return'cannon';if(/thrower|trebuchet|^ram$/i.test(type))return'siege';if(/sword|blade/i.test(type))return'sword';return'spear';
}
