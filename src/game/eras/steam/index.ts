/** Steam before its age. A people with fine bronze work may make a ball that spins by steam: a wonder for visitors, and nothing more. It becomes a pump
 *  only where four things meet: pits that have filled with water, a coal seam beside them, iron and bronze worked well, and no hands to spare for buckets.
 *  A pump keeps the pits dry and opens the ore below the water, burns the seam it stands on, and brings the coal age's smoke with it. Any people can have
 *  this in any age; most never will.
 * Sources: Newcomen's engine of 1712 answered water in mines and was no loss where coal was plentiful (National Museums Scotland); why it did not happen in
 * Rome: Devereaux, acoup.blog 2022-08-26. Amounts are game units. */
import type {Game} from '../../sim';
import type {Building,ResourceNode} from '../../types';
import {registerCounterReader,registerProductionPracticeHook,registerRecipeIssue} from '../../extensions';
import {methodWorking,methodsOn,methodPeople} from '../../methods/state';
import {hasTaskCommitment} from '../../workCommitments';
import {yearScaleOf} from '../../calendarPacing';
import {registerCardNote,registerIllness,registerPeace} from '../hooks';
import {setTerm,termOn} from '../state';

export const STEAM={/** share of the ore left at which a low pit meets the water */deep:.4,/** metres above the water that count as low */low:9,/** digging takes this much longer in a wet pit, and in one kept dry */wet:1.5,dry:.9,
 reach:60,seam:120,town:170,burn:6,term:400,/** ore below the water that one round of pumping opens (at least one load a pit) */open:.04,smoke:1.12,soot:2,smokeReach:120,toy:1,/** no more than one grown person in twelve idle */spare:12} as const;
const pits=(g:Game)=>[...g.state.iron,...g.state.copper];
/** A pit dug down to the water; what is left of its ore lies below, even when none can be reached any more. */
export const flooded=(g:Game,n:ResourceNode)=>(n.kind==='iron'||n.kind==='copper')&&n.amount<(n.maxAmt||0)*STEAM.deep&&g.height(n.x,n.z)-g.waterAt(n.x,n.z)<STEAM.low;
const working=(g:Game,b:Building)=>b.type==='pumpHouse'&&b.hp>0&&g.finished(b)&&termOn(g.state,'pump:'+b.id);
const pumped=(g:Game,n:{x:number;z:number})=>g.state.buildings.some(b=>working(g,b)&&Math.hypot(b.x-n.x,b.z-n.z)<=STEAM.reach);
/** How much longer a load takes in this pit: buckets first, then the pick. */
export const pitPace=(g:Game,n:ResourceNode)=>flooded(g,n)?pumped(g,n)?STEAM.dry:STEAM.wet:1;
export const seamBy=(g:Game,p:{x:number;z:number},reach:number=STEAM.seam)=>g.state.ladderE!==1?undefined:(g.state.lodes??[]).filter(l=>l.kind==='coal'&&l.amount>=STEAM.burn&&Math.hypot(l.x-p.x,l.z-p.z)<=reach).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
/** Flooded pits within a day's walk of this people's towns, those with coal beside them first. */
export function wetPits(g:Game,team:number):ResourceNode[]{
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 return pits(g).filter(n=>flooded(g,n)&&halls.some(h=>Math.hypot(h.x-n.x,h.z-n.z)<=STEAM.town)&&(team!==0||g.exploredAt(n.x,n.z))).sort((a,b)=>Number(!!seamBy(g,b))-Number(!!seamBy(g,a))||a.id-b.id);
}
export function handsDear(g:Game,team:number):boolean{const folk=methodPeople(g,team);return folk.length>0&&folk.filter(u=>u.order==='idle'&&!u.jobLock&&!hasTaskCommitment(u)).length*STEAM.spare<=folk.length;}
/** 'pits:flooded', 'pits:coal' (coal beside a flooded pit), 'pits:hands' (nobody to spare for bailing). */
registerCounterReader('pits',(g,team,key)=>{if(key==='hands')return Number(handsDear(g,team));const wet=wetPits(g,team);return key==='flooded'?wet.length:key==='coal'?Number(!!wet[0]&&!!seamBy(g,wet[0])):0;});
const near=(g:Game,b:Building)=>pits(g).filter(n=>flooded(g,n)&&Math.hypot(n.x-b.x,n.z-b.z)<=STEAM.reach);
registerRecipeIssue('pumpMine',(g,_team,b)=>!near(g,b).length?`No flooded pit within ${STEAM.reach} metres`:!seamBy(g,b)?`No coal seam within ${STEAM.seam} metres to burn`:null);
registerProductionPracticeHook('steam:pump',(g,ev)=>{
 if(ev.recipe!=='pumpMine')return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace),seam=b&&seamBy(g,b);if(!b||!seam)return;
 seam.amount=Math.max(0,seam.amount-STEAM.burn);setTerm(g.state,'pump:'+b.id,STEAM.term*yearScaleOf(g.state));
 for(const n of near(g,b)){const most=n.maxAmt||0;n.amount=Math.max(n.amount,Math.min(Math.floor(most*(STEAM.deep-.01)),Math.floor(n.amount)+Math.max(1,Math.round(most*STEAM.open))));}
});
/** A pump house near homes: coal smoke in the street, long before the coal age. */
export const sooty=(g:Game,team:number)=>g.state.buildings.some(b=>b.team===team&&working(g,b)&&g.state.buildings.some(h=>h.team===team&&h.type==='townhall'&&h.hp>0&&Math.hypot(h.x-b.x,h.z-b.z)<=STEAM.smokeReach));
registerIllness('steam:smoke',(g,team)=>sooty(g,team)?STEAM.smoke:1);
registerPeace('steam:smoke',(g,team)=>sooty(g,team)?{calm:-STEAM.soot,why:'Coal smoke hangs over the houses'}:null);
registerPeace('steam:toy',(g,team)=>methodsOn(g)&&methodWorking(g,team,'power.steamToy')?{calm:STEAM.toy,why:'People come to see the ball that steam spins'}:null);
registerCardNote('steam:pits',(g,b)=>{
 if(b.type==='pumpHouse'){const seam=seamBy(g,b);return working(g,b)?`Pumping: pits near here are dry · coal for ${Math.floor((seam?.amount??0)/STEAM.burn)} more rounds`:near(g,b).length?'Idle. The pits near here are filling':'No flooded pit in reach';}
 return b.type==='quarry'&&near(g,b).some(n=>!pumped(g,n))?'Water stands in the ore pits: digging is slow':null;
});
