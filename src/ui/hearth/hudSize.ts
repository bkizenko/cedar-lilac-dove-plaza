/** The main bar and the rail grow with the window: one number, read by docks.css as --hw-k. */
export const hudSize=(w:number,h:number)=>w<=760?1:Math.round(Math.max(1.2,Math.min(2.4,w/960,h/600))*20)/20;
export function followWindow():()=>void{
 const set=()=>document.documentElement.style.setProperty('--hw-k',String(hudSize(innerWidth,innerHeight)));set();addEventListener('resize',set);return()=>removeEventListener('resize',set);
}
