/** First-person interaction rules that read the live game but own no state (docs/FIRST_PERSON_DESIGN.md, Phase 3 polish).
 * Meeting: any peaceful person of another society (rival traders, visitors, scouts, villagers) can be talked to from walk mode
 * by standing within talk range of one of your own people. It opens the same meeting dialog a first contact does.
 * Quests: the nearest open quest is named by bearing from the eye. Quests complete on their own when the world meets the goal
 * (src/game/quests/runtime.ts); the only player verb is "Not now", reached through the free cursor. */
import type {Game} from './sim';
import type {Unit} from './types';
import {CONTACT_RULES,equipStrangerForTrade} from './encounters';
import {questsView} from './quests/index';
import {relativeBearing} from './firstPersonActions';

/** Nothing here is saved: the meeting uses the existing optional state.encounter and state.contacts records. */
export function meetableIssue(g:Game,stranger:Unit|undefined):string|null{
 if(g.state.encounter)return'A meeting is already open';
 if(!stranger||stranger.hp<=0)return'Nobody there';
 if(stranger.team===0)return'That is one of your own people';
 if(stranger.prisoner)return'They are held prisoner; use the custody actions';
 if(g.isFoe(0,stranger.team))return'Hostile: right-click to attack, or keep your distance';
 if(!g.visibleAt(stranger.x,stranger.z))return'Out of sight';
 return null;
}
/** The nearest living, free villager of ours within talk range of the stranger, or null. */
export function meetingSpeaker(g:Game,stranger:Pick<Unit,'x'|'z'>,prefer?:{x:number;z:number}):Unit|null{
 let best:Unit|null=null,bd=Infinity;
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.prisoner)continue;
  const d=Math.hypot(u.x-stranger.x,u.z-stranger.z);if(d>CONTACT_RULES.talkMeters)continue;
  const score=d+(prefer?Math.hypot(u.x-prefer.x,u.z-prefer.z)*.25:0);
  if(score<bd){bd=score;best=u;}
 }
 return best;
}
/** Open the meeting dialog with this stranger. Never throws; says why when it cannot. */
export function beginMeeting(g:Game,strangerId:number,prefer?:{x:number;z:number}):{ok:boolean;reason:string}{
 const stranger=g.state.units.find(u=>u.id===strangerId),issue=meetableIssue(g,stranger);
 if(issue||!stranger)return{ok:false,reason:issue??'Nobody there'};
 const person=meetingSpeaker(g,stranger,prefer);
 if(!person)return{ok:false,reason:`Walk closer: one of your people must be within ${CONTACT_RULES.talkMeters} m (a villager follows you)`};
 const contacts=(g.state.contacts??=[]);
 if(!contacts.includes(stranger.team)){contacts.push(stranger.team);equipStrangerForTrade(g,stranger);}
 g.state.encounter={team:stranger.team,person:person.id,stranger:stranger.id,resume:!g.state.paused};
 g.state.paused=true;
 return{ok:true,reason:`You meet ${g.tribe(stranger.team).name}`};
}
/** One line for the walk-mode HUD: the nearest open quest and where it lies from the eye. '' when there is none. */
export function questHudLine(g:Game,eye:{x:number;z:number;yaw:number}):string{
 let v;try{v=questsView(g);}catch{return'';}
 if(!v||!v.open.length)return'';
 let best=v.open[0],bd=Infinity;
 for(const q of v.open){if(!q.where)continue;const d=Math.hypot(q.where.x-eye.x,q.where.z-eye.z);if(d<bd){bd=d;best=q;}}
 const at=best.where?` · ${relativeBearing(eye,best.where)}`:'';
 return`Quest: ${best.title}${at}${v.open.length>1?` (+${v.open.length-1} more)`:''}`;
}
