/**
 * RP1 (rival parity, settlements side): a rival society's daughter halls feel the same term ledger as the player's (terms.ts), when
 * state.settlements exists. Pure reads of live state; no goods or people appear. societyRuntime.reviewBreakaways calls rivalPressure in place of
 * pressureOf; the stage machine, options and executor (foundSocietyFromBreakaway) are unchanged.
 * Rivals have no governor seats, levy, charter or kin seat, so those terms stay at zero; the pulls they do feel are distance,
 * overstretch, size, self-feeding, hunger, strangers, a courting neighbour and old quarrels, and the holds are garrison, legitimacy and a common threat.
 */
import type {Game} from '../sim';
import {activeGovernors} from '../governance';
import {ambitionOf} from '../eras/classical/officials';
import type {SettlementView} from '../breakaways';
import {clamp01} from '../rulerCore';
import {isDependent} from '../settlement';
import {evaluateHall,type HallView,type RealmContext} from './terms';
import {writtenHold} from '../eras/writing/index';
import {armedMany} from '../eras/iron/index';
import {linkScore,joinedByRoad,ROUTE_RULES} from './routes';
import {adminCapacity,hallLoad,type HallCount} from './capacity';

export const RIVAL_SETTLEMENT_RULES={hungerScale:100,guardMeters:46,neededGuards:2,foreignPostMeters:60,mildFrontierMeters:180} as const; // mildFrontierMeters mirrors project.ts PROJECT_RULES (not imported: project.ts pulls the realm layer into societyRuntime's import cycle)
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:{militia?:boolean;type:string})=>!!u.militia||!['worker','leader'].includes(u.type);

/** A rival's governor counts only once he has a town of his own to sit in (eras/classical/officials.ts keeps his record). */
const seatedAt=(g:Game,team:number,hall:number)=>{const b=g.state.buildings.find(b=>b.id===hall);if(!b||!g.state.ways?.teams[team]?.offices?.[hall])return null;const s=activeGovernors(g,team).find(s=>s.hall===hall);return s?{quality:s.quality,ambition:ambitionOf(g,b)}:null;};
/** The HallView of one rival daughter hall (the same shape runtime.buildHallView gives the player's halls). */
export function rivalHallView(g:Game,team:number,v:SettlementView,legitimacy:number):HallView{
 const s=g.state,hall=s.buildings.find(b=>b.id===v.hall);
 const people=s.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall===v.hall);
 const homeRec=(s.communities??[]).filter(c=>c.team===team&&c.status!=='abandoned').sort((a,b)=>a.founded-b.founded||a.hall-b.hall)[0];
 const capitalResidents=homeRec?s.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall===homeRec.hall).length:0;
 const home=homeRec&&s.buildings.find(b=>b.id===homeRec.hall&&b.id!==v.hall),road=!!hall&&!!home&&joinedByRoad(g,hall,home);
 const foreign=people.filter(u=>(u.originTeam!==undefined&&u.originTeam!==team)||u.enslavedFrom!==undefined).length;
 const hunger=people.length?people.reduce((n,u)=>n+clamp01((u.hunger||0)/RIVAL_SETTLEMENT_RULES.hungerScale),0)/people.length:0;
 let nd=Infinity,hostile=false,near=-1;
 if(hall)for(const b of s.buildings){if(b.team===team||b.team===3||b.type!=='townhall'||b.hp<=0||!g.finished(b))continue;const d=dist(b,hall);if(d<nd||(d===nd&&b.team<near)){nd=d;near=b.team;}}
 if(hall)for(const b of s.buildings){if(b.team===team||b.type!=='townhall'||b.hp<=0||!g.finished(b))continue;if(dist(b,hall)<RIVAL_SETTLEMENT_RULES.mildFrontierMeters&&(b.team===3||!!g.tribe(b.team)?.hostile))hostile=true;}
 const guards=hall?s.units.filter(u=>u.team===team&&u.hp>0&&armed(u)&&!isDependent(g,u)&&dist(u,hall)<RIVAL_SETTLEMENT_RULES.guardMeters).length:0;
 const needed=RIVAL_SETTLEMENT_RULES.neededGuards,close=Number.isFinite(nd)&&nd<500;
 const tension=g.tribe(team)?.tension||0;
 return{charter:'colony',residents:people.length,capitalResidents,routeMetres:Math.round(v.distance*(road?ROUTE_RULES.roadDistance:1)),selfSufficiency:v.selfSufficiency,levy:0,
  hunger,raidedUnrelieved:false,expiredRequests:0,foreignShare:people.length?foreign/people.length:0,dialectDistance:0,governor:seatedAt(g,team,v.hall),
  foreignInfluence:Number.isFinite(nd)?clamp01((RIVAL_SETTLEMENT_RULES.mildFrontierMeters-nd)/RIVAL_SETTLEMENT_RULES.mildFrontierMeters):0,foreignPost:false,
  rivalDiplomacy:.5,armedResidents:Math.min(needed,guards),armedNeeded:needed,linkScore:hall&&home?linkScore(g,hall,home,team):0,kinSeat:false,sharedWorks:0,hostileNear:hostile?1:0,
  legitimacy:Math.max(0,Math.min(100,legitimacy)),
  ...(tension>0.3?{coercedAge:Math.max(0,(1-tension)*3600)}:{}),
  frontier:{rivalMeters:close?nd:null,claimStrength:.25+.75*Math.min(1,guards/needed)}};
}
/** Realm context for a rival: its daughter halls against an administration of two (no governors yet). */
export function rivalRealm(views:readonly SettlementView[],counts:(hall:number)=>number,written=0):RealmContext{
 const halls:HallCount[]=views.map(v=>({charter:'colony',residents:counts(v.hall)}));
 return{load:hallLoad(halls),capacity:adminCapacity(0,false)+written};
}
/** Pressure (0..1) and the plain-words reasons for one rival hall from the term ledger; replaces pressureOf when state.settlements exists. */
export function rivalPressure(g:Game,team:number,v:SettlementView,views:readonly SettlementView[],legitimacy:number):{value:number;reasons:string[];allegiance:number}{
 const view=rivalHallView(g,team,v,legitimacy),byHall=new Map(views.map(x=>[x.hall,x.residents]));
 const ev=evaluateHall(view,rivalRealm(views,h=>byHall.get(h)??0,writtenHold(g,team))),armed=armedMany(g,team)?.05:0;
 const reasons=ev.top.filter(t=>t.value!==0).map(t=>`${t.cause} (${t.value>0?'+':''}${t.value})`).slice(0,4);
 if(armed)reasons.push('its people have iron spears of their own');
 return{value:Math.round(Math.min(1,ev.pressure+armed)*1000)/1000,reasons,allegiance:ev.allegiance};
}
