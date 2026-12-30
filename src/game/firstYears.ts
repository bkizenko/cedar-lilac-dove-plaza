import {campaignsAgainst} from './rivalInvasion';
import type {Game} from './sim';
import type {BldType} from './types';
import {sharedAuto} from './autoScope';
import {isDependent,reserveSeconds} from './settlement';
/** A handful of people beginning from nothing: fire, one roof, a field and a place for food come first. A workshop, a pen or a potter's shed each cost a tenth
 * of all the hands there are, so they wait for a larder that can carry them. The same for every people. */
export const FIRST_YEARS={hands:10,larder:600} as const;
const FIRST_WORKS=new Set<BldType>(['hearth','hut','house','farm','smokehouse','warehouse','tailor','townhall','well','watchtower']);
export const grownHands=(g:Game,team:number)=>{let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u))n++;return n;};
export function mayWait(g:Game,team:number,type:BldType):boolean{
 if(!sharedAuto(g,team)||grownHands(g,team)>=FIRST_YEARS.hands)return false;
 const own=(k:BldType[])=>g.state.buildings.some(b=>b.team===team&&b.hp>0&&k.includes(b.type));
 if(type==='hearth')return own(['hearth'])&&!own(['hut','house']); // one fire, then a roof: three fires once took the stone every hut site asked for
 if(type==='pen')return true; // a herd wants two people every day of the year
 return !FIRST_WORKS.has(type)&&reserveSeconds(g,team)<FIRST_YEARS.larder;
}
/** Hungry and few: nobody can be spared for a bow, a quiver or a shield while no host is coming. Boris wants big armies; they are fed first. */
export const breadFirst=(g:Game,team:number)=>sharedAuto(g,team)&&grownHands(g,team)<FIRST_YEARS.hands&&reserveSeconds(g,team)<FIRST_YEARS.larder&&!campaignsAgainst(g,team).length;
