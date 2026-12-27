/** A place somebody is sent to can lie in the middle of the enemy. Then the walk there is an attack. Going away from them stays a walk. */
import type {Game} from './sim';
import type {Unit} from './types';
import {isRouted} from './battle';
export const INTO={/** enemies this near the place make it theirs */held:24,/** so many of them, or a third of ours */least:2} as const;
export function intoTheEnemy(g:Game,units:readonly Unit[],x:number,z:number):boolean{
 const armed=units.filter(u=>u.militia||!['worker','leader'].includes(u.type));if(!armed.length||armed.length<units.length*.6)return false;
 let cx=0,cz=0;for(const u of armed){cx+=u.x;cz+=u.z;}cx/=armed.length;cz/=armed.length;const go=Math.hypot(x-cx,z-cz);let n=0;
 const L=Math.max(go,.01),dx=(x-cx)/L,dz=(z-cz)/L;
 for(const f of g.state.units){if(f.hp<=0||f.prisoner||!f.militia&&['worker','leader'].includes(f.type)||!g.isFoe(0,f.team)||isRouted(f)||!g.visibleAt(f.x,f.z))continue;
  const ahead=(f.x-cx)*dx+(f.z-cz)*dz;if(ahead<=2)continue; // behind or beside them: they are leaving
  if(Math.hypot(f.x-x,f.z-z)<=INTO.held||ahead<go&&Math.abs((f.x-cx)*dz-(f.z-cz)*dx)<10)n++;}
 return n>=Math.min(INTO.least,Math.max(1,Math.ceil(armed.length/3)));
}
