/** What the player can decide about the sea, on the dock's own card: fighting ships and pirates. A few lines, a few buttons. */
import {bunkerIssue} from './bunkers';
import type {Game} from '../sim';
import {registerEraPart} from '../eras/shared/registry';
import {boatCrew} from '../boats';
import {boatClass} from '../boatClasses';
import {knownSettlementSite} from '../barter';
import {dockAt} from './harbour';
import {buildWarship,manShip,seaDanger,seaTasks,sendShip,warPlans,warships,type SeaTask} from './navy';
import {goHome,foes} from './war';
import {hirePirates,payPirates,piratePrice,seaLosses,type PirateBand} from './pirates';
const nameShip=(g:Game,b:Parameters<typeof boatClass>[0])=>boatClass(b).name;
const taskKinds=[['guard','Guard our cargo'],['hunt','Hunt the enemy ship'],['hold','Block an enemy harbour']] as const;
registerEraPart({id:'fleet',
 card:(g,b)=>{if(b.type!=='dock')return null;const mine=warships(g,b.team),plan=warPlans(g,b.team)[0];if(!mine.length&&!plan)return null;
  const here=mine.filter(s=>dockAt(g,s,b.team)?.id===b.id),free=here.find(s=>!s.war),out=mine.filter(s=>s.war),tasks:SeaTask[]=free?seaTasks(g,free):[];
  const lines=mine.map(s=>`${nameShip(g,s)}: ${s.war?{hunt:'after an enemy',guard:'guarding a cargo ship',hold:'before an enemy harbour',home:'on the way home',land:'carrying our fighters over',wait:'waiting for our fighters'}[s.war.kind]:boatCrew(g,s.id).length?'manned':'at the quay'}${s.hp<boatClass(s).maxHp*.6?', damaged':''}`).slice(0,5);
  if(!mine.length)lines.push(seaDanger(g,b.team)>0?'Our ships have nobody to guard them':'The water is quiet');
  return{title:'Fighting ships',lines,choices:[...(plan?[{id:'fleet:build',label:`Build a ${plan.name.toLowerCase()}`}]:[]),...taskKinds.filter(([k])=>tasks.some(t=>t.kind===k)).map(([k,label])=>({id:`fleet:${k}`,label:k==='hold'?tasks.find(t=>t.kind===k)!.words.replace('Before','Block'):label})),...(out.length?[{id:'fleet:home',label:'Call them home'}]:[])]};},
 choose:(g,team,b,choice)=>{
  if(choice==='build')return buildWarship(g,team,b.id).reason;const mine=warships(g,team);
  if(choice==='home'){for(const s of mine)if(s.war)goHome(g,s);return'The ships are called home';}
  const s=mine.find(s=>!s.war&&dockAt(g,s,team)?.id===b.id);if(!s)return null;const t=seaTasks(g,s).find(t=>t.kind===choice);if(!t)return'There is nothing of the kind near';
  const dry=bunkerIssue(g,s);if(dry)return dry;if(!boatCrew(g,s.id).length&&!manShip(g,s))return'Too few people are free, or there are no weapons for them';sendShip(g,s,t,true);return t.words;}});
const known=(g:Game,team:number)=>(g.state.sea?.pirates??[]).filter(p=>p.known.includes(team));
const price=(g:Game,p:PirateBand,team:number,hire=false)=>{const q=piratePrice(g,p,team,hire);return q.pay?q.pay.map(l=>`${Math.ceil(l.amount)} ${l.kind}`).join(', '):null;};
const targets=(g:Game,team:number)=>g.state.tribes.filter(t=>t.id!==team&&t.id!==3&&t.alive&&!!knownSettlementSite(g,t.id,team)).sort((a,b)=>Number(foes(g,team,b.id))-Number(foes(g,team,a.id))||a.id-b.id).slice(0,3);
registerEraPart({id:'pirates',
 card:(g,b)=>{if(b.type!=='dock')return null;const p=known(g,b.team)[0];if(!p)return null;const paid=(p.paid[b.team]??0)>g.state.time,lost=Math.round(seaLosses(g,b.team)),pay=price(g,p,b.team),hire=price(g,p,b.team,true);
  return{title:p.name,lines:[paid?'They have our goods and leave our ships alone':`Pirates. They have taken goods worth ${lost} from us this year`,...(p.hired&&p.hired.until>g.state.time&&p.hired.by===b.team?[`Hired against ${g.tribe(p.hired.against)?.name}`]:[])],
   choices:[...(paid?[]:[{id:'pirates:pay',label:`Pay them to stay away${pay?`: ${pay}`:''}`,issue:pay?null:'We cannot spare what they ask'}]),...(p.hired&&p.hired.until>g.state.time?[]:targets(g,b.team).map((t,i)=>({id:`pirates:hire${'abc'[i]}`,label:`Hire against ${t.name}${hire?`: ${hire}`:''}`,issue:hire?null:'We cannot spare what they ask'})))]};},
 choose:(g,team,_b,choice)=>{const p=known(g,team)[0];if(!p)return null;if(choice==='pay')return payPirates(g,p.id,team).reason;const t=targets(g,team)['abc'.indexOf(choice.slice(4))];return t?hirePirates(g,p.id,team,t.id).reason:null;}});
