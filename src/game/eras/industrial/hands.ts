/** The people at the machines, and those the machines replaced. Steam cloth takes the hand weavers' work: they break machines. Long work at engines and in pits wears people out: they strike.
 *  Shorter hours, higher pay or armed men end it, each at its own price. A mill without cotton leaves a whole town idle. Every people by the same rules. */
import type {Game} from '../../sim';
import {registerProductionPracticeHook,registerRecipeIssue,registerTickHook} from '../../extensions';
import {simulationDaySeconds,yearSecondsOf} from '../../calendarPacing';
import {lifeEvent} from '../../communities';
import {serviceOn} from '../../ages/serving';
import {registerIllness,registerPeace} from '../hooks';
import {noteFor} from '../seams';
import {modernOf,modernTeam} from '../modern';
import {setTerm,termOn} from '../state';
import {steamKnown} from '../steam';
export const HANDS={/** one steam load of cloth */loom:.12,loomFade:.012,loomCalm:10,breakAt:.8,/** one load at engine or pit */strain:.055,rest:.02,short:.35,shortPace:.85,strikeCalm:6,/** days before hunger sends them back */wait:12,after:.45,idleCalm:6,brokenCalm:7,armed:3,/** illness each engine house adds */smoke:.12} as const;
const HARD=new Set(['millCotton','millWool','blowSteel','meltOldIron','hewCoal','hewIronstone','windDeepCoal']),CLOTH=new Set(['millCotton','millWool']);
const count=(g:Game,team:number,types:string[])=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&types.includes(b.type)&&g.finished(b)).length;
export const onStrike=(g:Game,team:number)=>modernOf(g.state,team).strikeAt!==undefined;
export const strikeIssue=(g:Game,team:number)=>onStrike(g,team)?'The hands are on strike. Settle it at the workers\' hall, or wait them out':null;
/** One engine to each great works. */
const engineIssue=(g:Game,team:number)=>!steamKnown(g,team)?'Nobody here can build a steam engine yet':(g.tribe(team).items?.steamEngine??0)<count(g,team,['cottonMill','steelworks'])?'Needs one steam engine in store for each mill and steelworks':null;
for(const r of ['millCotton','millWool','blowSteel','meltOldIron'])registerRecipeIssue(r,(g,team)=>strikeIssue(g,team)??engineIssue(g,team));
export const armedMen=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>u.maxHp*.35&&!u.prisoner&&(u.militia||u.type!=='worker'&&u.type!=='leader')).length;
registerRecipeIssue('payHands',(g,team)=>onStrike(g,team)?null:'There is no strike to settle');
registerRecipeIssue('breakStrike',(g,team)=>!onStrike(g,team)?'There is no strike to break':armedMen(g,team)<HANDS.armed?`Needs ${HANDS.armed} armed men`:null);
/** Work at engines while hours are short. */
export const steamPace=(g:Game,team:number,recipe:string)=>HARD.has(recipe)&&serviceOn(g,team,'shortHours')?HANDS.shortPace:1;
export function strike(g:Game,team:number){const m=modernTeam(g.state,team);if(m.strikeAt!==undefined)return;m.strain=1;m.strikeAt=g.state.time;lifeEvent(g,team,'The hands laid down their tools');if(team===0)g.banner('Strike: mills, steelworks and pits stand still until it is settled',7);}
function settle(g:Game,team:number,strain:number,text:string){const m=modernTeam(g.state,team);delete m.strikeAt;m.strain=strain;lifeEvent(g,team,text);if(team===0)g.banner(text,5);}
/** Hand weavers go for the engine that took their bread. */
export function breakMachines(g:Game,team:number):boolean{
 const mill=g.state.buildings.find(b=>b.team===team&&b.type==='cottonMill'&&b.hp>0&&g.finished(b));if(!mill)return false;mill.hp=Math.max(mill.maxHp*.1,mill.hp-mill.maxHp*.5);modernTeam(g.state,team).loom=.35;
 lifeEvent(g,team,'Hand weavers broke into the mill and smashed its machines',mill.x,mill.z);if(team===0)g.banner('Hand weavers broke into the mill and smashed its machines',7);return true;
}
registerProductionPracticeHook('modern:hands',(g,ev)=>{
 const t=ev.team,r=ev.recipe as string;
 if(r==='payHands'){settle(g,t,0,'Pay was raised and the hands went back to work');return;}
 if(r==='breakStrike'){if(!onStrike(g,t))return;let hurt=0;for(const u of g.state.units)if(hurt<2&&u.team===t&&u.type==='worker'&&!u.militia&&u.id!==ev.makerId&&u.hp>u.maxHp*.6){u.hp-=u.maxHp*.4;hurt++;}setTerm(g.state,'broken:'+t,yearSecondsOf(g.state));settle(g,t,HANDS.after,'Armed men broke the strike. It will not be forgotten');return;}
 if(!HARD.has(r))return;const m=modernTeam(g.state,t),short=serviceOn(g,t,'shortHours');
 if(m.strikeAt===undefined){m.strain=Math.min(1,m.strain+HANDS.strain*(short?HANDS.short:1));if(m.strain>=1)strike(g,t);}
 if(CLOTH.has(r)){m.milled=true;setTerm(g.state,'mill:'+t,yearSecondsOf(g.state)/2);if(count(g,t,['weavingHall','fibreWorkshop','tailor'])){m.loom=Math.min(1,m.loom+HANDS.loom*(short?.5:1));if(m.loom>=HANDS.breakAt)breakMachines(g,t);}}
});
/** A town that lives by the mill and has nothing to put in it. */
export const millsIdle=(g:Game,team:number)=>!!modernOf(g.state,team).milled&&!termOn(g.state,'mill:'+team)&&count(g,team,['cottonMill'])>0;
registerPeace('modern:loom',(g,team)=>{const l=modernOf(g.state,team).loom;return l>.1?{calm:-HANDS.loomCalm*l,why:'Hand weavers lost their work to steam'}:null;});
registerPeace('modern:strike',(g,team)=>onStrike(g,team)?{calm:-HANDS.strikeCalm,why:'The hands are on strike'}:null);
registerPeace('modern:broken',(g,team)=>termOn(g.state,'broken:'+team)?{calm:-HANDS.brokenCalm,why:'A strike was broken by force'}:null);
registerPeace('modern:idle',(g,team)=>millsIdle(g,team)?{calm:-HANDS.idleCalm,why:'The mills stand idle and so do their people'}:null);
/** Coal smoke in the streets: every engine house makes lungs worse. */
registerIllness('modern:smoke',(g,team)=>1+Math.min(.5,HANDS.smoke*count(g,team,['cottonMill','steelworks','ironworks','powerStation'])));
noteFor('cottonMill',(g,b)=>onStrike(g,b.team)?'On strike':millsIdle(g,b.team)?'Standing idle: no cotton or wool to work':null);
noteFor('steelworks',(g,b)=>onStrike(g,b.team)?'On strike':null);
noteFor('workersHall',(g,b)=>onStrike(g,b.team)?'A strike is on. Raise pay, or break it with armed men':modernOf(g.state,b.team).strain>.5?'The hands are worn out and close to a strike':null);
const day=new WeakMap<Game,number>();
export function handsDay(g:Game){const all=g.state.modern?.teams;if(!all)return;for(const[k,m]of Object.entries(all)){const team=Number(k);
 m.loom=Math.max(0,m.loom-HANDS.loomFade);m.dug=Math.max(0,m.dug-.04);
 if(m.strikeAt===undefined)m.strain=Math.max(0,m.strain-HANDS.rest);else if(g.state.time-m.strikeAt>=HANDS.wait*simulationDaySeconds)settle(g,team,HANDS.after,'Hunger drove the hands back to work');}}
registerTickHook('modern:hands',g=>{const d=Math.floor(g.state.time/simulationDaySeconds),last=day.get(g);if(last===d)return;day.set(g,d);if(last!==undefined)handsDay(g);});
