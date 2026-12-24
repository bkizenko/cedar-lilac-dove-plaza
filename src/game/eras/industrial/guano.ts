/** Old bird dung on dry shores: bread or powder for whoever holds it, until it is gone. The ground keeps account, not the building, so a new digging beside an old one finds the same empty shore. */
import type {Game} from '../../sim';
import {registerProductionPracticeHook,registerRecipeIssue} from '../../extensions';
import {registerCardNote,registerPlace} from '../seams';
import {modernState,MODERN_CAPS} from '../modern';
import {nearHome,provinceOf} from '../renaissance/land';
export const GUANO={cell:60,mound:240,shore:26} as const;
type Ground=Parameters<Parameters<typeof registerPlace>[1]>[0];
export function dryShore(g:Ground,x:number,z:number){
 const p=provinceOf(g,x,z);if(p!=='arid'&&p!=='dry-scrub'&&p!=='warm-coast')return false;
 for(const r of [GUANO.shore/2,GUANO.shore])for(let i=0;i<12;i++){const a=i*Math.PI/6,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(g.withinWorld(px,pz,1)&&g.height(px,pz)<g.world.waterY-.3)return true;}return false;
}
const key=(b:{x:number;z:number})=>Math.floor(b.x/GUANO.cell)+':'+Math.floor(b.z/GUANO.cell);
export const guanoLeft=(g:Game,b:{x:number;z:number})=>Math.max(0,GUANO.mound-(g.state.modern?.mounds[key(b)]??0));
registerPlace('guanoDiggings',(g,x,z)=>dryShore(g,x,z)?null:'Bird dung lies only on dry sea shores',(g,team)=>nearHome(g,team,(x,z)=>dryShore(g,x,z)&&guanoLeft(g,{x,z})>=60));
registerRecipeIssue('digGuano',(g,_t,b)=>guanoLeft(g,b)<8?'The bird dung here is dug out':!g.state.modern?.mounds[key(b)]&&Object.keys(g.state.modern?.mounds??{}).length>=MODERN_CAPS.mounds?'No more shores can be dug':null);
registerProductionPracticeHook('modern:guano',(g,ev)=>{if(ev.recipe!=='digGuano')return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace);if(b){const m=modernState(g.state).mounds;m[key(b)]=(m[key(b)]??0)+8;}});
registerCardNote('guanoDiggings',(g,b)=>`${guanoLeft(g,b)} left in this shore`);
