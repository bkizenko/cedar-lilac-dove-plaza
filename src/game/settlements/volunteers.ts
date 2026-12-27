/**
 * Volunteer parties (DESIGN-languages-civs-settlements.md motives M3 land hunger and M4 exile, section 6.3). Only under state.settlements.
 *
 * Land: a hall at its hearth capacity (hearthCap.ts) is Crowded; at most once per landSeconds a few households of that hall, named, ask
 * leave to found a hearth, with the reason and a suggested site. Exile: with rulers on and unrest at agitation or worse (unrest.ts
 * exileOffered), the discontented offer to leave: the "let them go and found a hearth" counter.
 * The answer is a realm report option (banner and council history without the realm): found as colony, town or daughter city (the party
 * walks out and builds; foundingCard.ts foundHearth), house them elsewhere (land only, when other halls have room), or refuse. Refusing,
 * or letting the offer expire, raises unrest by EXILE_RULES.refuseLand / refuseExile (a fading shift). An exile party that leaves takes
 * unrest with it at once (exileRelief: its share of the unrest), and its new hall starts with an old quarrel (the grievance term).
 */
import {raidPush} from '../raidMemory';
import {goTogether} from '../couples';
import {farPlace,setOutBySea} from './overseas';
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent,sowingStillPays} from '../settlement';
import {personName} from '../people';
import {fileReport,dismissReport} from '../realm/reports';
import {remember} from '../societyRuntime';
import {lifeEvent} from '../communities';
import {rulersEnabled,unrestOf} from '../rulersRuntime';
import {activeGovernors} from '../governance';
import {EXILE_RULES,exileOffered,exileRelief,type Stage as UnrestStage} from '../unrest';
import {knownRivalHalls} from '../motives/measure';
import {routeCorridors} from '../routeWear';
import {hearthLedger,rehome,territoryHall,householdMembers,readyToMoveHousehold,type HallHearth} from './hearthCap';
import {canBuildHall,manualSettlerEligible,foundHearth,hallRequirements,type FoundResult} from './foundingCard';
import {siteReachable} from './siteReach';
import {settlementGround} from './siteQuality';
import {soilQuality,cropWater} from '../ecology';
import {FISHING_BANK_RADII} from '../shallowFishSites';
import {INCENTIVE_LIMITS,type VolunteerParty} from './incentivesState';

export const VOLUNTEER_RULES={offerSeconds:600,largeTownThreshold:100,largeTownLandSeconds:3600,landSeconds:14400,realmLandSeconds:2400,retrySeconds:60,expirySeconds:1200,partyAdults:3,minAdults:2,exileShare:.15,exileMax:8,minTownMetres:220,siteRing:[440,380,320,280,235],siteBearings:16,wideRing:[225,255,350,410],wideBearings:24,cause:'settlements:volunteers'} as const;
export const PARTY_CHOICES=['found-colony','found-town','found-daughter','elsewhere','refuse'] as const;
export type PartyChoice=typeof PARTY_CHOICES[number];
export const partyOptionId=(id:number,c:PartyChoice)=>`settlements-party:${id}:${c}`;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const freeAdult=(g:Game,u:Unit)=>!u.standingGuard&&u.team===0&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!isDependent(g,u)&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&!u.emergency;
const names=(g:Game,ids:readonly number[])=>{const n=ids.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u).map(personName);return n.length<=1?n.join(''):`${n.slice(0,-1).join(', ')} and ${n[n.length-1]}`;};
const withKids=(g:Game,adults:readonly Unit[])=>{const ids=new Set(adults.map(u=>u.id));for(const u of g.state.units)if(u.team===0&&u.hp>0&&isDependent(g,u)&&u.parents?.some(p=>ids.has(p)))ids.add(u.id);return[...ids];};
const bearing=(from:{x:number;z:number},to:{x:number;z:number})=>{const a=Math.atan2(to.z-from.z,to.x-from.x),i=((Math.round(a/(Math.PI/4))%8)+8)%8;return['east','south-east','south','south-west','west','north-west','north','north-east'][i];};

type Point={x:number;z:number};
const knownHalls=(g:Game):Point[]=>[...g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall'),...knownRivalHalls(g,0)];
const outsideHalls=(p:Point,halls:Point[])=>halls.every(h=>dist(h,p)>=VOLUNTEER_RULES.minTownMetres);
export const distantTownSite=(g:Game,p:Point)=>outsideHalls(p,knownHalls(g));
const around=(p:Point,r:number,i:number,n:number)=>({x:p.x+r*Math.cos(i/n*2*Math.PI),z:p.z+r*Math.sin(i/n*2*Math.PI)});

/** One survey per petition, never a map-wide scan per frame. Only charted
 * deposits outside existing catchments and roads our travellers use count.
 * Sample the actual road polyline, not a line across its river bends. */
export type ScoutedSite=Point&{name:string;where:string;why:string};
export function suggestSite(g:Game,from:Point):ScoutedSite|undefined{
 return survey(g,from)[0];
}
/** Distinct, named options, surveyed only when a player asks. Nearby sites are
 * reserved for an explicit choice and ranked behind distant ones. */
export function scoutedAlternatives(g:Game,hall:number,current?:Point){
 return survey(g,hallOrigin(g,hall),{current});
}
// A voluntary request can include an offer to survey empty ground. A direct
// order to settle must find enough resources to support people there first.
export function pioneerSite(g:Game,from:Point):ScoutedSite|undefined{
 return survey(g,from,undefined,true)[0];
}
type SurveyGood={p:Point;kind:string;weight:number;amount:number};
const sameLand=(g:Game,a:Point,b:Point)=>g.workBoard.connected(g,a.x,a.z,b.x,b.z);
// Each candidate consults only its own catchment, even on a fully surveyed
// continent. One local index per order, so depletion is visible immediately.
function localSurvey<T>(all:T[],position:(item:T)=>Point){
 const keys=new Map<number,T[]>(),key=(x:number,z:number)=>x+z*10000;
 for(const item of all){
  const p=position(item),id=key(Math.floor(p.x/75),Math.floor(p.z/75));
  const items=keys.get(id);if(items)items.push(item);else keys.set(id,[item]);
 }
 return (p:Point)=>{
  const x=Math.floor(p.x/75),z=Math.floor(p.z/75),out:T[]=[];
  for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
   const items=keys.get(key(a,b));if(items)out.push(...items);
  }
  return out;
 };
}
/** Only observed fresh sources count, never open sea or a dry river channel.
 * Test the same bank offsets as the water carriers and keep at most one bank
 * per 12 m cell. A river may have reachable shores on both sides. */
function chartedBanks(g:Game,known:(p:Point)=>boolean){
 const banks=new Map<string,Point>(),visited=new Set<string>();
 const key=(p:Point)=>Math.floor(p.x/12)+','+Math.floor(p.z/12);
 const add=(p:Point)=>{if(known(p)&&g.walkable(p.x,p.z))banks.set(key(p),p);};
 const source=(p:Point)=>{
  if(!known(p)||visited.has(key(p))||g.height(p.x,p.z)>g.waterAt(p.x,p.z)+.25)return;
  visited.add(key(p));
  for(let i=0;i<12;i+=2)for(const r of [8,16,24,32]){
   const q=around(p,r,i,12);
   if(!known(q)||!g.walkable(q.x,q.z))continue;
   if(!banks.has(key(q)))for(let k=0;k<8;k++){
    const near=around(q,5,k,8);
    if(known(near)&&g.height(near.x,near.z)<g.waterAt(near.x,near.z)+.2){add(q);break;}
   }
   break;
  }
 };
 for(const river of g.world.rivers)for(let i=1;i<river.pts.length-2;i++){
  const a=river.pts[i-1],b=river.pts[i],steps=Math.max(1,Math.ceil(dist(a,b)/8));
  for(let j=0;j<steps;j++)source({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps});
 }
 for(const lake of g.world.features??[])if(lake.kind==='lake')source(lake);
 for(const b of g.world.waterBodies??[])if(b.kind==='lake'&&b.shoreline){
  for(let i=0;i<b.shoreline.length;i+=Math.max(1,Math.floor(b.shoreline.length/16))){
   const p=b.shoreline[i];source({x:b.x+(p.x-b.x)*.94,z:b.z+(p.z-b.z)*.94});
  }
 }
 for(const b of g.state.buildings)if(b.team===0&&g.finished(b)&&
  (b.type==='well'||(b.cisternLiters??0)>=2))for(let i=0;i<12;i++)add(around(b,6,i,12));
 return [...banks.values()];
}
function survey(g:Game,from:Point,pick?:{current?:Point},pioneer=false,exact?:Point):ScoutedSite[]{
 const R=VOLUNTEER_RULES,halls=knownHalls(g);
 const stores=[...halls,...g.state.buildings.filter(b=>b.team===0&&b.hp>0&&(b.type==='warehouse'||b.type==='cornerstone'))];
 const known=(p:Point)=>Math.max(Math.abs(p.x),Math.abs(p.z))<g.world.size/2-6&&g.exploredAt(p.x,p.z);
 const supplies=new Map<string,SurveyGood>(),home=new Set<string>();
 const t=g.tribe(0);
 const canSow=!!t.cultivated?.length&&(t.seeds??0)>=4&&sowingStillPays(g);
 const danger=g.state.buildings.filter(b=>b.hp>0&&b.team!==0&&known(b)&&
   (b.raiderCamp||g.tribe(b.team)?.hostile&&['watchtower','barracks','fort'].includes(b.type)));
 const pending=(g.state.settlements?.parties??[]).flatMap(p=>p.approved&&p.site&&p.hall!==('id' in from?from.id:-1)?[p.site]:[]);
 for(const nodes of [g.state.lodes??[],g.state.iron,g.state.copper,g.state.stones,g.state.forage,g.state.fish,g.state.trees]){
  for(const n of nodes){
   if(n.amount<=0||!known(n))continue;
   const kind=n.kind==='tree'?'timber':n.kind==='silverLead'?'silver-lead':n.kind==='resinPine'?'resin pine':n.kind;
   if(stores.some(h=>dist(h,n)<135)){
    if(stores.some(h=>'team' in h&&h.team===0&&dist(h,n)<=70))home.add(kind);
    continue;
   }
   let p:Point=n;
   if(n.kind==='fish'){
    if(g.height(n.x,n.z)>g.waterAt(n.x,n.z)+.5)continue;
    let shore:Point|undefined;
    for(const r of FISHING_BANK_RADII){
     for(let i=0;i<16;i++){
      const q=around(n,r,i,16);
      if(known(q)&&g.walkable(q.x,q.z)&&g.height(q.x,q.z)>g.waterAt(q.x,q.z)+.12){shore=q;break;}
     }
     if(shore)break;
    }
    if(!shore)continue;p=shore;
   }
   const key=Math.floor(p.x/20)+','+Math.floor(p.z/20)+kind;
   const prev=supplies.get(key);
   if(prev&&prev.amount>=n.amount)continue;
   supplies.set(key,{p,kind,amount:n.amount,weight:n.kind==='tree'?.25:n.kind==='forage'||n.kind==='fish'?.55:n.kind==='stone'?.7:1.35});
  }
 }
 const goods=[...supplies.values()].sort((a,b)=>b.weight-a.weight);
 if(pioneer&&(!goods.some(n=>n.kind==='timber')||!canSow&&!goods.some(n=>n.kind==='forage'||n.kind==='fish')))return [];
 const banks=chartedBanks(g,known);
 if(pioneer&&g.state.survivalVersion===1&&!banks.length)return [];
 const nearbyBanks=localSurvey(banks,p=>p),nearbyGoods=localSurvey(goods,n=>n.p);
 const roads:Point[]=[];
 for(const road of routeCorridors(g)){
  if(!road.byTeam['0']||road.len<130)continue;
  for(let i=2;i<road.pts.length;i+=2){
   const x=road.pts[i-2],z=road.pts[i-1],dx=road.pts[i]-x,dz=road.pts[i+1]-z;
   const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/30));
   for(let k=0;k<steps;k++){
    const p={x:x+dx*k/steps,z:z+dz*k/steps};
    if(known(p)&&outsideHalls(p,halls)&&(!roads.length||dist(roads[roads.length-1],p)>18))roads.push(p);
   }
  }
 }
 const candidates:Point[]=[];
 const far=[.42,.28].map(f=>Math.round(g.world.size*f)).filter(r=>r>480);
 for(const r of [...far,...R.siteRing])for(let i=0;i<R.siteBearings;i++)candidates.push(around(from,r,i,R.siteBearings));
 for(const r of R.wideRing)for(let i=0;i<R.wideBearings;i++)candidates.push(around(from,r,i+.5,R.wideBearings));
 // A scout may have charted a narrow strip between rings. Test clearings
 // beside distinctive finds as well, bounded even in dense wilderness.
 // An explored strip is frequently much narrower than the spaces between
 // bearings. Sample along the strip, including beside tree stands and banks.
 const anchors=[...goods.map(n=>n.p),...banks,...roads].filter(p=>dist(p,from)>R.minTownMetres-50);
 const stride=Math.max(1,Math.ceil(anchors.length/90));
 for(let j=0;j<anchors.length;j+=stride){
  const p=anchors[j];
  const bearings=anchors.length<140?8:4;
  for(let i=0;i<bearings;i++)candidates.push(around(p,18,i,bearings));
 }
 if(pick)for(const r of [180,130,85])for(let i=0;i<16;i++)candidates.push(around(from,r,i,16));
 const scored:{p:Point;why:string;name:string;score:number;plots:Point[];farmOnly:boolean}[]=[];
 const visited=new Set<string>();
 for(const p of exact?[exact]:candidates){
  if(!known(p)||!g.walkable(p.x,p.z)||(pick?.current&&dist(p,pick.current)<100)||pending.some(q=>dist(p,q)<100))continue;
  const cell=Math.floor(p.x/6)+','+Math.floor(p.z/6);
  if(visited.has(cell))continue;
  visited.add(cell);
  const nearest=Math.min(...halls.map(h=>dist(h,p)),dist(from,p));
  if(nearest<(pick?75:R.minTownMetres))continue;
  let bank=Infinity;
  for(const b of nearbyBanks(p)){
   const d=dist(b,p);if(d<=75&&d<bank&&sameLand(g,p,b))bank=d;
  }
  if(pioneer&&g.state.survivalVersion===1&&!Number.isFinite(bank))continue;
  const resources=new Map<string,number>();
  let logs=0,food=0;
  for(const n of nearbyGoods(p)){
   if(dist(n.p,p)>70||!sameLand(g,p,n.p))continue;
   if(n.kind==='timber')logs+=n.amount;
   if(n.kind==='forage'||n.kind==='fish')food+=n.amount;
   resources.set(n.kind,Math.min(n.weight*2,(resources.get(n.kind)??0)+n.weight));
  }
  if(pioneer&&(logs<6||food<4&&!canSow))continue;
  const route=roads.some(q=>dist(q,p)<=45&&sameLand(g,p,q));
  const plots:Point[]=[];
  const height=g.height(p.x,p.z);
  let soil=0;
  for(let i=0;i<8;i++){
   const q=around(p,22,i,8);
   if(!known(q)||!g.walkable(q.x,q.z)||Math.abs(g.height(q.x,q.z)-height)>=4||
      g.state.buildings.some(b=>b.hp>0&&dist(b,q)<13)||!sameLand(g,p,q))continue;
   plots.push(q);
   if(soil<.75)soil=Math.max(soil,soilQuality(g,q.x,q.z)*cropWater(g,q.x,q.z));
  }
  const ground=settlementGround(g,p,(x,z)=>known({x,z}));
  const open=plots.length,seeded=canSow&&soil>=.6;
  const risk=danger.some(q=>dist(p,q)<105);
  const viable=open>=2&&ground.usable&&logs>=6&&(food>=4||seeded)&&(!g.state.survivalVersion||bank<Infinity)&&!risk;
  if(pioneer&&!viable)continue;
  const supply=Math.min(4,[...resources.values()].reduce((a,b)=>a+b,0));
  const gaps=[...resources.keys()].filter(k=>!home.has(k)&&!['timber','forage','fish'].includes(k));
  const remote=dist(from,p),fresh=Number.isFinite(bank);
  const score=(nearest<R.minTownMetres?-20:Math.min(1,(nearest-R.minTownMetres)/125))+
    open*.16+soil+Math.min(8,ground.open)*.25+Math.min(6,ground.fertile)*.6+supply+(route?1.7:0)+Math.min(2,gaps.length*.9)+(fresh?2.7-bank/65:0)+
    (logs>=6?1.3:0)+(food>=4?1.8:seeded?.65:0)+(viable?4:0)-(risk?8:0)-Math.max(0,remote-450)/300;
  const notes=[fresh?'fresh water '+Math.round(bank)+' m away':'',route?'on a travelled corridor':'',
    resources.size?'near '+[...new Set(['forage','fish','timber',...resources.keys()])].filter(k=>resources.has(k)).slice(0,5).join(', '):'',ground.fertile>=2?'fertile field sites nearby':'',
    open>=2?'room for homes and fields':'',gaps.length?'new supply of '+gaps[0]:'',
    risk?'hostile camp nearby':'',nearest<R.minTownMetres?'nearby, may share resources':'',
    Math.round(nearest)+' m from the nearest hall'];
  const resource=gaps[0]??[...resources.keys()][0],direction=bearing(from,p);
  const title=(s:string)=>s[0].toUpperCase()+s.slice(1);
  const name=title(direction)+' '+(resource?title(resource)+' Clearing':route?'Road':open>=5?'Fields':'Reach');
  scored.push({p,score,why:notes.filter(Boolean).join(' · '),name,plots,farmOnly:food<4});
 }
 // Only promising sites pay for foundation checks and a real walking path.
 scored.sort((a,b)=>b.score-a.score);
 const choices:ScoutedSite[]=[];
 let paths=0;
 for(const {p,why,name,plots,farmOnly} of scored){
  if(choices.some(q=>q.name===name||dist(p,q)<100)||g.placementIssue('townhall',p.x,p.z,0))continue;
  if(pioneer){
   const first=plots.find(q=>(!farmOnly||soilQuality(g,q.x,q.z)*cropWater(g,q.x,q.z)>=.6)&&!g.placementIssue(farmOnly?'farm':'hut',q.x,q.z,0));
   if(!first||!plots.some(q=>q!==first&&!g.placementIssue('hut',q.x,q.z,0)))continue;
  }
  if(siteReachable(g,from,p))choices.push({...p,name,where:Math.round(dist(from,p))+' m '+bearing(from,p),why});
  if(choices.length===(pick?3:1)||++paths>=32)break;
 }
 return choices;
}
function fileParty(g:Game,p:VolunteerParty,at:{x:number;z:number}){
 const elsewhere=p.motive==='land';
 const opts:{id:string;label:string}[]=[{id:partyOptionId(p.id,'found-colony'),label:'Send them: found a colony'},{id:partyOptionId(p.id,'found-town'),label:'Send them: found a chartered town (+10, runs itself)'},
  {id:partyOptionId(p.id,'found-daughter'),label:'Send them: found a daughter city (independent, same tongue)'},
  ...(elsewhere?[{id:partyOptionId(p.id,'elsewhere'),label:'House them in another hall'}]:[]),
  {id:partyOptionId(p.id,'refuse'),label:`Refuse (unrest +${p.motive==='exile'?EXILE_RULES.refuseExile:EXILE_RULES.refuseLand})`}];
 const row=fileReport(g,{scope:{kind:'village',hallId:p.hall},severity:'decision',cause:VOLUNTEER_RULES.cause,text:p.reason+' '+hallRequirements(g,p.site).line,jump:p.site??at,options:opts,expiresAt:p.expiresAt,announce:false});
 if(!row)remember(g,0,'settle',p.reason.slice(0,120));
 p.reportId=row?.id??0;
}
function newParty(g:Game,hall:Building,motive:'land'|'exile',members:number[],reason:string,share?:number,quiet=false):VolunteerParty{
 const st=g.state.settlements!,id=st.nextPartyId??1;st.nextPartyId=id+1;
 const site=g.state.survivalVersion===1?pioneerSite(g,hall):suggestSite(g,hall);
 const p:VolunteerParty={id,hall:hall.id,motive,members,leader:members[0],reason:site?`${reason} They would settle ${site.name} · ${site.where} · ${site.why}.`:reason,
  at:g.state.time,expiresAt:g.state.time+VOLUNTEER_RULES.expirySeconds,reportId:0,...(share!==undefined?{share}:{}),...(site?{site:{x:site.x,z:site.z}}:{})};
 (st.parties??=[]).push(p);if(st.parties.length>INCENTIVE_LIMITS.parties)st.parties.shift();
 // Exile has its own realm timer. A petition over unrest must never
 // create or overwrite the home hall's record of a request for land.
 const key=motive==='exile'?-1:hall.id;
 const offers=(st.offers??[]).filter(o=>o.hall!==key);
 offers.push({hall:key,at:g.state.time});st.offers=offers.slice(-INCENTIVE_LIMITS.offers);
 if(!quiet)fileParty(g,p,hall);
 return p;
}
const busyIds=(g:Game)=>new Set((g.state.settlements?.parties??[]).flatMap(p=>p.members));
// Keep the focus readout and the actual petition on the same rules.
export const expansionThreshold=(capacity:number)=>Math.min(VOLUNTEER_RULES.largeTownThreshold,Math.ceil(.8*capacity));
export function landWaitSeconds(g:Game,h:HallHearth){
 const local=h.residents>=150?1200:h.residents>=125?2400:h.residents>=100?5400:VOLUNTEER_RULES.landSeconds;
 let remaining=0;
 for(const o of g.state.settlements?.offers??[]){
  if(o.hall<0)continue;
  const interval=o.hall===h.hall?local:VOLUNTEER_RULES.realmLandSeconds;
  remaining=Math.max(remaining,interval-(g.state.time-o.at));
 }
 return remaining;
}
export function landVolunteers(g:Game,hall:number){
 const gov=new Set(activeGovernors(g,0).map(x=>x.unit)),busy=busyIds(g);
 return g.state.units.filter(u=>u.homeHall===hall&&canBuildHall(g,u)&&u.enslavedFrom===undefined&&!gov.has(u.id)&&!busy.has(u.id));
}
/** A land party from a crowded hall, or undefined (not crowded, already asked lately, too few free adults). */
export function offerLandParty(g:Game,h:HallHearth,force=false,quiet=false):VolunteerParty|undefined{
 const st=g.state.settlements;const raided=raidPush(g,0)>.3;if(!st||(!h.crowded&&!raided&&h.residents<VOLUNTEER_RULES.largeTownThreshold))return undefined;
 if(st.parties?.some(p=>p.motive==='land'))return undefined;
 // One request across the realm at a time. Restart on resolution, since an
 // unanswered request used to expire and reopen on the same tick.
 if(!force&&landWaitSeconds(g,h)>0)return undefined;
 const adults=goTogether(landVolunteers(g,h.hall).sort((a,b)=>a.ageT-b.ageT||a.id-b.id),h.residents>=150?Math.min(15,Math.max(9,Math.floor(h.residents*.08))):h.residents>=125?7:h.residents>=100?4:VOLUNTEER_RULES.partyAdults);
 if(adults.length<VOLUNTEER_RULES.minAdults)return undefined;
 const hall=g.state.buildings.find(b=>b.id===h.hall)!,members=withKids(g,adults);
 return newParty(g,hall,'land',members,`${h.name}: ${h.residents} residents. ${h.crowded?"Crowded homes.":raided?"Tired of the raids.":"Families seek new land."} ${names(g,adults.map(u=>u.id))} (${members.length} people) ask leave to found a hearth.`,undefined,quiet);
}
/** An exile party when unrest is at agitation or worse (rulers on), or undefined. */
export function offerExileParty(g:Game,force=false):VolunteerParty|undefined{
 const st=g.state.settlements;if(!st||!rulersEnabled(g))return undefined;
 const u=unrestOf(g,0);if(!u||!exileOffered(u.stage as UnrestStage))return undefined;
 if(st.parties?.some(p=>p.motive==='exile'))return undefined;
 const now=g.state.time,last=st.offers?.find(o=>o.hall===-1)?.at;if(!force&&last!==undefined&&now-last<VOLUNTEER_RULES.offerSeconds)return undefined;
 const gov=new Set(activeGovernors(g,0).map(x=>x.unit)),busy=busyIds(g),adults=g.state.units.filter(x=>freeAdult(g,x)&&!gov.has(x.id)&&!busy.has(x.id));
 const total=g.state.units.filter(x=>x.team===0&&x.hp>0&&!x.prisoner&&!isDependent(g,x)).length;
 const n=Math.min(VOLUNTEER_RULES.exileMax,Math.max(VOLUNTEER_RULES.minAdults,Math.round(total*VOLUNTEER_RULES.exileShare)));
 // the discontented first: the enslaved and those taken from other peoples, then the youngest adults
 const faction=goTogether(adults.sort((a,b)=>Number(b.enslavedFrom!==undefined)-Number(a.enslavedFrom!==undefined)||(b.captivityUnrest??0)-(a.captivityUnrest??0)||a.ageT-b.ageT||a.id-b.id),n);
 if(faction.length<VOLUNTEER_RULES.minAdults)return undefined;
 const homes=new Map<number,number>();for(const x of faction)if(x.homeHall!==undefined)homes.set(x.homeHall,(homes.get(x.homeHall)??0)+1);
 const hallId=[...homes].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0],hall=g.state.buildings.find(b=>b.id===hallId&&b.type==='townhall');if(!hall)return undefined;
 const share=total>0?faction.length/total:0;
 return newParty(g,hall,'exile',withKids(g,faction),`Unrest is at ${u.stage} (${u.value}). The discontented, led by ${names(g,faction.slice(0,3).map(x=>x.id))}, offer to leave and found a hearth: about ${exileRelief(u.value,share)} points of unrest would go with them.`,share);
}
function addShift(g:Game,value:number,fade:number,cause:string){
 const st=g.state.settlements!;(st.unrestShifts??=[]).push({team:0,value,at:g.state.time,fade,cause});
 st.unrestShifts=st.unrestShifts.filter(s=>g.state.time-s.at<s.fade).slice(-INCENTIVE_LIMITS.shifts);
}
export function closeParty(g:Game,p:VolunteerParty){
 const st=g.state.settlements!;
 if(p.motive==='land'){
  const last=st.offers?.find(o=>o.hall===p.hall);
  if(last)last.at=g.state.time;
  else st.offers=[...(st.offers??[]),{hall:p.hall,at:g.state.time}].slice(-INCENTIVE_LIMITS.offers);
 }
 st.parties=(st.parties??[]).filter(x=>x.id!==p.id);if(!st.parties.length)delete st.parties;if(p.reportId)dismissReport(g,p.reportId);}
// Old saves can have a petition for each hall. Show the freshest one from
// the first frame. A direct answer to a different old report takes priority.
function landRequest(parties:VolunteerParty[],chosen?:VolunteerParty){
 if(chosen?.motive==='land'&&!chosen.approved)return chosen;
 let latest:VolunteerParty|undefined;
 for(const p of parties){
  if(p.motive!=='land')continue;
  if(p.approved)return undefined;
  if(!latest||latest.expiresAt<p.expiresAt)latest=p;
 }
 return latest;
}
export function waitingParties(g:Game){
 const parties=g.state.settlements?.parties??[],keep=landRequest(parties);
 return parties.filter(p=>!p.approved&&p.expiresAt>g.state.time&&(p.motive!=='land'||p===keep));
}
function consolidateLandRequests(g:Game,chosen?:VolunteerParty){
 const parties=g.state.settlements?.parties;if(!parties||parties.length<2)return;
 const keep=landRequest(parties,chosen);
 const retired=parties.filter(p=>p.motive==='land'&&!p.approved&&p!==keep);
 if(!retired.length)return;
 for(const p of retired)closeParty(g,p);
 if(keep){
  // A nearly expired request gets one normal response window after loading.
  keep.expiresAt=Math.max(keep.expiresAt,g.state.time+VOLUNTEER_RULES.expirySeconds);
  const report=g.state.realm?.reports.find(r=>r.id===keep.reportId);
  if(report)report.expiresAt=keep.expiresAt;
 }
 const text='The council set aside '+retired.length+' overlapping land request'+(retired.length===1?'':'s')+'. Those families stay home without unrest.';
 if(!fileReport(g,{scope:{kind:'realm'},severity:'info',cause:'settlements:land-review',text,jump:g.campOf(0)}))remember(g,0,'settle',text);
}
export type PartyResult={ok:boolean;reason:string;found?:FoundResult;unrestChange?:number};
/** The player's answer to a volunteer party. `site` overrides the suggested site for a founding. */
export function answerParty(g:Game,id:number,choice:PartyChoice,site?:{x:number;z:number}):PartyResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 const p=st.parties?.find(x=>x.id===id);if(!p)return{ok:false,reason:'That party is no longer waiting'};
 if(p.approved)return {ok:false,reason:'That charter is already approved. See progress in Halls.'};
 if(choice!=='refuse'&&g.state.time>=p.expiresAt)return{ok:false,reason:'That party is no longer waiting'};
 if(p.motive==='land')consolidateLandRequests(g,p);
 const members=p.members.filter(m=>g.state.units.some(u=>u.id===m&&u.team===0&&u.hp>0&&!u.prisoner));
 if(choice==='refuse'){
  const v=p.motive==='exile'?EXILE_RULES.refuseExile:EXILE_RULES.refuseLand;addShift(g,v,EXILE_RULES.refuseFadeSeconds,`refused ${p.motive} party`);closeParty(g,p);
  remember(g,0,'settle',`refused leave to a party that would found a hearth`);return{ok:true,reason:`Refused: they stay, and unrest rises by ${v}`,unrestChange:v};
 }
 if(choice==='elsewhere'){
  if(p.motive!=='land')return{ok:false,reason:'Only households crowded out of a hall can be housed elsewhere'};
  if(g.state.units.some(u=>members.includes(u.id)&&!isDependent(g,u)&&!canBuildHall(g,u)))return{ok:false,reason:'Households are finishing other orders. The hall cannot reassign them yet.'};
  const r=rehome(g,members,p.hall);if(!r.ok)return{ok:false,reason:r.reason};closeParty(g,p);return{ok:true,reason:r.reason};
 }
 if(!choice.startsWith('found-')||!PARTY_CHOICES.includes(choice))return {ok:false,reason:'Choose a valid charter.'};
 return sendVolunteers(g,p,choice.slice(6) as NonNullable<VolunteerParty['approved']>,site);
}
const hallOrigin=(g:Game,hall:number)=>g.state.buildings.find(b=>b.id===hall&&b.team===0&&b.hp>0)??g.campOf(0);
/** Both a suggested site and an optional map pick must pass the same checks.
 * placementIssue includes settlementIssue (75 m from all halls and posts). */
export function volunteerSiteIssue(g:Game,hall:number,site:{x:number;z:number}){
 if(!g.exploredAt(site.x,site.z))return 'Explore this ground before choosing it.';
 return g.placementIssue('townhall',site.x,site.z,0)||
  (!siteReachable(g,hallOrigin(g,hall),site)?'The party needs a shorter walking route. Try the same shore.':null);
}
/** Retain the original party and its choice until a builder and explored route
 * exist. No inventory or labour is reserved before a real site is placed. */
export function sendVolunteers(g:Game,p:VolunteerParty,charter:NonNullable<VolunteerParty['approved']>,site?:{x:number;z:number}):PartyResult{
 const st=g.state.settlements!;
 const living=g.state.units.filter(u=>p.members.includes(u.id)&&u.team===0&&u.hp>0&&!u.prisoner);
 const eligible=p.direct?manualSettlerEligible:canBuildHall;
 const members=living.filter(u=>isDependent(g,u)||eligible(g,u)).map(u=>u.id);
 if(!living.some(u=>u.type==='worker'&&!isDependent(g,u))){
  closeParty(g,p);return{ok:false,reason:'This party no longer has a founding adult. No goods were spent.'};
 }
 const defer=(why:string):PartyResult=>{
  p.approved=charter;p.waitingFor=why;p.retryAt=g.state.time+VOLUNTEER_RULES.retrySeconds;
  if(p.reportId)dismissReport(g,p.reportId);p.reportId=0;
  return {ok:true,reason:'Charter approved. '+why+' See Halls for progress.'};
 };
 const manual=site&&!volunteerSiteIssue(g,p.hall,site);
 if(site&&manual){p.site={x:site.x,z:site.z};p.manualSite=true;}
 if(p.site&&!p.manualSite&&!distantTownSite(g,p.site))delete p.site;
 const gate=hallRequirements(g,p.site).issue;
 if(gate)return defer(gate);
 if(!living.some(u=>eligible(g,u)))return defer('Waiting for one of the named settlers to finish work.');
 const originSite=hallOrigin(g,p.hall);
 // A hand-picked location is an explicit choice; automated petitions may
 // never fall back to a merely placeable (waterless or cramped) clearing.
 const strict=g.state.survivalVersion===1&&!p.manualSite;
 const approvedSite=p.site&&(manual||!volunteerSiteIssue(g,p.hall,p.site))?p.site:undefined;
 const at=strict?(approvedSite&&survey(g,originSite,undefined,true,approvedSite)[0]||pioneerSite(g,originSite)):
  approvedSite||suggestSite(g,originSite);
 if(!at){ // no dry ground left: is there a shore our sailors have seen?
  const far=farPlace(g);if(far){const out=setOutBySea(g,0,living.filter(u=>!isDependent(g,u)&&eligible(g,u)),far);if(out.went.length){closeParty(g,p);return{ok:true,reason:`${out.went.length} people go down to the ships`};}delete p.site;return defer(out.why);}
  delete p.site;delete p.manualSite;if(strict)p.survey=true;return defer('Survey connected ground with fresh water, timber, food and room for homes and fields. The party will check again.');}
 p.site={x:at.x,z:at.z};
 const before=unrestOf(g,0)?.value??0;
 const origin=hearthLedger(g).find(h=>h.hall===p.hall);
 const share=members.filter(id=>living.some(u=>u.id===id&&!isDependent(g,u))).length/Math.max(1,g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u)).length);
 const f=foundHearth(g,at,charter,{party:members,motive:p.motive,originHall:p.hall,direct:p.direct});
 if(!f.ok)return defer(f.reason);
 let change=0;
 if(p.motive==='exile'){change=-exileRelief(before,Math.min(p.share??share,share));if(change<0)addShift(g,change,EXILE_RULES.reliefFadeSeconds,'exiles left');
  const rec=st.halls.find(h=>h.hall===f.hall);if(rec)rec.coercedAt=g.state.time;}
 else if(origin&&origin.capacity>0&&origin.residents>=origin.capacity*.9&&before>25){
  change=-Math.min(6,Math.round(before*share));if(change<0)addShift(g,change,EXILE_RULES.reliefFadeSeconds,'crowding relieved');
 }
 closeParty(g,p);const hb=g.state.buildings.find(b=>b.id===f.hall);
 lifeEvent(g,0,`${names(g,members.slice(0,3))} · ${f.reason}`,hb?.x,hb?.z);
 return{ok:true,reason:f.reason,found:f,unrestChange:change};
}
/** Answers a report option id 'settlements-party:<id>:<choice>'; undefined when the id is not a party option. */
export function answerPartyOption(g:Game,optionId:string):PartyResult|undefined{
 const m=/^settlements-party:(\d+):([a-z-]+)$/.exec(optionId);if(!m||!(PARTY_CHOICES as readonly string[]).includes(m[2]))return undefined;
 return answerParty(g,Number(m[1]),m[2] as PartyChoice);
}
/** Expansion focus uses the same named adults, sites, cost and cooldowns. */
export function offerExpansionParty(g:Game,h:HallHearth):PartyResult|undefined{
 if(h.capacity<=0||h.residents<expansionThreshold(h.capacity))return;
 const p=offerLandParty(g,{...h,crowded:true},false,true);
 if(p)return answerParty(g,p.id,'found-town');
}

/** The same named families for Send settlers and a hand-picked site. Never
 * count a departing party among the two adults staying at its home hall. */
export function settlerCrew(g:Game,site?:Building,recovery=false,direct=false){
 const governors=new Set(activeGovernors(g,0).map(a=>a.unit)),busy=busyIds(g);
 const homes=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&b!==site);
 const available=new Map<number,Unit[]>();
 for(const u of g.state.units){
  if(!(direct?manualSettlerEligible(g,u):freeAdult(g,u))||u.enslavedFrom!==undefined||busy.has(u.id))continue;
  // The first hall's residents can still be awaiting the community census.
  const home=u.homeHall??territoryHall(homes,u)?.id;
  if(home===undefined||!homes.some(b=>b.id===home))continue;
  let adults=available.get(home);if(!adults)available.set(home,adults=[]);
  adults.push(u);
 }
 const ledger=hearthLedger(g),origins=ledger.filter(h=>homes.some(b=>b.id===h.hall));
 // Crowding and surplus adults create a stronger motive than proximity alone.
 const originScore=(h:typeof origins[number])=>Math.min(30,(available.get(h.hall)?.length??0)*.6)+(h.capacity>0?Math.min(20,h.residents/h.capacity*12):0)+(100-h.civic.contentment)*.12-(site?dist(h,site)/100:0);
 origins.sort((a,b)=>originScore(b)-originScore(a)||a.hall-b.hall);
 // Younger people and those with a reason to seek a fresh start volunteer first.
 // Stable personal variation keeps this from always taking the same profession.
 const willingness=(u:Unit)=>(u.captivityUnrest??0)*.35+12/(1+Math.max(0,u.ageT)/1800)+((u.id*2654435761>>>0)%100)/10;
 for(const h of origins){
  // Count only adults actually established at this donor, not people still
  // migrating or working overseas. Keep at least 60% and a viable local crew.
  const adults=(available.get(h.hall)??[]).filter(u=>!recovery||dist(u,h)<=90);
  const leave=recovery?Math.max(4,Math.ceil(adults.length*.6)):direct?0:2;
  const limit=Math.min(VOLUNTEER_RULES.partyAdults,adults.length-leave,recovery?Math.max(2,Math.floor(adults.length/4)):Infinity);
  const minimum=direct?1:VOLUNTEER_RULES.minAdults;
  if(limit<minimum)continue;
  const ready=goTogether(adults.filter(u=>direct?manualSettlerEligible(g,u):!governors.has(u.id)&&!u.shelterId&&u.escortId===undefined&&canBuildHall(g,u)&&(recovery?readyToMoveHousehold(g,u):!!site||!u.carry))
   .sort((a,b)=>(direct?Number(!canBuildHall(g,a)||governors.has(a.id))-Number(!canBuildHall(g,b)||governors.has(b.id)):0)||Number(a.carry>0)-Number(b.carry>0)||willingness(b)-willingness(a)||a.id-b.id));
  if(recovery&&site){
   const room=ledger.find(r=>r.hall===site.id)?.room??(g.finished(site)?0:8-(g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&u.homeHall===site.id).length));
   const readyIds=new Set(ready.map(u=>u.id)),party=new Map<number,Unit>();
   for(const u of ready){
    if(party.has(u.id))continue;
    const group=householdMembers(g,[u.id],h.hall);
    if(!group.length||group.some(v=>busy.has(v.id)||!readyToMoveHousehold(g,v)||dist(v,h)>90||(!isDependent(g,v)&&!readyIds.has(v.id))||!g.interactionSpot(v,site)))continue;
    const next=new Map(party);for(const v of group)next.set(v.id,v);
    const adults=[...next.values()].filter(v=>!isDependent(g,v)).length;
    if(adults>limit||next.size>room)continue;
    for(const v of group)party.set(v.id,v);
    if(adults===limit)break;
   }
   const builders=[...party.values()].filter(v=>!isDependent(g,v));
   if(builders.length>=VOLUNTEER_RULES.minAdults)return {hall:homes.find(b=>b.id===h.hall)!,name:h.name,builders,members:[...party.keys()]};
   continue;
  }
  const builders:Unit[]=[];
  for(const u of ready){
   if(site&&!g.interactionSpot(u,site))continue;
   builders.push(u);
   if(builders.length>=limit)break;
  }
  if(builders.length<minimum)continue;
  const members=withKids(g,builders).filter(id=>!busy.has(id));
  return {hall:homes.find(b=>b.id===h.hall)!,name:h.name,builders,members};

 }
}

// Manual orders bypass the unsolicited petition cooldown. Preserve an existing
// request, including the names and home hall, when one is waiting.
export function formSurvey(g:Game){
 const st=g.state.settlements!;
 let party=waitingParties(g).find(p=>p.motive==='exile')??waitingParties(g).find(p=>p.motive==='land');
 if(party?.motive==='land')consolidateLandRequests(g,party);
 if(!party){
  if((st.parties?.length??0)>=INCENTIVE_LIMITS.parties)return;
  const crew=settlerCrew(g,undefined,false,true);
  if(crew)party=newParty(g,crew.hall,'land',crew.members,'Settlers from '+crew.name+' are seeking a new home.',undefined,true);
 }
 if(!party)return;
 if(party.reportId)dismissReport(g,party.reportId);
 party.reportId=0;party.approved='town';party.survey=true;party.direct=true;party.retryAt=0;
 delete party.site;delete party.manualSite;
 return party;
}

function houseOrCharter(g:Game,p:VolunteerParty){
 const origin=hearthLedger(g,0).find(h=>h.hall===p.hall);
 if(origin&&origin.residents>=100&&!hearthLedger(g,0).some(h=>h.hall!==origin.hall&&h.room>=p.members.length&&h.civic.contentment>origin.civic.contentment+8)){answerParty(g,p.id,'found-town');return;}
 const result=answerParty(g,p.id,'elsewhere');
 if(!result.ok)answerParty(g,p.id,'found-town');
}

/** Approved groups no longer accrue unrest or show a deadline. */
export function reviewVolunteers(g:Game){
 const st=g.state.settlements;if(!st)return;const now=g.state.time;
 consolidateLandRequests(g);
 const expansion=g.state.focusMode==='expansion';
 for(const p of [...(st.parties??[])]){
  if(p.approved){
   if(!p.survey&&now>=(p.retryAt??0))sendVolunteers(g,p,p.approved);
  }else if(now>=p.expiresAt)answerParty(g,p.id,'refuse');
  else if(!expansion&&g.state.fullAutonomy&&p.motive==='land')houseOrCharter(g,p);
 }
 // The fullest town asks first, whichever it is: a daughter that has outgrown itself founds its own.
 if(!expansion)for(const h of [...hearthLedger(g,0)].sort((a,b)=>b.residents/Math.max(1,b.capacity)-a.residents/Math.max(1,a.capacity)||a.hall-b.hall)){
  const p=offerLandParty(g,h,false,!!g.state.fullAutonomy);
  if(!p)continue;
  if(g.state.fullAutonomy)houseOrCharter(g,p);
  return;
 }
 offerExileParty(g);
}
