/** THE PLAYER'S WORD. An order is obeyed at once by everybody it is given to: whoever is running, sitting behind the line, going home or badly hurt turns and does it. Only the next blow may break him again. */
import type {Game} from './sim';
import type {Unit} from './types';
const told=new WeakSet<Unit>();type Clear=(g:Game,u:Unit)=>void;const clears:Clear[]=[];
export const onHeed=(fn:Clear)=>{clears.push(fn);};
/** He has been told to go on, and nothing has broken him since. */
export const toldToFight=(u:Unit)=>told.has(u);
export const brokenAgain=(u:Unit)=>{told.delete(u);};
export function heed(g:Game,units:readonly Unit[]){
 for(const u of units){if(u.team!==0||u.hp<=0||u.prisoner)continue;told.add(u);
  if(u.rout||u.withdraw){delete u.rout;delete u.withdraw;u.nerve=Math.max(u.nerve??0,.6);u.order='hold';u.target=null;u.attackDestination=null;g.invalidateRoute(u);}
  if(u.floored&&!u.floored.hurt)continue;delete u.floored;for(const c of clears)c(g,u);}
}
/** THE HIGHER GROUND. Whoever holds a height lets the other side do the climbing: they meet what comes up to them and do not walk down to it. */
export const HEIGHTS={/** metres higher than the foe */over:2.5,/** and a foe this near is met */meet:9,/** no farther from the own place than this */leash:11} as const;
const posts=new WeakMap<Unit,{x:number;z:number;h:number}>();
/** Do these stand clearly above those, not on some swell of a field? */
export function highGround(g:Game,mine:readonly Unit[],theirs:readonly Unit[]):boolean{const mean=(l:readonly Unit[])=>{const a=l.filter(u=>u.hp>0);return a.reduce((n,u)=>n+g.height(u.x,u.z),0)/Math.max(1,a.length);};return mean(mine)-mean(theirs)>=4;}
export function holdHeights(g:Game,units:readonly Unit[]){for(const u of units)posts.set(u,{x:u.x,z:u.z,h:g.height(u.x,u.z)});}
export const leaveHeights=(units:readonly Unit[])=>{for(const u of units)posts.delete(u);};
/** Is he better off where he stands than down there? */
export const betterHere=(g:Game,u:Unit,foe:{x:number;z:number}):boolean=>{const p=posts.get(u);return !!p&&p.h-g.height(foe.x,foe.z)>=HEIGHTS.over&&Math.hypot(foe.x-p.x,foe.z-p.z)>HEIGHTS.meet;};
/** Once in a while: those who have been drawn down go back up. */
export function backToHeights(g:Game,units:readonly Unit[]){
 for(const u of units){const p=posts.get(u);if(!p||u.hp<=0||u.prisoner||u.rout||u.withdraw||u.gunId!==undefined)continue;const t=u.target;
  if(t&&t.hp>0&&t.kind==='unit'){const d=Math.hypot(t.x-u.x,t.z-u.z);if(d<=u.range+t.r+1.2||!betterHere(g,u,t))continue;}else if(u.order==='hold'&&Math.hypot(u.x-p.x,u.z-p.z)<2.5)continue;
  if(t===null&&u.order==='move'&&Math.hypot(u.tx-p.x,u.tz-p.z)<1)continue;
  const far=Math.hypot(u.x-p.x,u.z-p.z);u.target=null;u.assault=undefined;u.attackDestination=null;if(far<2.5){u.order='hold';u.stationOnArrival=true;u.tx=u.x;u.tz=u.z;u.workReason='Holding the height';}else{u.order='move';u.stationOnArrival=true;u.tx=p.x;u.tz=p.z;u.workReason='Back up to the height';g.invalidateRoute(u);}}
}
