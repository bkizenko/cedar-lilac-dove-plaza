/** What the Classical and Medieval ages add to one people: saved record and the few numbers other systems read. Leaf module: type imports only,
 *  so trade, combat and health may read it. Nothing here opens by age: a part exists only once its people have really begun it. */
import type {Game} from '../../sim';
export type CoinRecord={/** share of the face of a coin that is good metal, 0..1 */fine:number;/** what its own people, and strangers, still take it for */home:number;abroad:number;
 /** coins paid out and now in people's hands, outside the store */hands:number;/** coins owed to soldiers */owed:number;/** soldiers serve for wages (true) or as a duty */pay?:boolean;/** they hold land for it instead: no coin, but a season away from home is all they owe */land?:boolean;/** the player chose, so Auto leaves it alone */payChosen?:boolean;
 mint?:'good'|'thin';/** coins put aside at the mill, in flour */flour:number};
export type BreadRight={on?:boolean;chosen?:boolean;/** 0..1: how much people take it for their due */right:number;/** nothing was handed out at the last count */missed?:boolean;given:number};
export type FeverRecord={/** strangers wait outside */shut?:boolean;chosen?:boolean;/** last word about it, for the card */news?:string;at?:number;dead:number};
export type Office={unit:number;since:number;/** kept back from the common store, and lying in the official's own barn */food:number;/** a mission sent to count the store */auditor?:number;auditAt?:number;checked?:number;/** paid to stay loyal until then */bought?:number;/** he has shut his gate against his own ruler, since */defies?:number};
export type LawRecord={strangers:'apart'|'citizens';chosen?:boolean;at:number};
export type TasteRecord={/** 0..1: how used this people is to each */habit:Partial<Record<string,number>>;/** for how many years they had to do without */lack:Partial<Record<string,number>>;ban?:Partial<Record<string,true>>;chosen?:boolean};
export type JusticeRecord={/** what those who are caught must bear */law:'pay'|'body'|'prison';chosen?:boolean;crimes:number;caught:number;/** of late, fading */recent:number;feud?:number;held:{id:number;until:number;deed:'theft'|'fire'|'killing'}[]};
export type ExchangeRecord={price:number;fair:number;/** how far hope has carried prices from what is earned (a logarithm) */hope:number;rise?:number;past:number[];seenAt?:number;slumpUntil?:number;crashes?:number;tight?:boolean;chosen?:boolean};
export type BondageRecord={rule:'allowed'|'forbidden';chosen?:boolean;at:number};
export type PressRecord={rule:'free'|'watched'|'ruler';chosen?:boolean;/** 0..1: how little people believe it */doubt:number;/** part of the way to the next issue */due:number;at:number;issues:number;/** bad things that happened before the last issue, and how many of them were kept back */bad:number;hidden:number;news:string[];/** no paper, or no shop */silent?:boolean};
export type MillRecord={rule?:'free'|'ruler'|'town';chosen?:boolean;/** 0..100 */anger:number;taken:number;brokenAt?:number};
export type HandsRecord={peak:number;/** 0..1 share of hands missing */short:number;answer?:'pay'|'bind';chosen?:boolean;lost:number;leftAt?:number;/** the wage people have grown used to */wage:number;paid?:boolean};
export type FairRecord={on?:boolean;chosen?:boolean;held:number;/** year of the last one, and when the present one closes */year?:number;until?:number;dues:number;loan?:{from:number;n:number;at:number};burnt?:number[]};
export type FieldsRecord={three?:boolean;chosen?:boolean;/** heavy ploughs' wear, in fields ploughed */wear:number;year?:number};
/** those who have been robbed and remember: years it lasts, part of the way to the next payment, years since the last one, years they refuse */
export type FearedRecord=Record<string,{left:number;due:number;paid?:number;off:number}>;
export type TeamWays={feared?:FearedRecord;press?:PressRecord;coin?:CoinRecord;bread?:BreadRight;fever?:FeverRecord;offices?:Record<string,Office>;law?:LawRecord;bondage?:BondageRecord;tastes?:TasteRecord;justice?:JusticeRecord;exchange?:ExchangeRecord;/** shares of a people's working hours */living?:{fields:number;mines:number;shops:number;trade:number;raids?:number};livingTold?:string;mill?:MillRecord;hands?:HandsRecord;fair?:FairRecord;fields?:FieldsRecord;guild?:{rule?:'open'|'closed';chosen?:boolean};/** monasteries standing at the last look */books?:{houses:number}};
export type WaysState={v:1;teams:Record<string,TeamWays>};
type S={ways?:WaysState};
export const waysOf=(g:Game,team:number):TeamWays|undefined=>(g.state as S).ways?.teams[team];
export function ensureWays(g:Game,team:number):TeamWays{const s=g.state as S;s.ways??={v:1,teams:{}};return s.ways.teams[team]??={};}
export const coinOf=(g:Game,team:number):CoinRecord=>ensureWays(g,team).coin??={fine:1,home:1,abroad:1,hands:0,owed:0,flour:0};

/* ---------------- read by other systems ---------------- */
/** How strangers rate this people's coin against its face: 1 until they have weighed a thin one. */
export const coinFaith=(g:Game,team:number)=>waysOf(g,team)?.coin?.abroad??1;
/** How well soldiers fight for this people: a little better on full wages, worse when they are owed. */
export function soldierHeart(g:Game,team:number):number{
 const c=waysOf(g,team)?.coin;if(!c?.pay)return 1;const n=c.owed/Math.max(1,ownedWages.get(c)??1);
 return n<.05?1.06:Math.max(.85,1.06-.42*n);
}
/** A season's wages at the last count; not saved, so a loaded game counts afresh. */
export const ownedWages=new WeakMap<CoinRecord,number>();
/** Gates shut against strangers: fewer traders come. */
export const gatesShut=(g:Game,team:number)=>waysOf(g,team)?.fever?.shut===true;
/** A fair is being held here now. */
export const fairNow=(g:Game,team:number)=>(waysOf(g,team)?.fair?.until??0)>g.state.time;
/** Foreign goods sold at a fair pay a due to whoever keeps the peace there: one coin for every ten of worth. */
export function fairDues(g:Game,a:number,b:number,worth:number){
 for(const [host,guest] of [[a,b],[b,a]]){if(!fairNow(g,host))continue;const from=g.tribe(guest).items??={},to=g.tribe(host).items??={},n=Math.min(Math.floor(from.coins??0),Math.floor(worth/10));if(n<1)continue;
  from.coins=(from.coins??0)-n;to.coins=(to.coins??0)+n;blendCoin(g,host,n,waysOf(g,guest)?.coin?.fine??1);waysOf(g,host)!.fair!.dues+=n;}
}
/** What the masters decided: a closed guild works finer and teaches few; an open one the other way about. Against the plain guild's pace of `base`. */
export const guildWork=(g:Game,team:number,base:number)=>{const r=waysOf(g,team)?.guild?.rule;return r==='closed'?1+(base-1)*1.8:r==='open'?1+(base-1)*.6:base;};
export const guildTeaching=(g:Game,team:number)=>{const r=waysOf(g,team)?.guild?.rule;return r==='closed'?.6:r==='open'?1.15:1;};
/** A coin struck, or received from someone else, blends with what is already held. */
export function blendCoin(g:Game,team:number,n:number,fine:number){
 if(!(n>0))return;const had=waysOf(g,team)?.coin;if(!had&&fine>=.999)return;
 const c=coinOf(g,team),held=Math.max(n,(g.tribe(team).items?.coins??0)+c.hands);c.fine=Math.max(.05,Math.min(1,(c.fine*(held-n)+n*fine)/held));
}
/** Coins from one people reached another: the thin ones go along, and whoever has handled enough of them knows what they are. */
export function coinPassed(g:Game,from:number,to:number,n:number){
 const c=waysOf(g,from)?.coin;blendCoin(g,to,n,c?.fine??1);if(c)c.abroad+=(c.fine-c.abroad)*Math.min(1,n/60);
}

/* ---------------- save ---------------- */
const num=(x:unknown,a=0,b=1e9)=>typeof x==='number'&&Number.isFinite(x)?Math.max(a,Math.min(b,x)):undefined;
const flag=(x:unknown)=>x===true||x===false?x:undefined,one=<T extends string>(x:unknown,all:readonly T[])=>all.includes(x as T)?x as T:undefined;
const clean=<T extends object>(o:T):T=>{for(const k of Object.keys(o) as (keyof T)[])if(o[k]===undefined)delete o[k];return o;};
/** Repairs in place; never rejects a save. */
export function sanitizeWays(s:object){
 const w=(s as S).ways as WaysState|undefined;if(w===undefined)return;if(!w||typeof w!=='object'||w.v!==1||!w.teams||typeof w.teams!=='object'){delete (s as S).ways;return;}
 const teams:WaysState['teams']={};
 for(const [k,r] of Object.entries(w.teams).slice(0,64)){
  if(!/^\d{1,4}$/.test(k)||!r||typeof r!=='object')continue;const t:TeamWays={},is=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
  if(is(r.coin)){const c=r.coin;t.coin=clean({fine:num(c.fine,.05,1)??1,home:num(c.home,.05,1)??1,abroad:num(c.abroad,.05,1)??1,hands:num(c.hands)??0,owed:num(c.owed)??0,flour:num(c.flour)??0,pay:flag(c.pay),land:flag(c.land),payChosen:flag(c.payChosen),mint:one(c.mint,['good','thin'])});}
  if(is(r.bread))t.bread=clean({on:flag(r.bread.on),chosen:flag(r.bread.chosen),right:num(r.bread.right,0,1)??0,missed:flag(r.bread.missed),given:num(r.bread.given)??0});
  if(is(r.fever))t.fever=clean({shut:flag(r.fever.shut),chosen:flag(r.fever.chosen),news:typeof r.fever.news==='string'?r.fever.news.slice(0,200):undefined,at:num(r.fever.at),dead:num(r.fever.dead)??0});
  if(is(r.offices)){t.offices={};for(const [h,o] of Object.entries(r.offices).slice(0,64))if(/^\d+$/.test(h)&&is(o)&&num(o.unit)!==undefined)t.offices[h]=clean({unit:num(o.unit)!,since:num(o.since)??0,food:num(o.food)??0,auditor:num(o.auditor),auditAt:num(o.auditAt),checked:num(o.checked),bought:num(o.bought),defies:num(o.defies)});}
  if(is(r.law))t.law=clean({strangers:one(r.law.strangers,['apart','citizens'])??'apart',chosen:flag(r.law.chosen),at:num(r.law.at)??0});
  if(is(r.justice)&&['pay','body','prison'].includes(r.justice.law as string)){const j=r.justice;t.justice=clean({law:j.law as JusticeRecord['law'],chosen:flag(j.chosen),crimes:num(j.crimes,0,9999)??0,caught:num(j.caught,0,9999)??0,recent:num(j.recent,0,99)??0,feud:num(j.feud,0,20),held:(Array.isArray(j.held)?j.held:[]).filter(h=>is(h)&&num(h.id,0,1e9)!==undefined&&num(h.until,0,1e9)!==undefined&&['theft','fire','killing'].includes(h.deed as string)).slice(0,60).map(h=>({id:h.id as number,until:h.until as number,deed:h.deed as 'theft'}))});}
  if(is(r.exchange)){const x=r.exchange,price=num(x.price,0,1e9),fair=num(x.fair,0,1e9);if(price!==undefined&&fair!==undefined)t.exchange=clean({price,fair,hope:num(x.hope,-1,1.4)??0,rise:num(x.rise,-.6,.6),past:(Array.isArray(x.past)?x.past:[]).filter(n=>num(n,0,1e4)!==undefined).slice(-12) as number[],seenAt:num(x.seenAt,-1e9,1e9),slumpUntil:num(x.slumpUntil,0,1e9),crashes:num(x.crashes,0,99),tight:flag(x.tight),chosen:flag(x.chosen)});}
  if(is(r.living)){const f=(k:string)=>num((r.living as Record<string,unknown>)[k],0,1);const l={fields:f('fields'),mines:f('mines'),shops:f('shops'),trade:f('trade')};if(Object.values(l).every(v=>v!==undefined))t.living={...l,...(f('raids')!==undefined?{raids:f('raids')}:{})} as NonNullable<typeof t.living>;}
  if(typeof r.livingTold==='string'&&['fields','mines','shops','trade','raids'].includes(r.livingTold))t.livingTold=r.livingTold;
  if(is(r.tastes)){const part=(o:unknown,b:number)=>is(o)?Object.fromEntries(Object.entries(o).filter(([k,v])=>/^[a-z]{2,12}$/.test(k)&&num(v,0,b)!==undefined).slice(0,12).map(([k,v])=>[k,num(v,0,b)!])):{};t.tastes=clean({habit:part(r.tastes.habit,1),lack:part(r.tastes.lack,50),ban:is(r.tastes.ban)?Object.fromEntries(Object.keys(r.tastes.ban).filter(k=>/^[a-z]{2,12}$/.test(k)).slice(0,12).map(k=>[k,true as const])):undefined,chosen:flag(r.tastes.chosen)});}
  if(is(r.bondage))t.bondage=clean({rule:one(r.bondage.rule,['allowed','forbidden'])??'allowed',chosen:flag(r.bondage.chosen),at:num(r.bondage.at)??0});
  if(is(r.feared)){t.feared={};for(const [h,o] of Object.entries(r.feared).slice(0,64))if(/^\d{1,4}$/.test(h)&&is(o))t.feared[h]=clean({left:num(o.left,0,9)??0,due:num(o.due,0,4)??0,paid:num(o.paid,0,1e6),off:num(o.off,0,9)??0});}
  if(is(r.press)){const x=r.press;t.press=clean({rule:one(x.rule,['free','watched','ruler'])??'free',chosen:flag(x.chosen),doubt:num(x.doubt,0,1)??0,due:num(x.due,0,4)??0,at:num(x.at,-1e9,1e12)??0,issues:num(x.issues)??0,bad:num(x.bad,0,9)??0,hidden:num(x.hidden,0,9)??0,news:(Array.isArray(x.news)?x.news:[]).filter((n):n is string=>typeof n==='string').slice(0,3).map(n=>n.slice(0,110)),silent:flag(x.silent)});}
  if(is(r.mill))t.mill=clean({rule:one(r.mill.rule,['free','ruler','town']),chosen:flag(r.mill.chosen),anger:num(r.mill.anger,0,100)??0,taken:num(r.mill.taken)??0,brokenAt:num(r.mill.brokenAt)});
  if(is(r.hands))t.hands=clean({peak:num(r.hands.peak)??0,short:num(r.hands.short,0,1)??0,answer:one(r.hands.answer,['pay','bind']),chosen:flag(r.hands.chosen),lost:num(r.hands.lost)??0,leftAt:num(r.hands.leftAt),wage:num(r.hands.wage,0,4)??0,paid:flag(r.hands.paid)});
  if(is(r.fair)){const l=r.fair.loan;t.fair=clean({on:flag(r.fair.on),chosen:flag(r.fair.chosen),held:num(r.fair.held)??0,year:num(r.fair.year),until:num(r.fair.until),dues:num(r.fair.dues)??0,loan:is(l)&&num(l.from)!==undefined&&num(l.n)!==undefined?{from:num(l.from)!,n:num(l.n)!,at:num(l.at)??0}:undefined,burnt:Array.isArray(r.fair.burnt)?r.fair.burnt.filter(n=>Number.isSafeInteger(n)).slice(0,16):undefined});}
  if(is(r.fields))t.fields=clean({three:flag(r.fields.three),chosen:flag(r.fields.chosen),wear:num(r.fields.wear)??0,year:num(r.fields.year)});
  if(is(r.guild))t.guild=clean({rule:one(r.guild.rule,['open','closed']),chosen:flag(r.guild.chosen)});
  if(is(r.books))t.books={houses:num(r.books.houses,0,99)??0};
  teams[k]=t;
 }
 (s as S).ways={v:1,teams};
}
