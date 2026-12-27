/** A realm held together by one man. When he dies, towns that answered to him and not to a law or to officers of the realm look to themselves, all the more if raiders come and nobody came to help.
 *  Law written down, governors in the towns and quiet borders carry a realm over the death. The same for every people. */
import type {Game} from './sim';
import {isRivalTeam} from './factions';
import {activeGovernors,governanceOf} from './governance';
import {raidPush} from './raidMemory';
import {successorStates} from './civs/successors';
import {lifeEvent} from './communities';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {yearSecondsOf} from './calendarPacing';

export const ONE_MAN={every:6,/** share of a year in which the towns waver */years:1,/** wish of a town to go its own way, at most */waver:40,/** raids at home that break it at once */breakAt:.45} as const;
type S=Game['state']&{shaken?:Record<string,number>};
/** 0..1: how far a realm rests on its ruler alone. */
export function restsOnOne(g:Game,team:number):number{
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).length;if(halls<2)return 0;
 const law=(governanceOf(g,team).policies as string[]).includes('lawCode')?.45:0,men=Math.min(1,activeGovernors(g,team).length/(halls-1))*.55;return Math.max(0,1-law-men);
}
/** What the death of the ruler still adds to a far town's wish to leave. */
export function shakenWish(g:Game,team:number):number{const until=(g.state as S).shaken?.[team];if(until===undefined||until<=g.state.time)return 0;return ONE_MAN.waver*restsOnOne(g,team)*(.5+.5*raidPush(g,team));}
const seats=new WeakMap<object,Map<number,string>>(),clock=new WeakMap<object,number>();
export function rulerGone(g:Game,team:number):'held'|'wavers'|'broke'{
 const rests=restsOnOne(g,team);if(rests<.3)return'held';const s=g.state as S,t=g.tribe(team);(s.shaken??={})[team]=g.state.time+yearSecondsOf(g.state)*ONE_MAN.years;
 if(isRivalTeam(team)&&rests*raidPush(g,team)>=ONE_MAN.breakAt&&successorStates(g,team).successors.length)return'broke';
 if(team===0)lifeEvent(g,0,'Towns without a governor waver now the old ruler is gone',g.campOf(0).x,g.campOf(0).z);else lifeEvent(g,team,`${t.name} wavers: its ruler is dead and the towns look to themselves`,g.campOf(team).x,g.campOf(team).z);
 return'wavers';
}
registerTickHook('oneManRealm',g=>{
 const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=ONE_MAN.every)return;clock.set(g.state,g.state.time+ONE_MAN.every);
 const r=(g.state as unknown as {rulers?:{societies:Record<string,{dynasty?:{rulerId:unknown}}>}}).rulers;if(!r)return;let m=seats.get(g.state);if(!m)seats.set(g.state,m=new Map());
 for(const t of [...g.state.tribes]){if(t.id===3||!t.alive)continue;const id=r.societies[String(t.id)]?.dynasty?.rulerId;if(id===undefined)continue;const was=m.get(t.id);m.set(t.id,String(id));if(was!==undefined&&was!==String(id))rulerGone(g,t.id);}
});
registerStateSanitizer('oneManRealm',(s:object)=>{const g=s as S;if(g.shaken!==undefined&&(!g.shaken||typeof g.shaken!=='object'||Object.values(g.shaken).some(n=>!Number.isFinite(n))))delete g.shaken;});
