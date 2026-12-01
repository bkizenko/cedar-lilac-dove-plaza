/** Ladder C consumers (ERA4): marble slabs face temples, town halls, universities and standing wonders; woad-blue and Tyrian purple cloth hang in the
 * town hall, robe the ruler and go out as gifts. Everything is a paid spend from the society's own items (nothing is minted) and each adornment adds a
 * fixed prestige row to civicPrestige. Present only in worlds with state.ladderC; default worlds have no record and no row (bit-identical). Game units. */
import type {Game} from '../sim';
import type {BldType} from '../types';
import type {ItemKind} from '../production';
import {liveWonders} from '../wonderRules';
export const ADORN_RULES={version:1,
 facing:{townhall:{slabs:8,points:10},temple:{slabs:10,points:14},university:{slabs:8,points:10}} as Partial<Record<BldType,{slabs:number;points:number}>>,
 wonder:{slabs:14,points:12},
 hanging:{blueCloth:{cloth:4,points:5},purpleCloth:{cloth:3,points:11}} as Record<'blueCloth'|'purpleCloth',{cloth:number;points:number}>,
 regalia:{purpleCloth:2,blueCloth:1,points:8},
 /** trust a cloth gift adds on top of the food gift (the carrier hands over one bolt) */
 giftTrust:{blueCloth:.08,purpleCloth:.2} as Record<'blueCloth'|'purpleCloth',number>,
 maxRecords:64} as const;
/** Ladder D consumers (ERA5): window glass glazes finished temples, town halls and universities; broadcloth hangs as tapestry in the town hall; ink and paper seal a charter. Paid from the society's own items, fixed prestige rows, present only in worlds with state.ladderD. */
export const ADORN_D_RULES={version:1,
 glazing:{townhall:{panes:6,points:9},temple:{panes:8,points:12},university:{panes:6,points:9}} as Partial<Record<BldType,{panes:number;points:number}>>,
 tapestry:{broadcloth:4,points:7},charter:{ink:3,paper:2,points:8},maxRecords:64} as const;
export type AdornTarget={target:'building';id:number}|{target:'wonder';id:number}|{target:'hanging';id:number;cloth:'blueCloth'|'purpleCloth'}|{target:'regalia'}|{target:'glazing';id:number}|{target:'tapestry';id:number}|{target:'charter'};
export type LadderDWorks={glazings:{id:number}[];tapestries:{id:number}[];charters?:number};
export type LadderCWorks={facings:{kind:'b'|'w';id:number;slabs:number}[];hangings:{id:number;cloth:'blueCloth'|'purpleCloth'}[];regalia?:number;gifts?:number};
export const ladderCOn=(g:Pick<Game,'state'>)=>g.state.ladderC===1;
export const ladderDOn=(g:Pick<Game,'state'>)=>g.state.ladderD===1;
const worksD=(g:Game)=>(g.state as unknown as {ladderDWorks?:LadderDWorks}).ladderDWorks;
const ensureD=(g:Game)=>{const s=g.state as unknown as {ladderDWorks?:LadderDWorks};return s.ladderDWorks??={glazings:[],tapestries:[]};};
const works=(g:Game)=>(g.state as unknown as {ladderCWorks?:LadderCWorks}).ladderCWorks;
const ensure=(g:Game)=>{const s=g.state as unknown as {ladderCWorks?:LadderCWorks};return s.ladderCWorks??={facings:[],hangings:[]};};
const have=(g:Game,k:ItemKind)=>Math.floor(g.tribe(0)?.items?.[k]||0);
const spend=(g:Game,k:ItemKind,n:number)=>{const it=g.tribe(0).items!;it[k]=(it[k]||0)-n;};
const finishedHall=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
/** Why an adornment cannot be done now (null = it can). */
export function adornIssue(g:Game,a:AdornTarget):string|null{
 if(a.target==='glazing'||a.target==='tapestry'||a.target==='charter')return adornIssueD(g,a);
 if(!ladderCOn(g))return 'This world has no marble or dyed cloth';
 const w=works(g);
 if(w&&(w.facings.length+w.hangings.length)>=ADORN_RULES.maxRecords)return 'The hall has no more room for adornments';
 if(a.target==='building'){
  const b=g.state.buildings.find(x=>x.id===a.id&&x.team===0&&x.hp>0&&g.finished(x)),r=b&&ADORN_RULES.facing[b.type];
  if(!b||!r)return 'Only a finished temple, town hall or university can be faced in marble';
  if(w?.facings.some(f=>f.kind==='b'&&f.id===a.id))return 'Already faced in marble';
  return have(g,'marbleSlab')<r.slabs?`Needs ${r.slabs} dressed marble slabs`:null;
 }
 if(a.target==='wonder'){
  const r=liveWonders(g).find(x=>x.id===a.id&&x.team===0&&!x.project&&x.done!==undefined);
  if(!r)return 'Only a finished wonder of yours can be faced in marble';
  if(w?.facings.some(f=>f.kind==='w'&&f.id===a.id))return 'Already faced in marble';
  return have(g,'marbleSlab')<ADORN_RULES.wonder.slabs?`Needs ${ADORN_RULES.wonder.slabs} dressed marble slabs`:null;
 }
 if(a.target==='hanging'){
  if(!finishedHall(g,a.id))return 'Hangings go in a finished town hall';
  if(w?.hangings.some(h=>h.id===a.id&&h.cloth===a.cloth))return 'That hall already has these hangings';
  const r=ADORN_RULES.hanging[a.cloth];if(!r)return 'Unknown cloth';
  return have(g,a.cloth)<r.cloth?`Needs ${r.cloth} ${a.cloth==='blueCloth'?'woad-blue':'Tyrian purple'} cloth`:null;
 }
 if(a.target==='regalia'){
  if((w?.regalia||0)>0)return 'The ruler is already robed';
  const r=ADORN_RULES.regalia;if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)))return 'The ruler is robed at a finished town hall';
  return have(g,'purpleCloth')<r.purpleCloth||have(g,'blueCloth')<r.blueCloth?`Needs ${r.purpleCloth} purple and ${r.blueCloth} blue cloth`:null;
 }
 return 'Unknown adornment';
}
function adornIssueD(g:Game,a:Extract<AdornTarget,{target:'glazing'|'tapestry'|'charter'}>):string|null{
 if(!ladderDOn(g))return 'This world has no window glass, broadcloth or ink';
 const w=worksD(g),R=ADORN_D_RULES;
 if(w&&(w.glazings.length+w.tapestries.length)>=R.maxRecords)return 'The hall has no more room for adornments';
 if(a.target==='glazing'){
  const b=g.state.buildings.find(x=>x.id===a.id&&x.team===0&&x.hp>0&&g.finished(x)),r=b&&R.glazing[b.type];
  if(!b||!r)return 'Only a finished temple, town hall or university can be glazed';
  if(w?.glazings.some(f=>f.id===a.id))return 'Already glazed';
  return have(g,'glassPane')<r.panes?`Needs ${r.panes} window glass panes`:null;
 }
 if(a.target==='tapestry'){
  if(!finishedHall(g,a.id))return 'Tapestries hang in a finished town hall';
  if(w?.tapestries.some(f=>f.id===a.id))return 'That hall already has its tapestry';
  return have(g,'broadcloth')<R.tapestry.broadcloth?`Needs ${R.tapestry.broadcloth} broadcloth`:null;
 }
 if((w?.charters||0)>0)return 'The charter is already sealed';
 if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)))return 'A charter is sealed at a finished town hall';
 return have(g,'ink')<R.charter.ink||have(g,'paper')<R.charter.paper?`Needs ${R.charter.ink} ink and ${R.charter.paper} paper`:null;
}
export function adorn(g:Game,a:AdornTarget):{accepted:boolean;reason:string}{
 const issue=adornIssue(g,a);if(issue)return{accepted:false,reason:issue};
 if(a.target==='glazing'||a.target==='tapestry'||a.target==='charter'){
  const w=ensureD(g),R=ADORN_D_RULES;
  if(a.target==='glazing'){const b=g.state.buildings.find(x=>x.id===a.id)!;spend(g,'glassPane',R.glazing[b.type]!.panes);w.glazings.push({id:a.id});}
  else if(a.target==='tapestry'){spend(g,'broadcloth',R.tapestry.broadcloth);w.tapestries.push({id:a.id});}
  else{spend(g,'ink',R.charter.ink);spend(g,'paper',R.charter.paper);w.charters=1;}
  g.banner(a.target==='glazing'?'Window glass is set':a.target==='tapestry'?'A broadcloth tapestry hangs in the hall':'The charter is sealed',4);
  return{accepted:true,reason:'Adorned from your own stores'};
 }
 const w=ensure(g);
 if(a.target==='building'){const b=g.state.buildings.find(x=>x.id===a.id)!,r=ADORN_RULES.facing[b.type]!;spend(g,'marbleSlab',r.slabs);w.facings.push({kind:'b',id:a.id,slabs:r.slabs});}
 else if(a.target==='wonder'){spend(g,'marbleSlab',ADORN_RULES.wonder.slabs);w.facings.push({kind:'w',id:a.id,slabs:ADORN_RULES.wonder.slabs});}
 else if(a.target==='hanging'){spend(g,a.cloth,ADORN_RULES.hanging[a.cloth].cloth);w.hangings.push({id:a.id,cloth:a.cloth});}
 else{spend(g,'purpleCloth',ADORN_RULES.regalia.purpleCloth);spend(g,'blueCloth',ADORN_RULES.regalia.blueCloth);w.regalia=1;}
 g.banner(a.target==='regalia'?'The ruler is robed in purple and blue':a.target==='hanging'?'Dyed hangings brighten the hall':'Marble facing is laid',4);
 return{accepted:true,reason:'Adorned from your own stores'};
}
/** Prestige rows from standing adornments (a lost or fallen target stops counting; the spend is not refunded). */
export function adornPrestige(g:Game,team=0):{total:number;rows:{id:string;points:number}[]}{
 const rows:{id:string;points:number}[]=[],w=works(g);
 if(team!==0||!ladderCOn(g)||!w)return{total:0,rows};
 for(const f of w.facings){
  if(f.kind==='b'){const b=g.state.buildings.find(x=>x.id===f.id&&x.team===0&&x.hp>0&&g.finished(x)),r=b&&ADORN_RULES.facing[b.type];if(b&&r)rows.push({id:`facing:${b.type}:${b.id}`,points:r.points});}
  else if(liveWonders(g).some(x=>x.id===f.id&&x.team===0))rows.push({id:`facing:wonder:${f.id}`,points:ADORN_RULES.wonder.points});
 }
 for(const h of w.hangings)if(finishedHall(g,h.id))rows.push({id:`hanging:${h.cloth}:${h.id}`,points:ADORN_RULES.hanging[h.cloth].points});
 if(w.regalia)rows.push({id:'regalia',points:ADORN_RULES.regalia.points});
 return{total:rows.reduce((n,r)=>n+r.points,0),rows};
}
export const validLadderCWorks=(s:{ladderC?:unknown;ladderCWorks?:unknown;nextId:number}):boolean=>{
 const w=s.ladderCWorks as LadderCWorks|undefined;if(w===undefined)return true;
 const ok=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0&&Number(v)<s.nextId;
 return s.ladderC===1&&!!w&&typeof w==='object'&&Array.isArray(w.facings)&&Array.isArray(w.hangings)&&w.facings.length<=ADORN_RULES.maxRecords&&w.hangings.length<=ADORN_RULES.maxRecords&&
  w.facings.every(f=>!!f&&(f.kind==='b'||f.kind==='w')&&ok(f.id)&&Number.isFinite(f.slabs)&&f.slabs>=0)&&w.hangings.every(h=>!!h&&ok(h.id)&&(h.cloth==='blueCloth'||h.cloth==='purpleCloth'))&&
  (w.regalia===undefined||w.regalia===1)&&(w.gifts===undefined||Number.isSafeInteger(w.gifts)&&w.gifts>=0);
};
/** A food gift may carry one bolt of dyed cloth: take it from the stores onto the carrier (null = none carried). */
export function takeGiftCloth(g:Game):'blueCloth'|'purpleCloth'|null{
 if(!ladderCOn(g))return null;
 const k=have(g,'purpleCloth')>=1?'purpleCloth':have(g,'blueCloth')>=1?'blueCloth':null;
 if(k)spend(g,k,1);return k;
}
/** On arrival the rival keeps the bolt and trusts a little more. */
export function giveGiftCloth(g:Game,team:number,k:'blueCloth'|'purpleCloth'){
 const r=g.tribe(team);if(!r)return;const it=r.items??={};it[k]=(it[k]||0)+1;
 r.trust=Math.min(1,(r.trust||0)+ADORN_RULES.giftTrust[k]);const w=ensure(g);w.gifts=(w.gifts||0)+1;
}

/** Prestige rows from standing ladder D adornments (a lost target stops counting; the spend is not refunded). */
export function adornDPrestige(g:Game,team=0):{total:number;rows:{id:string;points:number}[]}{
 const rows:{id:string;points:number}[]=[],w=worksD(g),R=ADORN_D_RULES;
 if(team!==0||!ladderDOn(g)||!w)return{total:0,rows};
 for(const f of w.glazings){const b=g.state.buildings.find(x=>x.id===f.id&&x.team===0&&x.hp>0&&g.finished(x)),r=b&&R.glazing[b.type];if(b&&r)rows.push({id:`glazing:${b.type}:${b.id}`,points:r.points});}
 for(const h of w.tapestries)if(finishedHall(g,h.id))rows.push({id:`tapestry:${h.id}`,points:R.tapestry.points});
 if(w.charters)rows.push({id:'charter',points:R.charter.points});
 return{total:rows.reduce((n,r)=>n+r.points,0),rows};
}
export const validLadderDWorks=(s:{ladderD?:unknown;ladderDWorks?:unknown;nextId:number}):boolean=>{
 const w=s.ladderDWorks as LadderDWorks|undefined;if(w===undefined)return true;
 const ok=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0&&Number(v)<s.nextId;
 return s.ladderD===1&&!!w&&typeof w==='object'&&Array.isArray(w.glazings)&&Array.isArray(w.tapestries)&&w.glazings.length<=ADORN_D_RULES.maxRecords&&w.tapestries.length<=ADORN_D_RULES.maxRecords&&
  w.glazings.every(f=>!!f&&ok(f.id))&&w.tapestries.every(f=>!!f&&ok(f.id))&&(w.charters===undefined||w.charters===1);
};
