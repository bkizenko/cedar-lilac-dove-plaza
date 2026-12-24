import type {Game} from './sim';
import type {Unit} from './types';
import {eachNear} from './strike';
import {strength} from './battle';
import {isRouted} from './battleState';
import {isDependent} from './settlement';

/** Grown people stand and fight unless it is hopeless. What tips them is what they can see: how many come, how many of their own
 * stand by them, what they hold, whether their home is behind them. Someone alone in the woods runs from a warband; the same
 * person among neighbours does not. The same rule serves every people. */
export const STAND_RULES={sightMeters:32,/** foes per friend, by strength, that an ordinary person will still face */odds:3.6,/** people differ by up to this much either way */nature:.8,
 leader:2,homeGround:1.2,homeMeters:40,/** called out by horn */called:1.5,/** having run, they need odds this much better to turn again */turnAgain:.6,keepSeconds:3} as const;
const R=STAND_RULES,minds=new WeakMap<Unit,{until:number;stand:boolean}>();
export function standsAndFights(g:Game,u:Unit,foes:readonly Unit[]):boolean{
 if(isDependent(g,u))return false;
 if(!foes.length)return true;
 const old=minds.get(u),t=g.state.time;if(old&&t<old.until&&old.until-t<=R.keepSeconds)return old.stand;
 let them=0,us=strength(u);
 for(const e of foes)if(Math.hypot(e.x-u.x,e.z-u.z)<=R.sightMeters)them+=strength(e);
 eachNear(g,u.x,u.z,R.sightMeters,o=>{if(o!==u&&o.team===u.team&&!o.prisoner&&!isRouted(o)&&o.hp>=o.maxHp*.5&&!isDependent(g,o)&&minds.get(o)?.stand!==false)us+=strength(o);});
 let limit=R.odds+(((u.id*2654435761)>>>0)%1000/500-1)*R.nature;
 if(u.type==='leader')limit+=R.leader;
 if(g.state.buildings.some(b=>b.team===u.team&&b.hp>0&&(b.type==='townhall'||b.type==='hut'||b.type==='house')&&Math.hypot(b.x-u.x,b.z-u.z)<R.homeMeters))limit+=R.homeGround;
 if(u.emergency?.rallyHall!==undefined)limit+=R.called;
 if(old&&!old.stand)limit*=R.turnAgain;
 const stand=them<=us*limit;minds.set(u,{until:t+R.keepSeconds,stand});return stand;
}
