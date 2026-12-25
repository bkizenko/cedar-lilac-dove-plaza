/** Whoever is called to fight with nothing in their hands picks up what lies about: a stick by the trees or the woodpile of a house, a stone where stones lie.
 * It takes a moment, so only with an enemy still some steps off, and it is dropped when the alarm is over (it lives on the emergency). */
import type {Game} from './sim';
import type {Unit} from './types';
export const SNATCH={/** how far anyone goes for a stick */reach:12,/** an enemy this near leaves no time */tooNear:4.5,seconds:.8,/** metres a second, of ours and theirs */pace:4.2,theirs:3.6} as const;
type Find={kind:'stick'|'stone';x:number;z:number;r:number}|null;
const finds=new WeakMap<object,Find>(),bent=new WeakMap<object,number>();
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** Will they be back with it before the enemy is there? */
export const timeFor=(walk:number,foe:number)=>walk/SNATCH.pace+SNATCH.seconds<(foe-SNATCH.tooNear*.5)/SNATCH.theirs;
function find(g:Game,u:Unit):Find{
 let best:Find=null,low:number=SNATCH.reach;const look=(kind:'stick'|'stone',p:{x:number;z:number},r:number)=>{const d=dist(p,u)-r;if(d<low){low=d;best={kind,x:p.x,z:p.z,r};}};
 for(const n of g.state.trees)if(Math.abs(n.x-u.x)<14&&Math.abs(n.z-u.z)<14)look('stick',n,1);
 for(const n of g.state.stones)if(Math.abs(n.x-u.x)<14&&Math.abs(n.z-u.z)<14)look('stone',n,1.4);
 for(const b of g.state.buildings)if(b.team===u.team&&b.hp>0&&Math.abs(b.x-u.x)<22&&Math.abs(b.z-u.z)<22)look('stick',b,Math.max(b.w,b.d)/2+.8);
 return best;
}
/** True while this one is busy getting something to hit with. */
export function snatchUp(g:Game,u:Unit,foes:readonly Unit[],dt:number):boolean{
 const e=u.emergency;if(!e||e.grab||!foes.length)return false;
 const foe=foes.reduce((n,f)=>Math.min(n,dist(f,u)),Infinity);if(foe<SNATCH.tooNear)return false;
 let f=finds.get(e);if(f===undefined)finds.set(e,f=find(g,u));if(!f)return false;
 const walk=Math.max(0,dist(f,u)-f.r-1);if(!timeFor(walk,foe))return false;
 u.workReason=f.kind==='stick'?'Snatching up a stick':'Picking up a stone';
 if(walk>.6&&u.stuckT<2){u.order='move';u.tx=f.x;u.tz=f.z;g.steer(u,dt);return true;}
 const t=(bent.get(e)??0)+dt;bent.set(e,t);u.order='hold';if(t>=SNATCH.seconds){e.grab=f.kind;g.invalidateRoute(u);}return true;
}
