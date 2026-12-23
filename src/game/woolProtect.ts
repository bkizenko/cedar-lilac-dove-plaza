// WOOL1: wild sheep are the only source of warm fibre (at most 16 on the map), so a shared-routes Auto village that is big enough to run the wool chain does not hunt them for meat
// until its pen holds a herd. No imports from the sim (hunting.ts and autoWool.ts both use this), no saved state.
import type {Game} from './sim';
export const woolRuntime={on:true,protect:true,work:true};
export const WOOL_PROTECT={minPop:20,herd:8} as const;
export const woolAutoOn=(g:Game)=>woolRuntime.on&&g.state.autoWorkEnabled===true&&g.state.worldOptions?.flowFieldVersion===1&&g.state.survivalVersion===1&&!g.state.ended&&!!g.tribe(0)?.alive;
/** True while a living wild sheep should be left alone by team 0's hunters. */
export function woolSheepProtected(g:Game,species:string,team?:number):boolean{
 if(species==='goat'&&team===0&&woolRuntime.protect&&woolAutoOn(g)&&g.popNow(0)>=WOOL_PROTECT.minPop&&g.tribe(0).food>g.popNow(0)*6&&
    g.state.buildings.some(b=>b.team===0&&b.type==='pen'&&b.hp>0&&!b.keeperPaused&&g.finished(b)&&
    b.penPolicy!=='keep'&&!g.state.livestock?.some(a=>a.pen===b.id&&a.hp>0&&a.species!=='goat')&&
    (g.state.livestock??[]).filter(a=>a.pen===b.id&&a.hp>0).length<2))return true;
 if(species!=='sheep'||team!==0||!woolRuntime.protect||!woolAutoOn(g)||g.popNow(0)<WOOL_PROTECT.minPop)return false;
 return (g.state.livestock||[]).filter(a=>a.species==='sheep'&&a.hp>0).length<WOOL_PROTECT.herd;
}
