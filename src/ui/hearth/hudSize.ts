/** The main bar and the rail grow with the window: one number, read by docks.css as --hw-k. */
export const hudSize=(w:number,h:number)=>w<=760?1:Math.round(Math.max(1,Math.min(1.5,w/1500,h/900))*20)/20;
export function followWindow():()=>void{
 const set=()=>document.documentElement.style.setProperty('--hw-k',String(hudSize(innerWidth,innerHeight)));set();addEventListener('resize',set);return()=>removeEventListener('resize',set);
}
