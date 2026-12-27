/** Living as raiders: a band under arms and a camp fire among settled peoples. What it carries home feeds it, and word of good plunder brings more to its fire. */
import type {Game} from './sim';
import type {Unit} from './types';
import {lifeEvent} from './communities';
import {registerStateSanitizer} from './extensions';
export const RAIDER_LIFE={/** goods brought home for each newcomer */share:40,most:40,/** food in store for a newcomer to stay */food:40,band:{spearman:10,archer:5},/** what they have been through already */practice:96} as const;
export type RaiderLife={version:1;loot:number;joined:number};
const st=(g:Game)=>g.state as Game['state']&{raiderLife?:RaiderLife};
export const livesByRaiding=(g:Game)=>!!st(g).raiderLife;
/** The band that begins such a life. */
export function beginRaiderLife(g:Game){
 st(g).raiderLife={version:1,loot:0,joined:0};const c=g.campOf(0),t=g.tribe(0);t.food=Math.max(t.food,400);t.spears=Math.max(t.spears,6);t.bows=Math.max(t.bows,3);(t.items??={}).arrows=Math.max(t.items.arrows??0,72);
 let i=0;for(const [type,n] of Object.entries(RAIDER_LIFE.band))for(let k=0;k<n;k++)arrive(g,type as 'spearman'|'archer',c.x+Math.cos(i*1.1)*5,c.z+Math.sin(i++*1.1)*5);
}
function arrive(g:Game,type:'spearman'|'archer',x:number,z:number){const u=g.spawnUnit(type,x,z,0),p=g.nearestWalk(u,x,z);if(p){u.x=p.x;u.z=p.z;u.y=g.height(p.x,p.z);}u.militia=true;delete u.maturesAt;u.order='hold';u.workReason='Ready to raid';u.combatXP=RAIDER_LIFE.practice;return u;}
/** One load of plunder set down at the camp. */
export function noteLoot(g:Game,u:Unit){
 const h=u as Unit&{plunder?:1};if(!h.plunder)return;delete h.plunder;const r=st(g).raiderLife;if(!r||u.team!==0||u.carry<=0)return;r.loot+=u.carry;const due=Math.floor(r.loot/RAIDER_LIFE.share)-r.joined,c=g.campOf(0);let n=0;
 while(n<due&&n<2&&g.popNow(0)<RAIDER_LIFE.most&&g.tribe(0).food>=RAIDER_LIFE.food){arrive(g,(r.joined+n)%3===2?'archer':'spearman',c.x+14+n*2,c.z+12);n++;}
 r.joined+=n;if(n)lifeEvent(g,0,n===1?'Word of the plunder gets round: a fighter joins your fire':`Word of the plunder gets round: ${n} fighters join your fire`,c.x,c.z);
}
registerStateSanitizer('raiderLife',(s:object)=>{const h=s as {raiderLife?:RaiderLife},r=h.raiderLife;if(r!==undefined&&!(r&&r.version===1&&Number.isFinite(r.loot)&&r.loot>=0&&Number.isSafeInteger(r.joined)&&r.joined>=0))delete h.raiderLife;});
