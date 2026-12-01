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
export type AdornTarget={target:'building';id:number}|{target:'wonder';id:number}|{target:'hanging';id:number;cloth:'blueCloth'|'purpleCloth'}|{target:'regalia'};
export type LadderCWorks={facings:{kind:'b'|'w';id:number;slabs:number}[];hangings:{id:number;cloth:'blueCloth'|'purpleCloth'}[];regalia?:number;gifts?:number};
export const ladderCOn=(g:Pick<Game,'state'>)=>g.state.ladderC===1;
const works=(g:Game)=>(g.state as unknown as {ladderCWorks?:LadderCWorks}).ladderCWorks;
const ensure=(g:Game)=>{const s=g.state as unknown as {ladderCWorks?:LadderCWorks};return s.ladderCWorks??={facings:[],hangings:[]};};
const have=(g:Game,k:ItemKind)=>Math.floor(g.tribe(0)?.items?.[k]||0);
const spend=(g:Game,k:ItemKind,n:number)=>{const it=g.tribe(0).items!;it[k]=(it[k]||0)-n;};
const finishedHall=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
/** Why an adornment cannot be done now (null = it can). */
export function adornIssue(g:Game,a:AdornTarget):string|null{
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
export function adorn(g:Game,a:AdornTarget):{accepted:boolean;reason:string}{
 const issue=adornIssue(g,a);if(issue)return{accepted:false,reason:issue};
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
