/**
 * Quests and the ambition ledger (claude/MASTER-BACKLOG-RECONCILED.md RUL-03, RUL-04; request 15 keeps only violent cults to put down).
 *
 * state.quests is optional: absent means the feature is off and today's behaviour applies (new-game world option questsVersion 1).
 * The sanitizer repairs or drops records; it never rejects a save. SAVE_VERSION is unchanged.
 */
import type {GameState} from '../types';
import {STREAMS,emptyLedger,type Ledger} from '../glory';
import {sanitizeSiteState,type SiteState} from './siteSchema';

export const QUEST_KINDS=['putDownCamp','putDownCult','foundHall','foundNearRival',/** one goal of the age, target = AGE_GOALS id */'ageGoal'] as const;
export type QuestKind=typeof QUEST_KINDS[number];
export const QUEST_STATUSES=['open','done','lapsed'] as const;
export type QuestStatus=typeof QUEST_STATUSES[number];
export type Quest={
 id:number;kind:QuestKind;status:QuestStatus;title:string;text:string;offeredAt:number;closedAt?:number;
 /** where to look (a camp, a rival hall, a site beside a rival) */x:number;z:number;
 /** the camp or hall to put down; for foundHall the number of player halls that must exist; for foundNearRival the rival owner team */target:number;
 /** rival society for cult and rival-site quests; 3 for raider camps */team:number;
 /** foundNearRival: only halls with an id above this count, so an older hall does not complete it; foundNearRival radius is RULES.nearRivalMeters */afterId?:number;
 /** the cult's name (cult quests) */cult?:string;
 /** ledger event credited on completion, and its multiplier */glory:string;gloryMult:number;
};
export type QuestsState={
 version:1;nextId:number;open:Quest[];
 /** most recent closed quests, newest last (QUEST_RULES.maxClosed) */closed:Quest[];
 ledger:Ledger;
 /** town halls already credited to the ledger (QUEST_RULES.maxCredited, newest last) */credited:number[];
 /** keys of offers the player turned down (`kind:target`), never offered again */declined:string[];
 lastOfferAt:number;lastCheckAt:number;
 /** Q2 site quests: places and people found by exploring (siteSchema.ts). Absent until the first review of a quests game. */sites?:SiteState;
};
export const QUEST_RULES={
 version:1,maxOpen:3,maxClosed:24,maxCredited:64,maxDeclined:64,
 /** no offer before this much game time, and never while the tutorial is active */firstOfferSeconds:420,
 offerGapSeconds:150,/** a breath between one age goal and the next */goalGapSeconds:60,checkSeconds:5,
 /** a camp or hall is offered once someone of ours has come this close, or it has been seen */knownMeters:170,
 /** foundNearRival: the site must be this close to the rival hall (and the rival must not have been closer to our land than this) */nearRivalMeters:170,
 /** most halls the quest ladder asks for (the five-hall administrative cap) */maxHalls:5,
 /** a foundHall quest this close to one of our halls has no place to look (no site was suggested) */noPlaceMeters:20,
 /** one rival society in this many keeps a violent cult; one raider camp in this many is a cult camp */cultOneIn:3,
} as const;

export function emptyQuestsState():QuestsState{return{version:1,nextId:1,open:[],closed:[],ledger:emptyLedger(),credited:[],declined:[],lastOfferAt:-1e9,lastCheckAt:-1e9};}

const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x);
const str=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length>0&&x.length<=max;

export function sanitizeQuest(raw:unknown):Quest|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const r=raw as Record<string,unknown>;
 if(!int(r.id)||r.id<1||!(QUEST_KINDS as readonly string[]).includes(r.kind as string)||!(QUEST_STATUSES as readonly string[]).includes(r.status as string))return null;
 if(!str(r.title,80)||!str(r.text,400)||!fin(r.offeredAt)||!fin(r.x)||!fin(r.z)||!int(r.target)||!int(r.team)||!str(r.glory,40)||!fin(r.gloryMult))return null;
 const q:Quest={id:r.id,kind:r.kind as QuestKind,status:r.status as QuestStatus,title:r.title,text:r.text,offeredAt:Math.max(0,r.offeredAt),x:r.x,z:r.z,target:r.target,team:r.team,glory:r.glory,gloryMult:Math.max(0,Math.min(5,r.gloryMult))};
 if(fin(r.closedAt))q.closedAt=Math.max(0,r.closedAt);if(int(r.afterId))q.afterId=r.afterId;if(str(r.cult,60))q.cult=r.cult;
 return q;
}
function sanitizeLedger(raw:unknown):Ledger{
 const l=emptyLedger();if(!raw||typeof raw!=='object')return l;
 for(const k of STREAMS){const v=(raw as Record<string,unknown>)[k];if(fin(v)&&v>=0)l[k]=Math.min(1e5,v);}
 return l;
}
const ints=(x:unknown,max:number)=>Array.isArray(x)?x.filter(int).slice(-max):[];
/** Repairs state.quests in place; drops it when it is not a version 1 record. Never throws. */
export function sanitizeQuestsState(s:GameState){
 const raw=(s as {quests?:unknown}).quests;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete (s as {quests?:unknown}).quests;return;}
 const r=raw as Record<string,unknown>,seen=new Set<number>();
 const list=(x:unknown,max:number,status?:QuestStatus)=>(Array.isArray(x)?x:[]).map(sanitizeQuest).filter((q):q is Quest=>!!q&&(status===undefined?q.status!=='open':q.status===status)).filter(q=>!seen.has(q.id)&&!!seen.add(q.id)).slice(-max);
 const open=list(r.open,QUEST_RULES.maxOpen+1,'open'),closed=list(r.closed,QUEST_RULES.maxClosed);
 const top=Math.max(0,...open.map(q=>q.id),...closed.map(q=>q.id));
 s.quests={version:1,nextId:Math.max(int(r.nextId)&&r.nextId>0?r.nextId:1,top+1),open,closed,ledger:sanitizeLedger(r.ledger),credited:ints(r.credited,QUEST_RULES.maxCredited),
  declined:(Array.isArray(r.declined)?r.declined.filter((x):x is string=>str(x,40)):[]).slice(-QUEST_RULES.maxDeclined),
  lastOfferAt:fin(r.lastOfferAt)?r.lastOfferAt:-1e9,lastCheckAt:fin(r.lastCheckAt)?r.lastCheckAt:-1e9};
 const sites=sanitizeSiteState(r.sites);if(sites)s.quests.sites=sites;
}
