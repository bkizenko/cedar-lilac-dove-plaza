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
} satisfies Record<string,ReactNode>;
export type TroopArt=keyof typeof ART;
export const TroopIcon=({art,size=30}:{art:TroopArt;size?:number})=><svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[art]}</svg>;
export function artOf(type:string):TroopArt{
 if(type==='ram')return'ram';
 if(/cavalry|lancer|horse|rider/i.test(type))return'horse';if(/pike|hoplite/i.test(type))return'pike';if(/archer|ranger/.test(type))return'bow';if(/machine/i.test(type))return'machine';
 if(/arqueb|rifle|musket|matchlock|flintlock|handCannon|repeater/i.test(type))return'gun';if(/gunner|cannon|mortar|bombard|howitzer|quickGun/i.test(type))return'cannon';if(/thrower|trebuchet|^ram$/i.test(type))return'siege';if(/sword|blade/i.test(type))return'sword';return'spear';
}
