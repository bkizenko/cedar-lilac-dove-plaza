/**
 * Allegiance terms (DESIGN-languages-civs-settlements.md section 5.2). Pure: every term is a function of a plain HallView and a RealmContext,
 * with a declared range, a cause line and a lever the player can act on. Base 60; Allegiance = clamp(60 + sum of terms, 0, 100).
 * Player halls use distinct stages: unrest, loss of direct authority, then a disputed claim to independence at zero allegiance.
 * Extra term (Boris 21:57): 'frontier' (Frontier pressure) -6..+6. A claim next to a rival that is backed by guards holds the hall;
 * the same claim left bare drifts. Common threat (a hostile society within reach, +0..8) is a separate hold.
 */
import {BREAKAWAY_RULES,type Stage} from '../breakaways';
import {clamp01} from '../rulerCore';
import {CHARTER_DEFS,charterBonus,effectiveLevy,isTracked} from './charters';
import {overstretchPull} from './capacity';
import {TERM_IDS,TERM_RANGES,type Charter,type TermId,type TermValue} from './schema';

export const ALLEGIANCE_BASE=60;
export const routePressure=(m:number)=>Math.round(200*clamp01((m-BREAKAWAY_RULES.nearMeters)/(BREAKAWAY_RULES.farMeters-BREAKAWAY_RULES.nearMeters)))/10;
export const musterCost=(m:number,count:number)=>Math.min(10,Math.round(count*(1+routePressure(m)/10)));
export const TERM_RULES={levyPull:[0,-4,-10,-18],sizeFrom:.6,sizeTo:1.2,strangerShare:8,strangerDialect:4,aidFadeSeconds:900,leaderFadeSeconds:900,quarrelFadeSeconds:3600,
 frontierNear:60,frontierFar:180,ambitionFrom:40} as const;

/** What one hall looks like to the ledger. Everything 0..1 unless noted. Built by the runtime (S2) or by project.ts. */
export type HallView={
 charter:Charter;residents:number;capitalResidents:number;
 /** cached walking-cost metres to the capital */routeMetres:number;
 selfSufficiency:number;levy:number;musterAge?:number;musterCount?:number;
 hunger:number;raidedUnrelieved:boolean;expiredRequests:number;
 foreignShare:number;/** language distance to the capital, 0 when languages are off */dialectDistance:number;
 /** seated governor, or null */governor:{quality:number;ambition:number/* 0..100 */}|null;
 foreignInfluence:number;foreignPost:boolean;rivalDiplomacy:number;
 /** seconds since a coercion or broken promise; undefined = none */coercedAge?:number;
 armedResidents:number;armedNeeded:number;linkScore:number;kinSeat:boolean;
 /** seconds since goods were delivered from the capital, and how many units */aidAge?:number;aidGoods?:number;
 /** seconds since the leader stood within the hall's reach */leaderAge?:number;
 sharedWorks:number;hostileNear:number;legitimacy:number/* 0..100 */;
 /** metres to the nearest rival settlement (null = none known) and the hall's claim strength 0..1 (frontiers.ts frontierStatus.strength) */
 frontier:{rivalMeters:number|null;claimStrength:number};
};
/** Realm-wide inputs: halls the administration carries (hallLoad) against adminCapacity. */
export type RealmContext={load:number;capacity:number};
export type TermRow={id:TermId;kind:'pull'|'hold';value:number;min:number;max:number;cause:string;lever:string};
export type TermDef={id:TermId;label:string;kind:'pull'|'hold';lever:string};
export const TERM_DEFS:Record<TermId,TermDef>={
 distance:{id:'distance',label:'Distance',kind:'pull',lever:'build a road or bridge, found a hall between, move the capital'},
 overstretch:{id:'overstretch',label:'Overstretch',kind:'pull',lever:'seat a governor, change government, adopt the law code, release a hall'},
 size:{id:'size',label:'Size',kind:'pull',lever:'grow the capital, split the hall'},
 feedsItself:{id:'feedsItself',label:'Feeds itself',kind:'pull',lever:'none needed: this is the price of a healthy hall'},
 levy:{id:'levy',label:'Levy',kind:'pull',lever:'lower the levy'},
 neglect:{id:'neglect',label:'Neglect',kind:'pull',lever:'send food, send fighters, answer the request'},
 strangers:{id:'strangers',label:'Strangers',kind:'pull',lever:'time and a road link, a festival, mixed households'},
 ambitiousGovernor:{id:'ambitiousGovernor',label:'Ambitious governor',kind:'pull',lever:'replace them (a grievance if dismissed)'},
 courted:{id:'courted',label:'Courted',kind:'pull',lever:'fortify the claim, close the post, improve relations'},
 oldQuarrel:{id:'oldQuarrel',label:'Old quarrel',kind:'pull',lever:'wait, or concede'},
 governor:{id:'governor',label:'Governor',kind:'hold',lever:'appoint a better one'},
 garrison:{id:'garrison',label:'Garrison',kind:'hold',lever:'station fighters'},
 link:{id:'link',label:'Road or water link',kind:'hold',lever:'build a road, a bridge, a port at both ends'},
 kinSeat:{id:'kinSeat',label:'Kin seat',kind:'hold',lever:'seat a cadet of the ruling house'},
 aid:{id:'aid',label:'Aid',kind:'hold',lever:'send a caravan of goods'},
 leaderCame:{id:'leaderCame',label:'The leader came',kind:'hold',lever:'walk there'},
 sharedWorks:{id:'sharedWorks',label:'Shared works',kind:'hold',lever:'build a wonder or temple, hold festivals'},
 commonThreat:{id:'commonThreat',label:'Common threat',kind:'hold',lever:'none: danger binds'},
 legitimacy:{id:'legitimacy',label:'Legitimacy',kind:'hold',lever:'rule well'},
 charter:{id:'charter',label:'Charter',kind:'hold',lever:'chosen at founding; may be regranted'},
 frontier:{id:'frontier',label:'Frontier pressure',kind:'hold',lever:'station guards to raise claim strength, or fortify the post'},
};

const r1=(x:number)=>Math.round(x*10)/10;
const into=(id:TermId,v:number)=>{const [lo,hi]=TERM_RANGES[id];return r1(v<lo?lo:v>hi?hi:v);};
const row=(id:TermId,raw:number,cause:string):TermRow=>{const [min,max]=TERM_RANGES[id];return{id,kind:TERM_DEFS[id].kind,value:into(id,raw)||0,min,max,cause,lever:TERM_DEFS[id].lever};};
const pct=(x:number)=>`${Math.round(x*100)}%`;

/** Closeness of a rival frontier, 0 (none or far) to 1 (touching). frontiers.ts treats under 110 m as strong and under 180 m as mild. */
export function frontierCloseness(rivalMeters:number|null):number{
 if(rivalMeters===null||!Number.isFinite(rivalMeters))return 0;
 const R=TERM_RULES;return clamp01((R.frontierFar-rivalMeters)/(R.frontierFar-R.frontierNear));
}

/** All 21 terms for one hall, in TERM_IDS order. Pure. A zero term carries a cause line saying why it is zero. */
export function computeTerms(v:HallView,ctx:RealmContext):TermRow[]{
 const R=BREAKAWAY_RULES,T=TERM_RULES,m=v.routeMetres,lv=effectiveLevy(v.charter,v.levy);
 const dist=routePressure(m)/20;
 const ratio=v.capitalResidents>0?v.residents/v.capitalResidents:0,size=clamp01((ratio-T.sizeFrom)/(T.sizeTo-T.sizeFrom));
 const feeds=v.residents>=R.minResidents?clamp01(v.selfSufficiency):0;
 const selfGoverning=v.charter==='town';
 const neglectRaw=8*clamp01(v.hunger)+(v.raidedUnrelieved?5:0)+2*Math.max(0,v.expiredRequests);
 const stranger=T.strangerShare*clamp01(v.foreignShare)+T.strangerDialect*clamp01(v.dialectDistance);
 const amb=v.governor?clamp01((v.governor.ambition-T.ambitionFrom)/(100-T.ambitionFrom)):0;
 const court=clamp01(.7*clamp01(v.foreignInfluence)+(v.foreignPost?.3:0))*(.5+.5*clamp01(v.rivalDiplomacy));
 const quarrel=v.coercedAge===undefined?0:1-clamp01(v.coercedAge/T.quarrelFadeSeconds);
 const call=v.musterAge===undefined?0:musterCost(m,v.musterCount??0)*(1-clamp01(v.musterAge/T.aidFadeSeconds));
 const aid=v.aidAge===undefined?0:clamp01((v.aidGoods??0)/60)*(1-clamp01(v.aidAge/T.aidFadeSeconds));
 const came=v.leaderAge===undefined?0:1-clamp01(v.leaderAge/T.leaderFadeSeconds);
 const garrison=v.armedNeeded>0?clamp01(v.armedResidents/v.armedNeeded):0;
 const close=frontierCloseness(v.frontier.rivalMeters),claim=clamp01(v.frontier.claimStrength),frontier=close*(12*claim-6);
 const over=overstretchPull(ctx.load,ctx.capacity,v.charter);
 const out:TermRow[]=[
  row('distance',-(selfGoverning?10:20)*dist,dist>0?`${Math.round(m)} m of road from the capital`:'close to the capital'),
  row('overstretch',over,over<0?`the realm carries ${ctx.load} halls on capacity ${ctx.capacity}`:`within administrative capacity (${ctx.capacity})`),
  row('size',selfGoverning?0:-12*size,selfGoverning?'a chartered town can grow without challenging the capital':size>0?`${v.residents} residents against ${v.capitalResidents} at the capital`:'much smaller than the capital'),
  row('feedsItself',selfGoverning?0:-8*feeds,selfGoverning?'local production is part of its charter':feeds>0?`it feeds itself (${pct(feeds)})`:'it still leans on the capital'),
  row('levy',T.levyPull[lv],lv>0?`${['','light','normal','heavy'][lv]} levy`:'no levy'+(v.levy>lv?` (the ${v.charter} charter allows none higher)`:'')),
  row('neglect',-neglectRaw,neglectRaw>0?[v.hunger>0?'hunger here':'',v.raidedUnrelieved?'raided with no relief sent':'',v.expiredRequests>0?`${v.expiredRequests} request(s) left to expire`:''].filter(Boolean).join(', '):'nothing neglected'),
  row('strangers',-stranger,stranger>0?`${pct(clamp01(v.foreignShare))} of residents born elsewhere; dialect ${pct(clamp01(v.dialectDistance))} apart`:'residents are the capital\'s own'),
  row('ambitiousGovernor',-10*amb,amb>0?`the governor is ambitious (${Math.round(v.governor!.ambition)})`:v.governor?'the governor is content':'no governor to be ambitious'),
  row('courted',-10*court,court>0?`a foreign society's ${v.foreignPost?'post and ':''}influence reaches the hall`:'no foreign pull'),
  row('oldQuarrel',-10*quarrel-call,call>0?'recent military service, fading':quarrel>0?'an old coercion or broken promise, fading':'no old quarrel'),
  row('governor',v.governor?15*clamp01(v.governor.quality):0,v.governor?`governor of quality ${pct(clamp01(v.governor.quality))}`:'no governor seated here'),
  row('garrison',10*garrison,garrison>0?`${v.armedResidents} of ${v.armedNeeded} guards at hand`:'no armed residents backing the hall'),
  row('link',12*clamp01(v.linkScore),v.linkScore>0?`road or water link at ${pct(clamp01(v.linkScore))}`:'no worn road or port link'),
  row('kinSeat',v.kinSeat?8:0,v.kinSeat?'a member of the ruling house lives here':'no kin of the ruling house here'),
  row('aid',10*aid,aid>0?'goods lately sent from the capital, fading':'no recent aid'),
  row('leaderCame',6*came,came>0?'the leader came, fading':'the leader has not come lately'),
  row('sharedWorks',8*clamp01(v.sharedWorks),v.sharedWorks>0?'festivals, a wonder or a temple shared with the realm':'no shared works'),
  row('commonThreat',8*clamp01(v.hostileNear),v.hostileNear>0?'a hostile society within reach binds the hall to you':'no hostile society nearby'),
  row('legitimacy',12*clamp01(v.legitimacy/100),`the house's legitimacy is ${Math.round(v.legitimacy)}`),
  row('charter',charterBonus(v.charter),`${CHARTER_DEFS[v.charter].label} charter`),
  row('frontier',frontier,close<=0?'no rival frontier beside the hall':frontier>=0?`a rival ${Math.round(v.frontier.rivalMeters as number)} m away and the claim is backed (${pct(claim)})`:`a rival ${Math.round(v.frontier.rivalMeters as number)} m away and the claim is thin (${pct(claim)})`),
 ];
 return out;
}

export type HallEvaluation={tracked:boolean;terms:TermRow[];sum:number;allegiance:number;pressure:number;top:TermRow[]};
/** The largest non-zero terms by size, for the three-line summary on cards. */
export const topTerms=(terms:readonly TermRow[],n=3):TermRow[]=>terms.filter(t=>t.value!==0).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value)||TERM_IDS.indexOf(a.id)-TERM_IDS.indexOf(b.id)).slice(0,n);
/** Sum of terms around the base, clamped. */
export const allegianceOf=(sum:number):number=>Math.round(Math.max(0,Math.min(100,ALLEGIANCE_BASE+sum))*10)/10;
/** Pressure fed to stageStep: 1 - allegiance/100. */
export const pressureFromAllegiance=(a:number):number=>1-a/100;
/** Unrest is not secession. Only zero allegiance can advance to actual breakaway.
 * Separate thresholds and hysteresis prevent ordinary fluctuations changing control. */
export const PLAYER_STAGE_RULES={restive:45,autonomous:20,breakaway:0,recovery:10,zeroSeconds:300} as const;
export function stageFor(cur:Stage,allegiance:number):Stage{
 const R=PLAYER_STAGE_RULES;
 switch(cur){
  case 'loyal':return allegiance<=R.restive?'restive':'loyal';
  case 'restive':return allegiance<=R.autonomous?'autonomous':allegiance>R.restive+R.recovery?'loyal':'restive';
  case 'autonomous':return allegiance<=0?'breakaway':allegiance>R.autonomous+R.recovery?'restive':'autonomous';
  case 'breakaway':return allegiance>0?'autonomous':'breakaway';
 }
}
/** A mature, sustainable town with a real grievance or distinct regional interests
 * can make an independence claim, but only after sustained zero allegiance. */
export function independenceReady(v:HallView,age:number,zeroFor:number):boolean{
 const grievance=v.raidedUnrelieved||v.expiredRequests>0||v.hunger>=.35||
  v.coercedAge!==undefined&&v.coercedAge<900||v.foreignPost&&v.foreignInfluence>=.5;
 const distinct=v.dialectDistance>=.25||v.foreignShare>=.35||
  (v.governor?.ambition??0)>=70;
 const detached=v.routeMetres>=400&&v.linkScore<.35&&(v.aidAge===undefined||v.aidAge>=900)&&!v.kinSeat;
 return age>=600&&zeroFor>=PLAYER_STAGE_RULES.zeroSeconds&&v.residents>=BREAKAWAY_RULES.minResidents&&
  v.selfSufficiency>=.5&&(grievance||detached&&distinct);
}

/** Full evaluation. An untracked hall (daughter city; outpost under 6 residents) has no politics: no terms, Allegiance 100, no pressure. */
export function evaluateHall(v:HallView,ctx:RealmContext):HallEvaluation{
 if(!isTracked(v.charter,v.residents))return{tracked:false,terms:[],sum:0,allegiance:100,pressure:0,top:[]};
 const terms=computeTerms(v,ctx),sum=r1(terms.reduce((t,x)=>t+x.value,0)),allegiance=allegianceOf(sum);
 return{tracked:true,terms,sum,allegiance,pressure:pressureFromAllegiance(allegiance),top:topTerms(terms)};
}
export const toTermValues=(terms:readonly TermRow[]):TermValue[]=>terms.map(t=>({id:t.id,value:t.value}));
