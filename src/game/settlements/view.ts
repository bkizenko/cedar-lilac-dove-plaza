/**
 * Package S4: pure view models for the settlements UI (hall panel, volunteer-party offers, hall decisions, route gaps, frontier claims,
 * founding card). Reads a live Game; never mutates it. Every function returns null or an empty list when state.settlements is absent,
 * so a UI built on them renders nothing for a game without the feature. Text is addressed to the player ("your hall", "you").
 * Where a thing sits on the map it carries a bearing and distance from `origin` (the camera or the capital), so it reads in first-person
 * walk mode too, where a map jump means nothing.
 */
import type {Game} from '../sim';
import type {Stage} from '../breakaways';
import {personName} from '../people';
import {planStatus} from '../construction';
import {hearthLedger,crowdedLabel,type HallHearth} from './hearthCap';
import {CHARTER_DEFS,isTracked,effectiveLevy,OUTPOST_POLITICS_RESIDENTS} from './charters';
import {TERM_DEFS} from './terms';
import {TERM_RANGES,CHARTERS,type Charter,type HallRecord,type TermId} from './schema';
import {SPECIALITY_IDS,SPECIALITY_LABELS,SPECIALITY_RULES,specialityFamily,type SpecialityId} from './speciality';
import {offeredPurposes,purposeOf,GOOD_NAME,type Good} from './purpose';
import {townRoadLine} from './townRuns';
import {hallAnswerPending,choiceLabels,optionId as hallOptionId,type HallChoice} from './decisions';
import {distantTownSite,waitingParties,partyOptionId,PARTY_CHOICES,VOLUNTEER_RULES,type PartyChoice} from './volunteers';
import {gapViews,usedRouteGaps,GAP_RULES} from './routeGap';
import {CLAIM_RULES} from './frontierClaim';
import {foundingCard,cardProjection,FOUNDING_RULES,hallRequirements,canBuildHall,type FoundingCard} from './foundingCard';
import {MOTIVE_DEFS} from '../motives/index';
import type {Projection} from './project';
import type {FrontierClaim,VolunteerParty} from './incentivesState';

type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const COMPASS=['east','south-east','south','south-west','west','north-west','north','north-east'];
/** Compass word of `to` seen from `from` (x east, z south). */
export const compassOf=(from:P,to:P)=>{const a=Math.atan2(to.z-from.z,to.x-from.x);return COMPASS[((Math.round(a/(Math.PI/4))%8)+8)%8];};
export type Where={x:number;z:number;meters:number;compass:string;text:string};
export function whereOf(from:P,to:P):Where{const meters=Math.round(dist(from,to));return{x:to.x,z:to.z,meters,compass:compassOf(from,to),text:meters<12?'right here':`${meters} m ${compassOf(from,to)}`};}
const capitalPoint=(g:Game):P=>{const st=g.state.settlements,b=g.state.buildings.find(x=>x.id===st?.capital&&x.type==='townhall')??g.state.buildings.find(x=>x.team===0&&x.type==='townhall');return b?{x:b.x,z:b.z}:g.campOf(0);};
/** "40 s", "5 min": coarse, for expiries. */
export const spanLabel=(seconds:number)=>{const s=Math.max(0,Math.round(seconds));return s<90?`${s} s`:`${Math.round(s/60)} min`;};
const hallName=(g:Game,hall:number)=>g.state.communities?.find(c=>c.hall===hall)?.name??'A hall';
const rivalName=(g:Game,team:number)=>g.tribe(team)?.name??`society ${team}`;

/** What each stage of strain means for the player, in the player's terms. */
export const STAGE_LABEL:Record<Stage,string>={loyal:'Loyal',restive:'Restive',autonomous:'Withholding levy',breakaway:'Breaking away'};
export const STAGE_LINE:Record<Stage,string>={
 loyal:'Part of your realm; local work can govern itself.',restive:'People grumble. Orders are slower and it may refuse the levy.',
 autonomous:'Still part of your realm. It withholds tribute until its grievances ease.',breakaway:'Claims independence. Your decision is needed.'};
export type AllegianceBand='secure'|'wavering'|'strained'|'failing';
/** Match the actual unrest, autonomy and zero-allegiance thresholds. */
export const allegianceBand=(a:number):AllegianceBand=>a>45?'secure':a>20?'wavering':a>0?'strained':'failing';
export const LEVY_LABEL=['No levy','Light levy','Normal levy','Heavy levy'] as const;

export type TermLine={id:TermId;label:string;kind:'pull'|'hold';value:number;text:string;lever:string;/** 0..1 of the term's own range */size:number};
const termText=(label:string,v:number)=>`${label} ${v>0?'+':''}${v}`;
/** The stored terms of a hall, largest first, each with the thing the player can do about it. */
export function termLines(rec:Pick<HallRecord,'terms'>,limit=8):TermLine[]{
 return rec.terms.filter(t=>t.value!==0).map(t=>{const d=TERM_DEFS[t.id],[lo,hi]=TERM_RANGES[t.id],span=Math.max(Math.abs(lo),Math.abs(hi))||1;
  return{id:t.id,label:d.label,kind:t.value<0?'pull' as const:'hold' as const,value:t.value,text:termText(d.label,t.value),lever:d.lever,size:Math.min(1,Math.abs(t.value)/span)};})
  .sort((a,b)=>Math.abs(b.value)-Math.abs(a.value)||a.id.localeCompare(b.id)).slice(0,limit);
}

export type HallDecision={hall:number;stage:'autonomous'|'breakaway';expiresIn:number|null;options:{id:string;choice:HallChoice;label:string}[]};
export type HallRow={hall:number;name:string;capital:boolean;charter:Charter|null;charterLabel:string;charterLine:string;
 civic:HallHearth['civic'];residents:number;capacity:number;ceiling:number;crowded:boolean;crowdedLine:string;room:number;
 /** null for the capital, an untracked outpost and a daughter */allegiance:number|null;band:AllegianceBand|null;stage:Stage|null;stageLabel:string;stageLine:string;
 politics:boolean;terms:TermLine[];levy:string;
 speciality:{id:SpecialityId|null;label:string;options:{id:SpecialityId;label:string}[]}|null;specialityLine:string;
 /** what the town is there for; null for the capital */purpose:{id:Good|'all'|null;now:string;options:{id:Good|'all';label:string}[];road:string}|null;
 decision:HallDecision|null;where:Where;resolution:string|null};

function decisionOf(g:Game,rec:HallRecord):HallDecision|null{
 if(rec.stage!=='autonomous'&&rec.stage!=='breakaway')return null;
 if(!hallAnswerPending(g,rec))return null;
 const expiresIn=rec.stage==='breakaway'?Math.ceil(rec.decision!.expiresAt-g.state.time):null;
 return{hall:rec.hall,stage:rec.stage,expiresIn,
  options:choiceLabels(g,rec.stage).filter(o=>o.id!=='wait').map(o=>({id:hallOptionId(rec.hall,o.id),choice:o.id,label:o.label}))};
}
export const purposeOptions=(goods:readonly Good[]):{id:Good|'all';label:string}[]=>[...goods.map(id=>({id,label:GOOD_NAME[id]})),{id:'all' as const,label:GOOD_NAME.all}];
export function townPurposeRow(g:Game,hall:number):HallRow['purpose']{
 const b=g.state.buildings.find(x=>x.id===hall);if(!b)return null;const now=purposeOf(b),set=b.townPurpose?.by==='ruler'?b.townPurpose.good:null,offer=offeredPurposes(g,b);
 if(set&&set!=='all'&&!offer.includes(set))offer.push(set);return{id:set,now:now?GOOD_NAME[now]:'',options:purposeOptions(offer),road:townRoadLine(g,b)};
}
/** One row per finished player hall, the capital first. Pure read. Empty when settlements are off. */
export function hallRows(g:Game,origin?:P):HallRow[]{
 const st=g.state.settlements;if(!st)return[];
 const from=origin??capitalPoint(g),out:HallRow[]=[];
 for(const h of hearthLedger(g,0)){
  const rec=st.halls.find(r=>r.hall===h.hall),charter=rec?.charter??null,def=charter?CHARTER_DEFS[charter]:null,tracked=!!rec&&isTracked(rec.charter,h.residents);
  const fam=rec?specialityFamily(rec.speciality):undefined;
  const stage=rec&&tracked?rec.stage:null;
  out.push({hall:h.hall,name:h.name,capital:h.capital,charter,charterLabel:h.capital?'Capital':def?.label??'Hall',charterLine:def?def.control:'Your first hall: the others answer to it.',
   civic:h.civic,residents:h.residents,capacity:h.capacity,ceiling:h.ceiling,crowded:h.crowded,crowdedLine:crowdedLine(h),room:h.room,
   allegiance:rec&&tracked?Math.round(rec.allegiance):null,band:rec&&tracked?allegianceBand(rec.allegiance):null,stage,
   stageLabel:stage?STAGE_LABEL[stage]:'',stageLine:stage?STAGE_LINE[stage]:h.capital?'':rec&&!tracked&&rec.charter==='outpost'?`An outpost under ${OUTPOST_POLITICS_RESIDENTS} people has no politics yet.`:'',
   politics:tracked,terms:rec&&tracked?termLines(rec):[],levy:rec&&tracked?LEVY_LABEL[effectiveLevy(rec.charter,rec.levy)]:'',
   speciality:h.capital||!rec?null:{id:fam??null,label:fam?SPECIALITY_LABELS[fam]:'General · self-sufficient',options:SPECIALITY_IDS.map(id=>({id,label:SPECIALITY_LABELS[id]}))},
   purpose:h.capital||!rec?null:townPurposeRow(g,h.hall),
   specialityLine:fam?`Work of this kind near the hall goes ${Math.round((SPECIALITY_RULES.timeMultiplier-1)*100)}% faster.`:'Prioritizes local farms, gathering, fishing and hunting.',
   decision:rec?decisionOf(g,rec):null,where:whereOf(from,h),resolution:rec?.resolution==='tributary'?'Governs itself and pays you a light levy':null});
 }
 return out.sort((a,b)=>Number(b.capital)-Number(a.capital)||a.hall-b.hall);
}
/** "Crowded: 27 of 24. Growth here has stopped." or "" while there is room. */
export const crowdedLine=(h:HallHearth)=>h.crowded?`${crowdedLabel(h)}. Growth here has stopped; more housing lifts the cap.`:'';

export type PartyOption={choice:PartyChoice;id:string;label:string;disabled?:boolean;reason?:string};
export type PartyOffer={id:number;hall:number;hallName:string;motive:'land'|'exile';motiveLabel:string;reason:string;people:number;leader:string;
 expiresIn:number;site:Where|null;requirements:string;options:PartyOption[]};
/** Label of each answer for a party, first person, with its cost where it has one. */
export function partyOptionLabels():Record<PartyChoice,string>{
 return{'found-colony':'Found a colony: they build it, you give the orders','found-town':'Found a chartered town: +10 allegiance, it runs itself','found-daughter':'Found a daughter city: independent, same tongue',
  elsewhere:'House them in another hall',refuse:`Refuse: unrest rises`};
}
/** Waiting volunteer parties with every answer the player has, and why one is unavailable. */
export function partyOffers(g:Game,origin?:P):PartyOffer[]{
 const st=g.state.settlements;if(!st?.parties?.length)return[];
 const from=origin??capitalPoint(g),rows=hearthLedger(g,0);
 return waitingParties(g).map(p=>offerOf(g,p,rows,from)).sort((a,b)=>a.expiresIn-b.expiresIn||a.id-b.id);
}
/** Preview an alternate foundation bill without changing the party or its deadline. */
export function partyAtSite(g:Game,id:number,site:P,from?:P){
 const p=g.state.settlements?.parties?.find(p=>p.id===id);
 if(p)return offerOf(g,{...p,reason:p.reason.split(' They would settle ')[0],site,manualSite:true},hearthLedger(g,0),from??capitalPoint(g));
}
function offerOf(g:Game,p:VolunteerParty,rows:HallHearth[],from:P):PartyOffer{
 if(p.site&&!p.manualSite&&!distantTownSite(g,p.site))p={...p,site:undefined,reason:p.reason.split(' They would settle ')[0]};
 const bill=hallRequirements(g,p.site),ready=g.state.units.some(u=>p.members.includes(u.id)&&canBuildHall(g,u));
 const requirements=bill.line+(ready?'':' The party will wait for a builder to finish work.');
 const labels=partyOptionLabels(),elsewhereRoom=rows.filter(r=>r.hall!==p.hall).reduce((n,r)=>n+r.room,0),people=p.members.length;
 const opts:PartyOption[]=PARTY_CHOICES.filter(c=>c!=='elsewhere'||p.motive==='land').map(c=>{
  const o:PartyOption={choice:c,id:partyOptionId(p.id,c),label:labels[c]};
  if(c==='elsewhere'&&elsewhereRoom<people){o.disabled=true;o.reason=`Only ${elsewhereRoom} places free in your other halls for ${people} people`;}
  if(c.startsWith('found-')){
   o.reason=requirements;
   if(!p.site||bill.issue||bill.short||!ready)o.label=o.label.replace('Found a','Queue a');
  }
  return o;});
 const leader=g.state.units.find(u=>u.id===p.leader);
 return{id:p.id,requirements,hall:p.hall,hallName:hallName(g,p.hall),motive:p.motive,motiveLabel:p.motive==='land'?'Land hunger':'Exile',reason:p.reason,people,
  leader:leader?personName(leader):'',expiresIn:Math.ceil(p.expiresAt-g.state.time),site:p.site?whereOf(from,p.site):null,options:opts};
}

export type SettlementProgress={key:string;label:string;detail:string;where:Where|null};
/** Signed charters and real building plans, visible before a hall is finished. */
export function settlementProgress(g:Game,origin?:P):SettlementProgress[]{
 const st=g.state.settlements;if(!st)return[];
 const from=origin??capitalPoint(g),out:SettlementProgress[]=[];
 for(const p of st.parties??[]){
  if(!p.approved)continue;
  const leader=g.state.units.find(u=>u.id===p.leader);
  out.push({key:'approved-'+p.id,label:CHARTER_DEFS[p.approved].label+' · '+(leader?personName(leader):p.members.length+' settlers'),
   detail:p.survey?(p.waitingFor??'Scouting for a town site'):(p.waitingFor??'Waiting to depart.')+' Automatic retry in '+spanLabel(Math.max(0,(p.retryAt??0)-g.state.time))+'.',where:p.site?whereOf(from,p.site):null});
 }
 for(const b of g.state.buildings){
  if(b.type!=='townhall'||b.team!==0||b.hp<=0||g.finished(b))continue;
  const rec=st.halls.find(h=>h.hall===b.id);if(!rec)continue;
  const people=g.state.units.filter(u=>u.hp>0&&u.team===0&&u.homeHall===b.id);
  const lead=people.find(u=>u.buildOrder===b.id||u.sitePreparationId===b.id)??people[0];
  out.push({key:'site-'+b.id,label:CHARTER_DEFS[rec.intent??rec.charter].label+' · '+(lead?personName(lead)+' · ':'')+people.length+' settlers',
   detail:(b.settlerOrigin===0?'Waiting for settlers or a route · ':people.length&&!people.some(u=>u.buildOrder===b.id||u.sitePreparationId===b.id)?'Reassigning founders · ':'')+planStatus(g,b),where:whereOf(from,b)});
 }
 return out;
}

export type GapLine={key:string;rival:string;open:boolean;gap:number;turnedBack:number;completed:number;text:string;where:Where};
/** Red route gaps: where carriers turned back, whether shelter has since closed them. Closed ones stay a while as a record. */
export function gapLines(g:Game,origin?:P):GapLine[]{
 if(!g.state.settlements)return[];const from=origin??capitalPoint(g);
 return gapViews(g).sort((a,b)=>Number(b.open)-Number(a.open)||b.at-a.at).map(m=>{
  const rival=rivalName(g,m.team);
  return{key:m.key,rival,open:m.open,gap:Math.round(m.gap),turnedBack:m.turnedBack,completed:m.completed??0,where:whereOf(from,m),
   text:m.open?`No shelter for ${Math.round(m.gap)} m on the road to ${rival}: ${m.turnedBack} caravan${m.turnedBack===1?'':'s'} turned back. A hall, post or waystation here would let them through.`
    :`Shelter now spans the road to ${rival}.${m.completed?` ${m.completed} caravan${m.completed===1?'':'s'} have crossed since.`:''}`};});
}
/** Warnings for roads in use that cannot be crossed right now (before a carrier is lost to it). Capped. */
export function liveGapWarnings(g:Game,limit=4):string[]{
 if(!g.state.settlements)return[];
 return usedRouteGaps(g,0).filter(r=>!r.crossable).slice(0,limit).map(r=>`The road to ${rivalName(g,r.dest)} has a ${r.gap} m stretch without shelter; carriers will turn back (limit ${Math.round(GAP_RULES.maxGapMetres)} m).`);
}

export type ClaimStanding='held'|'contested'|'thin'|'pressed';
export type ClaimLine={site:number;kind:'hall'|'post';place:string;rival:string;standing:ClaimStanding;standingLabel:string;strength:number;guards:number;needed:number;first:boolean;
 toll:number;text:string;where:Where;thinFor:number|null};
const STANDING_LABEL:Record<ClaimStanding,string>={held:'Held',contested:'Short of holding',thin:'Thin',pressed:'Pressed'};
/** Standing of a stored claim. pressed beats everything; held is the stored holds flag; thin is the stored timer. */
export function claimStandingOf(c:Pick<FrontierClaim,'holds'|'pressedAt'|'thinSince'|'strength'>):ClaimStanding{
 if(c.pressedAt!==undefined)return'pressed';if(c.holds)return'held';if(c.thinSince!==undefined||c.strength<CLAIM_RULES.thinStrength)return'thin';return'contested';
}
export function claimLines(g:Game,origin?:P):ClaimLine[]{
 const cs=g.state.settlements?.claims;if(!cs?.length)return[];const from=origin??capitalPoint(g),now=g.state.time;
 return cs.map(c=>{
  const place=c.kind==='hall'?hallName(g,c.site):'Frontier post',rival=rivalName(g,c.rival),standing=claimStandingOf(c),thinFor=c.thinSince!==undefined?Math.round(now-c.thinSince):null;
  const text=standing==='held'?`Held against the ${rival}: they cannot settle within ${CLAIM_RULES.blockMeters} m and their raids must pass it.${c.toll?` Tolls so far: ${c.toll} wood.`:''}`
   :standing==='pressed'?`The ${rival} press on it with ${c.guards} of ${c.needed} guards. It shields nothing until you garrison it.`
   :standing==='thin'?`${c.guards} of ${c.needed} guards.${thinFor!==null?` Thin for ${spanLabel(thinFor)}; at ${spanLabel(CLAIM_RULES.thinGraceSeconds)} it is pressed.`:''}`
   :`${c.guards} of ${c.needed} guards: more would let it hold.`;
  return{site:c.site,kind:c.kind,place,rival,standing,standingLabel:STANDING_LABEL[standing],strength:Math.round(c.strength*100),guards:c.guards,needed:c.needed,first:c.first,toll:c.toll??0,text,where:whereOf(from,c),thinFor};
 }).sort((a,b)=>['pressed','thin','contested','held'].indexOf(a.standing)-['pressed','thin','contested','held'].indexOf(b.standing)||a.site-b.site);
}

export type SettlementsView={halls:HallRow[];parties:PartyOffer[];decisions:HallDecision[];gaps:GapLine[];gapWarnings:string[];claims:ClaimLine[];
 /** things waiting on an answer, for the handle's badge */pending:number;/** alarms: pressed claims, open gaps */alarms:number};
/** Everything the Halls panel shows. null when state.settlements is absent: the panel renders nothing. */
export function settlementsView(g:Game,origin?:P):SettlementsView|null{
 if(!g.state.settlements)return null;
 const halls=hallRows(g,origin),parties=partyOffers(g,origin),decisions=halls.flatMap(h=>h.decision?[h.decision]:[]),gaps=gapLines(g,origin),claims=claimLines(g,origin);
 return{halls,parties,decisions,gaps,gapWarnings:liveGapWarnings(g),claims,pending:parties.length+decisions.length,
  alarms:claims.filter(c=>c.standing==='pressed').length+gaps.filter(x=>x.open).length+halls.filter(h=>h.stage==='autonomous'||h.stage==='breakaway').length};
}
/** Cheap badge for the collapsed handle: no hearth ledger, no measures. */
export function settlementsBadge(g:Game):{pending:number;alarms:number}|null{
 const st=g.state.settlements;if(!st)return null;
 return{pending:waitingParties(g).length+st.halls.filter(h=>hallAnswerPending(g,h)).length,
  alarms:(st.claims?.filter(c=>c.pressedAt!==undefined).length??0)+(st.gaps?.filter(m=>m.closedAt===undefined).length??0)};
}

// ---- founding card ----
export type CharterOption={charter:Charter;label:string;model:string;control:string;tracked:boolean;allegiance:number|null;band:AllegianceBand|null;stage:Stage|null;stageLabel:string;
 summary:string;bonus:number;othersLose:number;beyondCapacity:boolean;recommended:boolean;warn:string};
export type FoundingView={spot:P;where:Where;why:{code:string;name:string;percent:number;cause:string}[];none:string|null;frontier:string[];stakes:string[];
 party:{people:number;adults:string;note:string};routeMetres:number;routeLine:string;speciality:{id:SpecialityId;label:string};purposes:{id:Good|'all';label:string}[];
 charters:CharterOption[];issue:string|null};
/** The "recommended" charter: the best projected allegiance among the tracked ones, ties to the plainer charter (colony, town, outpost). */
export function recommendedCharter(projections:readonly Projection[]):Charter|null{
 let best:Projection|undefined;for(const p of projections){if(!p.tracked)continue;if(!best||p.allegiance>best.allegiance)best=p;}return best?.charter??null;
}
/** The founding card at a spot, shaped for the screen. Throttle callers: it measures every motive (design budget under 2 ms). */
export function foundingView(g:Game,spot:P,opts:{party?:number[];origin?:P}={}):FoundingView|null{
 if(!g.state.settlements)return null;
 let card:FoundingCard;try{card=foundingCard(g,spot,opts.party?{party:opts.party}:{});}catch{return null;}
 const rec=recommendedCharter(card.projections),people=card.party.map(id=>g.state.units.find(u=>u.id===id)).filter(u=>!!u);
 const adults=people.filter(u=>u!.type==='worker'&&u!.ageT>=0).slice(0,3).map(u=>personName(u!));
 const bill=hallRequirements(g,spot),issue=bill.issue||g.placementIssue('townhall',spot.x,spot.z,0)||null;
 return{spot,where:whereOf(opts.origin??capitalPoint(g),spot),
  why:card.why.map(m=>({code:m.code,name:m.name,percent:Math.round(m.score*100),cause:m.cause})),none:card.none??null,
  frontier:card.frontier.map(f=>f.text),stakes:card.stakes,
  party:{people:card.party.length,adults:adults.join(', '),note:card.party.length?bill.line+' '+`${card.party.length} people set out${adults.length?`, led by ${adults[0]}`:''}.`:'Nobody is free to go.'},
  routeMetres:Math.round(card.routeMetres),routeLine:card.routeMetres>0?`About ${Math.round(card.routeMetres)} m of walking from your capital.`:'',speciality:card.speciality,purposes:purposeOptions(card.purposes),
  charters:CHARTERS.map(c=>charterOption(c,cardProjection(card,c),c===rec)),issue};
}
function charterOption(c:Charter,p:Projection,recommended:boolean):CharterOption{
 const d=CHARTER_DEFS[c];
 return{charter:c,label:d.label,model:d.model,control:d.control,tracked:p.tracked,allegiance:p.tracked?Math.round(p.allegiance):null,band:p.tracked?allegianceBand(p.allegiance):null,
  stage:p.tracked?p.stage:null,stageLabel:p.tracked?STAGE_LABEL[p.stage]:'',summary:p.summary,bonus:d.bonus,othersLose:p.othersLose,beyondCapacity:p.wouldBeBeyondCapacity,recommended,
  warn:p.tracked&&p.othersLose>0?`Your other halls each lose about ${p.othersLose} allegiance as you stretch past what you can govern.`:p.wouldBeBeyondCapacity?'You already govern more halls than you can seat governors for.':''};
}
/** The motive code line, "M3 Land hunger". */
export const motiveName=(id:keyof typeof MOTIVE_DEFS)=>`${MOTIVE_DEFS[id].code} ${MOTIVE_DEFS[id].name}`;
export const FOUNDING_VIEW_RULES={refreshMs:600,moveMeters:3,partyAdults:FOUNDING_RULES.partyAdults,expiry:VOLUNTEER_RULES.expirySeconds} as const;
