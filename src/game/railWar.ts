/** WAR ON THE RAILWAY. Enemies who stand at a line, or cross it in a body, tear up a rail. The train that comes stops before the gap, and the men on her mend it from the iron she carries,
 *  unless the enemy still waits there: then whoever can fight gets down. Torn up right in front of a fast train, there is no stopping her. One rule for every people. */
import type {Game} from './sim';
import type {Unit} from './types';
import {routeCorridors,type Corridor} from './routeWear';
import {payRailMetal,railLaid,railMetal} from './ladder/rail';
import {onTrack,trackOf} from './trains';
import {inBore,gradeOf} from './railGrade';
import {registerTickHook} from './extensions';
import {eachNear} from './strike';
export const RAIL_WAR={/** metres from the rails to a man who works at them */reach:4.5,/** man-seconds to lift a rail */lift:45,/** seconds the men of the train need for a new one, and the metal */mend:22,metal:2,/** metres between the train and the gap */halt:7,/** an enemy this near stops the mending */danger:32,/** metres torn up */wide:3,/** seconds between two looks */look:1} as const;
type Rail={team:number;/** metres along the line where a rail is gone */gap?:number};
const railOf=(c:Corridor)=>c.surface?.rail as Rail|undefined;
export const gapOf=(c:Corridor):number|undefined=>railOf(c)?.gap;
export const mended=(c:Corridor)=>{const r=railOf(c);if(r)delete r.gap;};
const work=new WeakMap<Corridor,{at:number;done:number}>();
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const wrecks=(g:Game,u:Unit,owner:number)=>u.team!==owner&&u.hp>0&&!u.ride&&!u.boat&&!u.prisoner&&armed(u)&&(u.team===3||g.isFoe(owner,u.team));
export const enemyAt=(g:Game,owner:number,x:number,z:number)=>{let any=false;eachNear(g,x,z,RAIL_WAR.danger,u=>{if(!any&&wrecks(g,u,owner))any=true;});return any;};
const looked=new WeakMap<Game['state'],number>();
registerTickHook('railwar',(g:Game)=>{
 if(g.state.ladderE!==1)return;const now=g.state.time,last=looked.get(g.state);if(last!==undefined&&now>=last&&now-last<RAIL_WAR.look)return;looked.set(g.state,now);const dt=last===undefined||now<last?0:Math.min(3,now-last);if(!dt)return;
 for(const c of routeCorridors(g)){const r=railOf(c);if(!r||!railLaid(c)||r.gap!==undefined)continue;let k:ReturnType<typeof trackOf>|undefined;const hands=new Map<number,number>();
  for(const u of g.state.units){if(!wrecks(g,u,r.team))continue;k??=trackOf(g,c);let best=1e9,at=0;for(let i=0;i<k.x.length;i++){const d=(k.x[i]-u.x)**2+(k.z[i]-u.z)**2;if(d<best){best=d;at=k.s[i];}}
   if(best>RAIL_WAR.reach**2||at<14||at>k.len-14||inBore(gradeOf(g,k),at))continue;const cell=Math.round(at/12);hands.set(cell,(hands.get(cell)??0)+1);}
  if(!hands.size)continue;const [cell,men]=[...hands].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];let w=work.get(c);if(!w||Math.abs(w.at-cell)>1)work.set(c,w={at:cell,done:0});w.done+=men*dt;
  if(w.done<RAIL_WAR.lift)continue;work.delete(c);r.gap=Math.max(14,Math.min(k!.len-14,cell*12));const p=onTrack(k!,r.gap);
  if(r.team===0)g.banner('A rail is torn up. The train will stop there and mend it',7);else if(g.exploredAt(p.x,p.z)&&g.state.units.some(u=>u.team===0&&u.hp>0&&Math.hypot(u.x-p.x,u.z-p.z)<20))g.banner('Your men tore up a rail',5);}
});
const mending=new WeakMap<Corridor,number>();
/** The crew of a train that stands before the gap. True once the way is whole. */
export function mend(g:Game,c:Corridor,team:number,dt:number):'mended'|'enemy'|'work'|'metal'{
 const at=gapOf(c);if(at===undefined)return'mended';const p=onTrack(trackOf(g,c),at);if(enemyAt(g,team,p.x,p.z)){mending.delete(c);return'enemy';}
 if(railMetal(g,team)<RAIL_WAR.metal)return'metal';const n=(mending.get(c)??0)+dt;if(n<RAIL_WAR.mend){mending.set(c,n);return'work';}
 mending.delete(c);payRailMetal(g,team,RAIL_WAR.metal);mended(c);return'mended';
}
