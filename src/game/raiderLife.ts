/** Living as raiders: a band under arms and a camp fire among settled peoples. What it carries home feeds it, and word of good plunder brings more to its fire. */
import type {Game} from './sim';
import type {Unit} from './types';
import {lifeEvent} from './communities';
import {knownFor} from './eras/society/living';
import {registerStateSanitizer} from './extensions';
export const RAIDER_LIFE={/** goods brought home for each newcomer */share:40,most:40,/** food in store for a newcomer to stay */food:40,band:{spearman:10,archer:5},/** what they have been through already */practice:96} as const;
export type RaiderLife={version:1;loot:number;joined:number};
const st=(g:Game)=>g.state as Game['state']&{raiderLife?:RaiderLife;plunderers?:Record<string,RaiderLife>};
export const livesByRaiding=(g:Game)=>!!st(g).raiderLife;
/** The band that begins such a life. */
export function beginRaiderLife(g:Game){
 st(g).raiderLife={version:1,loot:0,joined:0};const c=g.campOf(0),t=g.tribe(0);t.food=Math.max(t.food,400);t.spears=Math.max(t.spears,6);t.bows=Math.max(t.bows,3);(t.items??={}).arrows=Math.max(t.items.arrows??0,72);
 let i=0;for(const [type,n] of Object.entries(RAIDER_LIFE.band))for(let k=0;k<n;k++)arrive(g,type as 'spearman'|'archer',c.x+Math.cos(i*1.1)*5,c.z+Math.sin(i++*1.1)*5);
}
function arrive(g:Game,type:'spearman'|'archer',x:number,z:number,team=0){const u=g.spawnUnit(type,x,z,team),p=g.nearestWalk(u,x,z);if(p){u.x=p.x;u.z=p.z;u.y=g.height(p.x,p.z);}u.militia=true;delete u.maturesAt;u.order=team===0?'hold':'idle';u.workReason='Ready to raid';u.combatXP=RAIDER_LIFE.practice;return u;}
/** One load of plunder set down at home. Any village that has come to live by raiding draws fighters the same way; nobody has to begin as a raider. */
export function noteLoot(g:Game,u:Unit){
 const h=u as Unit&{plunder?:1};if(!h.plunder)return;delete h.plunder;if(u.carry<=0||u.team===3||g.fieldOnly)return;const team=u.team,camp=team===0&&livesByRaiding(g);if(!camp&&knownFor(g,team)!=='raids')return;
 const r=camp?st(g).raiderLife!:((st(g).plunderers??={})[team]??={version:1,loot:0,joined:0});r.loot+=u.carry;const due=Math.floor(r.loot/RAIDER_LIFE.share)-r.joined,c=g.campOf(team),room=camp?RAIDER_LIFE.most:Math.max(0,g.popCap(team));let n=0;
 while(n<due&&n<2&&g.popNow(team)<room&&g.tribe(team).food>=RAIDER_LIFE.food){arrive(g,(r.joined+n)%3===2?'archer':'spearman',c.x+14+n*2,c.z+12,team);n++;}
 r.joined+=n;if(!camp&&due>n)r.joined=Math.floor(r.loot/RAIDER_LIFE.share); // with no bed free they go elsewhere
 if(n)lifeEvent(g,team,`Word of the plunder gets round: ${n===1?'a fighter joins':`${n} fighters join`} ${team===0?'you':g.tribe(team).name}`,c.x,c.z);
}
const bad=(r:RaiderLife|undefined)=>!(r&&r.version===1&&Number.isFinite(r.loot)&&r.loot>=0&&Number.isSafeInteger(r.joined)&&r.joined>=0);
registerStateSanitizer('raiderLife',(s:object)=>{const h=s as {raiderLife?:RaiderLife;plunderers?:Record<string,RaiderLife>};if(h.raiderLife!==undefined&&bad(h.raiderLife))delete h.raiderLife;if(h.plunderers!==undefined){if(!h.plunderers||typeof h.plunderers!=='object'||Array.isArray(h.plunderers))delete h.plunderers;else for(const k of Object.keys(h.plunderers))if(!/^\d+$/.test(k)||bad(h.plunderers[k]))delete h.plunderers[k];}});
