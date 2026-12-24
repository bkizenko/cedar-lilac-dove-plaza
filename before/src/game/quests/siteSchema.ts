/**
 * Site quests (Q2): places and people scattered over the world that the player finds by exploring and answers by sending people.
 *
 * Saved inside state.quests as the optional field `sites`; absent means none are placed yet (they are created on the first review of a
 * quests game). Games without state.quests, and every seeded default world, never see any of this. The sanitizer repairs or drops
 * records and never rejects a save. SAVE_VERSION is unchanged. Everything is deterministic: hashes of the world seed, never Math.random.
 */
export const SITE_STATUSES=['open','party','done','passed','failed'] as const;
export type SiteStatus=typeof SITE_STATUSES[number];
export const GRADES=['good','fair','bad'] as const;
export type Grade=typeof GRADES[number];
export const PARTY_PHASES=['out','work'] as const;
export type PartyPhase=typeof PARTY_PHASES[number];

export type Site={
 id:number;/** template id (siteDefs.ts) */tmpl:string;x:number;z:number;
 /** the society whose people the matter concerns (0 = nobody: wild ground or a lone person); `other` is the second hamlet's society in a quarrel */actor:number;other?:number;
 /** a stable number for this site: its rolls and its wording come from it */seed:number;status:SiteStatus;
 /** heard of as a rumour (vague bearing only) / found on explored ground */heard?:boolean;seen?:boolean;seenAt?:number;
 closedAt?:number;/** the society that settled it (0 = the player) */by?:number;approach?:string;grade?:Grade;/** what happened, in plain words */outcome?:string;partyId?:number;
};
export type SiteParty={id:number;siteId:number;approach:string;members:number[];startedAt:number;phase:PartyPhase;arrivedAt?:number;doneAt?:number;
 /** goods the party carries to the site, already taken from the stores */goods?:{food?:number;wood?:number;stone?:number;item?:string;itemN?:number}};
export type SiteLog={at:number;text:string;siteId?:number;x?:number;z?:number};
export type SiteStats={solved:number;failed:number;passed:number;copied:number;rival:number};
export type SiteState={
 version:1;placed:boolean;nextId:number;nextPartyId:number;sites:Site[];parties:SiteParty[];log:SiteLog[];
 lastReviewAt:number;/** last time each rival society took on a site (key: team) */lastAi:Record<string,number>;stats:SiteStats;
};
export const SITE_RULES={
 version:1,maxSites:40,maxParties:3,maxLog:40,maxMembers:6,minMembers:1,
 /** about this many sites in a world of 1560 m, scaled by size; the first few are placed near the start so the early game has something to find */perWorld:16,nearStart:5,nearMin:130,nearMax:430,
 tries:70,edgePad:70,spacing:95,fromCamp:60,fromHall:50,
 /** a party this close to the site has arrived; the rest are waited for this long; a party that never arrives is recalled after timeoutSeconds */arriveMeters:16,waitSeconds:70,timeoutSeconds:1100,
 /** the review runs this often (game seconds) */reviewSeconds:5,
 /** a rumour is heard of a site within this many metres of anything of ours, or of a society we have met */rumourMeters:340,
 /** a rival society takes on at most one site per this many seconds, from sites within this reach of its seat; it needs this many adults */aiGapSeconds:420,aiReach:340,aiAdults:6,
 /** at most this many of one template in a world */perTemplate:2,
} as const;

export const emptySiteState=():SiteState=>({version:1,placed:false,nextId:1,nextPartyId:1,sites:[],parties:[],log:[],lastReviewAt:-1e9,lastAi:{},stats:{solved:0,failed:0,passed:0,copied:0,rival:0}});

const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x);
const str=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length>0&&x.length<=max;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const inList=<T extends string>(l:readonly T[],x:unknown):x is T=>typeof x==='string'&&(l as readonly string[]).includes(x);

export function sanitizeSite(raw:unknown):Site|null{
 if(!obj(raw))return null;const r=raw;
 if(!int(r.id)||r.id<1||!str(r.tmpl,40)||!fin(r.x)||!fin(r.z)||!int(r.actor)||r.actor<0||r.actor>1000||!int(r.seed)||!inList(SITE_STATUSES,r.status))return null;
 const s:Site={id:r.id,tmpl:r.tmpl,x:r.x,z:r.z,actor:r.actor,seed:r.seed>>>0,status:r.status};
 if(int(r.other)&&r.other>0&&r.other<=1000)s.other=r.other;if(r.heard===true)s.heard=true;if(r.seen===true)s.seen=true;if(fin(r.seenAt))s.seenAt=Math.max(0,r.seenAt);
 if(fin(r.closedAt))s.closedAt=Math.max(0,r.closedAt);if(int(r.by)&&r.by>=0&&r.by<=1000)s.by=r.by;if(str(r.approach,24))s.approach=r.approach;if(inList(GRADES,r.grade))s.grade=r.grade;
 if(str(r.outcome,300))s.outcome=r.outcome;if(int(r.partyId)&&r.partyId>0)s.partyId=r.partyId;
 return s;
}
export function sanitizeParty(raw:unknown):SiteParty|null{
 if(!obj(raw))return null;const r=raw;
 if(!int(r.id)||r.id<1||!int(r.siteId)||r.siteId<1||!str(r.approach,24)||!Array.isArray(r.members)||!fin(r.startedAt)||!inList(PARTY_PHASES,r.phase))return null;
 const members=[...new Set(r.members.filter(int))].slice(0,SITE_RULES.maxMembers);if(!members.length)return null;
 const p:SiteParty={id:r.id,siteId:r.siteId,approach:r.approach,members,startedAt:Math.max(0,r.startedAt),phase:r.phase};
 if(fin(r.arrivedAt))p.arrivedAt=Math.max(0,r.arrivedAt);if(fin(r.doneAt))p.doneAt=Math.max(0,r.doneAt);
 if(obj(r.goods)){const g=r.goods,n=(v:unknown)=>fin(v)&&v>0?Math.min(500,Math.floor(v)):undefined;const out:NonNullable<SiteParty['goods']>={};
  const f=n(g.food),w=n(g.wood),s=n(g.stone),i=n(g.itemN);if(f)out.food=f;if(w)out.wood=w;if(s)out.stone=s;if(i&&str(g.item,24)){out.item=g.item;out.itemN=i;}p.goods=out;}
 return p;
}
const uniq=<T>(xs:T[],key:(x:T)=>number)=>{const s=new Set<number>();return xs.filter(x=>!s.has(key(x))&&!!s.add(key(x)));};
/** Returns a repaired SiteState, or undefined when the record is absent or not version 1. Never throws. */
export function sanitizeSiteState(raw:unknown):SiteState|undefined{
 if(!obj(raw)||raw.version!==1)return undefined;const arr=(x:unknown)=>Array.isArray(x)?x:[];
 const sites=uniq(arr(raw.sites).map(sanitizeSite).filter((s):s is Site=>!!s),s=>s.id).slice(0,SITE_RULES.maxSites);
 const ids=new Set(sites.map(s=>s.id));
 const parties=uniq(arr(raw.parties).map(sanitizeParty).filter((p):p is SiteParty=>!!p&&ids.has(p.siteId)),p=>p.id).slice(0,SITE_RULES.maxParties);
 // a site that says a party is out, with no party to match, is open again; a party with no matching site is dropped above
 const live=new Set(parties.map(p=>p.siteId));for(const s of sites){if(s.status==='party'&&!live.has(s.id)){s.status='open';delete s.partyId;}}
 const log:SiteLog[]=[];for(const e of arr(raw.log)){if(!obj(e)||!fin(e.at)||!str(e.text,300))continue;const l:SiteLog={at:Math.max(0,e.at),text:e.text};if(int(e.siteId))l.siteId=e.siteId;if(fin(e.x)&&fin(e.z)){l.x=e.x;l.z=e.z;}log.push(l);}
 const lastAi:Record<string,number>={};if(obj(raw.lastAi))for(const [k,v] of Object.entries(raw.lastAi)){if(/^\d{1,3}$/.test(k)&&fin(v))lastAi[k]=v;if(Object.keys(lastAi).length>=64)break;}
 const st=obj(raw.stats)?raw.stats:{},n=(k:string)=>fin(st[k])&&(st[k] as number)>=0?Math.min(1e6,Math.floor(st[k] as number)):0;
 return{version:1,placed:raw.placed===true,nextId:Math.max(int(raw.nextId)&&raw.nextId>0?raw.nextId:1,1+Math.max(0,...sites.map(s=>s.id))),
  nextPartyId:Math.max(int(raw.nextPartyId)&&raw.nextPartyId>0?raw.nextPartyId:1,1+Math.max(0,...parties.map(p=>p.id))),sites,parties,log:log.slice(-SITE_RULES.maxLog),
  lastReviewAt:fin(raw.lastReviewAt)?raw.lastReviewAt:-1e9,lastAi,stats:{solved:n('solved'),failed:n('failed'),passed:n('passed'),copied:n('copied'),rival:n('rival')}};
}
