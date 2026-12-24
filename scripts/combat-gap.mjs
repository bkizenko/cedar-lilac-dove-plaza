/** A company marches through one 4 m gap in a wall and on. How long, how many stuck, how bunched? args: men [gap width in cells] */
import {arenaField,STEP} from '../src/game/combatArena.ts';
import {men,pick,step} from './combat-orders.mjs';
export function gap(n=24,open=1,formation='line'){
 const g=arenaField({played:true,ground:'wall'});g.makeHostile(2);g.state.paused=false;const s=g.state;
 s.buildings=s.buildings.filter(b=>b.type!=='gate'&&!(open>1&&b.type==='stonewall'&&b.z===4));g.rebuildWalk();
 const a=men(g,0,'spearman',n,-14,0,1,formation);pick(g,a);g.issueMove(34,0);let through=null,half=null,stuck=0,ticks=0;
 for(let k=0;k<90/STEP;k++){step(g,k);const past=a.filter(u=>u.x>13).length;ticks++;stuck+=a.filter(u=>u.x<13&&u.order==='move'&&Math.hypot(u.vx,u.vz)<.3).length/n;if(half===null&&past>=n/2)half=k*STEP;if(through===null&&past===n){through=k*STEP;break;}}
 return {n,open,formation,half:half&&+half.toFixed(1),through:through&&+through.toFixed(1),standingShare:+(stuck/ticks).toFixed(2),left:a.filter(u=>u.x<=13).length};
}
if(import.meta.url===`file://${process.argv[1]}`)for(const [n,o,f] of [[12,1,'line'],[24,1,'line'],[40,1,'line'],[24,1,'shieldWall'],[24,2,'line']])console.log(JSON.stringify(gap(n,o,f)));
