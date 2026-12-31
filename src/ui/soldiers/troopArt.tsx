import type {ReactNode} from 'react';
/** One plain picture for each sort of troop. */
const ART={
 spear:<><path d="M5 27 23 9"/><path d="m21 5 6-0 0 6-5 2-3-3z" fill="currentColor"/></>,
 pike:<><path d="M4 28 24 8M4 20 20 4M12 28 28 12"/><path d="m18 2 4 0 0 4M26 10l4 0 0 4M22 6l4 0 0 4"/></>,
 sword:<><path d="M27 4 11 20"/><path d="m27 4-1 5-13 13-3-3L22 6z" fill="currentColor"/><path d="m7 17 8 8M10 22l-6 6"/></>,
 bow:<><path d="M8 4c14 2 20 10 20 20"/><path d="M8 4l20 20" strokeWidth="1.3"/><path d="M4 28 21 11M21 11h-5M21 11v5"/></>,
 ship:<><path d="M3 20h26l-4 7H8z" fill="currentColor"/><path d="M15 18V4M15 5l9 9h-9M14 8l-7 7h7"/></>,
 steamship:<><path d="M2 20h28l-4 7H6z" fill="currentColor"/><path d="M9 19v-5h13v5M13 13V6M18 13V8" strokeWidth="3"/></>,
 submarine:<><path d="M3 20c3-4 20-4 26 0-6 5-23 5-26 0z" fill="currentColor"/><path d="M14 16v-5h5v5M17 11V5h4"/></>,
 gun:<><path d="M3 21 28 9" strokeWidth="3.4"/><path d="M3 21l3 6 6-3-2-6" fill="currentColor"/><path d="M14 17l1 4"/></>,
 machine:<><path d="M6 14h22" strokeWidth="4"/><path d="M6 11v7M14 16l-6 11M14 16l7 11M19 17v5h4v-5"/></>,
 horse:<path d="M9 28c0-7 1-10 4-12l-5 2c-2 1-4-1-3-3l5-7c1-2 3-3 6-3l1-3 3 3c6 2 8 8 8 14v9z" fill="currentColor" stroke="none"/>,
 elephant:<path d="M4 27V15c0-5 4-8 9-8h6c5 0 8 3 8 7v8c0 2 1 3 3 2l0 3c-4 1-6-1-6-4v-4l-3 1v7h-4v-6h-6v6z" fill="currentColor" stroke="none"/>,
 chariot:<><circle cx="9" cy="22" r="6"/><path d="M9 16v12M3 22h12" strokeWidth="1.3"/><path d="M4 14h11v5M15 18h14"/><path d="M22 18c0-5 2-8 5-9l2 2-1 2 1 5" fill="currentColor"/></>,
 siege:<><path d="M5 26h22M8 26l7-14 7 14"/><path d="M4 20 26 5"/><circle cx="27" cy="5" r="2.6" fill="currentColor"/></>,
 ram:<><path d="M4 13 16 6l12 7M7 12v13M25 12v13"/><path d="M3 19h22" strokeWidth="3.6"/><path d="M24 16h5v6h-5z" fill="currentColor"/></>,
 tank:<><path d="M3 21h26l-3 6H6z" fill="currentColor"/><path d="M6 20l2-5h15l3 5z" fill="currentColor"/><path d="M11 14V9h9v5z" fill="currentColor"/><path d="M20 11h11" strokeWidth="2.8"/></>,
 rocket:<><path d="M4 24 24 10" strokeWidth="5"/><path d="m23 6 7-1-3 7z" fill="currentColor"/><path d="M13 18v7"/></>,
 cannon:<><path d="M8 17 28 9" strokeWidth="6"/><circle cx="11" cy="22" r="6"/><circle cx="11" cy="22" r="1.4" fill="currentColor"/><path d="M15 25l-0 0M6 24l-4 4"/></>,
 biplane:<><path d="M3 10h26M5 19h22M9 10v9M23 10v9" strokeWidth="2.6"/><circle cx="16" cy="15" r="3.4" fill="currentColor"/><path d="M16 5v5M13 24l-2 3M19 24l2 3"/></>,
 jet:<path d="M16 1.500l2 8.500 1.400 5L29 23v2.500l-9.500-2.500.5 4 3 2.500V31l-7-1.300L9 31v-1.500l3-2.500.5-4L3 25.500V23l9.600-8 1.400-5z" fill="currentColor" stroke="none"/>,
 helicopter:<><path d="M3 7h24M15 7v4" strokeWidth="2"/><path d="M8 12h11c5 0 8 3 8 6.500 0 1.500-1 2.500-3 2.500H13L9 17H3l-1-5 3 2h4z" fill="currentColor" stroke="none"/><path d="M11 26h15M15 21v5M22 21v5" strokeWidth="1.8"/></>,
 drone:<><path d="M8 10l16 12M24 10L8 22" strokeWidth="2"/><path d="M3 9h10M19 9h10M3 21h10M19 21h10" strokeWidth="2.200"/><rect x="12" y="12.500" width="8" height="7" rx="2" fill="currentColor" stroke="none"/></>,
 wing:<path d="M16 6L31 21l-4.500 1.500-3.500-3-3.500 3.500L16 20l-3.500 3L9 19.500l-3.500 3L1 21z" fill="currentColor" stroke="none"/>,
 plane:<path d="M16 2c1.6 0 2.2 2 2.2 4.5V12L30 19v3l-11.800-3.500V25l3.800 3v2l-6-1.500L10 30v-2l3.800-3v-6.500L2 22v-3l11.800-7V6.500C13.800 4 14.400 2 16 2z" fill="currentColor" stroke="none"/>,
 bombs:<><path d="M2 11h28M12 11v10M20 11v10" strokeWidth="2.600"/><path d="M16 4c2 0 3 2 3 5v8l-1.500 5h-3L13 17V9c0-3 1-5 3-5z" fill="currentColor"/><path d="M11 23h10M7 16v4M25 16v4" strokeWidth="3"/></>,
 balloon:<><path d="M16 3c5.500 0 9 4 9 8.500 0 5-5 8-6.500 11h-5C12 19.500 7 16.500 7 11.500 7 7 10.500 3 16 3z" fill="currentColor"/><path d="M13 25.500h6V29h-6zM14 22.500v3M18 22.500v3"/></>,
 airgun:<><path d="M13 18 24 4M17 20 28 7" strokeWidth="3"/><path d="M6 28h20M10 28l5-10 6 10"/></>,
} satisfies Record<string,ReactNode>;
export type TroopArt=keyof typeof ART;
export const TroopIcon=({art,size=30}:{art:TroopArt;size?:number})=><svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[art]}</svg>;
export function artOf(type:string):TroopArt{
 if(type==='tank')return'tank';if(type==='rocketLauncher')return'rocket';if(type==='shotgun')return'gun';if(type==='longSpear')return'pike';if(type==='submarine'||type==='deepHunter')return'submarine';if(/ironclad|destroyer|battleship|carrier|Frigate|Cruiser/.test(type))return'steamship';if(/canoe|longship|galley|^cog$|ship$/i.test(type))return'ship';
 if(type==='elephant')return'elephant';if(type==='chariot')return'chariot';if(type==='ram')return'ram';if(type==='balloon')return'balloon';if(type==='biplane')return'biplane';if(type==='fighter')return'plane';if(type==='jet')return'jet';if(type==='helicopter')return'helicopter';if(type==='drone')return'drone';if(type==='wingBomber')return'wing';if(/omber$/.test(type))return'bombs';if(type==='airGun')return'airgun';
 if(/cavalry|lancer|horse|rider/i.test(type))return'horse';if(/pike|hoplite/i.test(type))return'pike';if(/archer|ranger/.test(type))return'bow';if(/machine/i.test(type))return'machine';
 if(/arqueb|rifle|musket|matchlock|flintlock|handCannon|repeater/i.test(type))return'gun';if(/gunner|cannon|mortar|bombard|howitzer|quickGun/i.test(type))return'cannon';if(/thrower|trebuchet|^ram$/i.test(type))return'siege';if(/sword|blade/i.test(type))return'sword';return'spear';
}
