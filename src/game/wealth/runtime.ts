/** Households at work (docs/DESIGN-WEALTH.md). One people is looked at per slow clock; a small village costs almost nothing.
 *  Grain and coin a house holds are what it may draw from the common store, never more than is really there: nothing is made here, and nobody is
 *  kept from eating. In hunger the hoards are eaten first; whether as a gift or as a debt is the ruler's custom. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent,foodDemand,farmHarvestEstimate,calendar} from '../settlement';
import {foodInventory} from '../pantry';
import {FOOD_PER_PERSON_SECOND} from '../settlement';
import {yearSecondsOf,yearScaleOf} from '../calendarPacing';
import {governanceOf} from '../governance';
import {rulerOf} from '../rulersRuntime';
import {rulersOf} from '../rulersState';
import {rivalHerdOf,rivalHerdHead} from '../rivalHerding';
import {personName} from '../people';
import {lifeEvent} from '../communities';
import {TRADE_PRICING} from '../tradePricing';
import {entryMastery,SKILL_IDS} from '../skills';
import {unitRecord} from '../skillRuntime';
import {WEALTH,DUES,deal,gini,keeping,portionOf,rentOf,shareOut,type Custom,type Hold} from './rules';
import {FINE_CLOTHS,ensureWealth,freshTeam,wealthOf,type FineCloth,type House,type WealthState,type WealthTeam} from './state';
import {reviewTowns} from './lean';
import {biggerHome} from './homes';
import {HOARD,TREASURES,TREASURE_KINDS,hoardPieces,hoardWorth,passHoard,type Treasure} from './treasures';

/** Worth of one bolt, in food, before anybody bids for it (the trade table's own figures). */
export const FINE_WORTH:Record<FineCloth,number>={purpleCloth:16,broadcloth:7,blueCloth:4.5};
/** How far a dyed dress is seen. */
export const FINE_SHOW:Record<FineCloth,number>={purpleCloth:3,broadcloth:1.5,blueCloth:1};
const COIN=TRADE_PRICING.worth.copper/6,LASTING=['grain','pulses','tubers','driedMeat','driedFish','smokedMeat','smokedFish','driedBerries'] as const;
const alive=(u:Unit)=>u.hp>0&&!u.prisoner;
const grown=(g:Game,u:Unit)=>!isDependent(g,u);
export const purse=(h:House)=>h.grain+h.coin*COIN;

/** Hours each house has put into each field nobody holds yet, from real work. Not saved: a field is dug again next year. */
const toil=new WeakMap<object,Map<number,Map<number,number>>>();
export function noteFieldWork(g:Game,u:Unit,b:Building,dt:number){
 if(!g.state.wealth||u.house===undefined)return;let m=toil.get(g.state);if(!m)toil.set(g.state,m=new Map());
 let row=m.get(b.id);if(!row)m.set(b.id,row=new Map());row.set(u.house,(row.get(u.house)??0)+dt);
}
function newHouse(w:WealthState,team:number,head:Unit,time:number,from?:number):House{
 const h:House={id:w.next++,team,name:personName(head),since:time,...(from!==undefined?{from}:{}),grain:0,coin:0,land:[],herd:0,given:0};w.houses.push(h);return h;
}
/** Everyone belongs to a house: children to a parent's; a grown child with children of its own founds one and takes a portion; a house with nobody left goes to its kin. */
export function settleHouses(g:Game,team:number,people:readonly Unit[]):{houses:House[];members:Map<number,Unit[]>}{
 const w=ensureWealth(g.state),byId=new Map(people.map(u=>[u.id,u])),own=new Map(w.houses.filter(h=>h.team===team).map(h=>[h.id,h]));
 const loose:Unit[]=[];for(const u of people)if(u.house===undefined||!own.has(u.house)){delete u.house;loose.push(u);}
 // grown people without kin here: two by two, those under one roof first
 const adults=loose.filter(u=>!u.parents?.some(p=>byId.has(p))).sort((a,b)=>(a.homeHall??0)-(b.homeHall??0)||(a.homeDwelling?.building??0)-(b.homeDwelling?.building??0)||a.id-b.id);
 let open:{h:House;u:Unit}|undefined;
 for(const u of adults){if(w.houses.length>=WEALTH.maxHouses)break;
  if(open&&grown(g,u)&&open.u.homeHall===u.homeHall&&(open.u.homeDwelling?.building===u.homeDwelling?.building)){u.house=open.h.id;open=undefined;continue;}
  const h=newHouse(w,team,u,g.state.time);own.set(h.id,h);u.house=h.id;open=grown(g,u)?{h,u}:undefined;}
 for(let pass=0;pass<3;pass++)for(const u of loose)if(u.house===undefined)u.house=u.parents?.map(p=>byId.get(p)?.house).find(x=>x!==undefined);
 // a son or daughter who has children founds a house
 const parentOf=new Map<number,Unit[]>();for(const u of people)for(const p of u.parents??[]){const l=parentOf.get(p);if(l)l.push(u);else parentOf.set(p,[u]);}
 const law=rulersOf(g.state)?.societies[String(team)]?.civ.polity.succession??'partible',oneHeir=/^(primogeniture|ultimogeniture|designated)/.test(law);
 for(const u of people){
  const kids=parentOf.get(u.id);if(!kids?.length||!u.parents?.length||w.houses.length>=WEALTH.maxHouses)continue;
  const old=own.get(u.house!);if(!old||!u.parents.some(p=>byId.get(p)?.house===old.id))continue;
  const siblings=people.filter(x=>x!==u&&x.house===old.id&&grown(g,x)&&x.parents?.some(p=>u.parents!.includes(p))).length;
  const mate=kids[0].parents?.map(p=>byId.get(p)).find(x=>x&&x!==u&&x.parents?.length&&x.house!==undefined&&!x.parents.some(p=>u.parents!.includes(p)));
  const h=newHouse(w,team,u,g.state.time,old.id);own.set(h.id,h);endow(old,h,portionOf(siblings+1,oneHeir));
  const other=mate&&own.get(mate.house!);if(mate&&other&&other!==old){endow(other,h,portionOf(1,oneHeir)*.5);mate.house=h.id;}
  u.house=h.id;for(const k of kids)if(k.hp>0&&!grown(g,k))k.house=h.id;
 }
 const members=new Map<number,Unit[]>();for(const u of people)if(u.house!==undefined){const l=members.get(u.house);if(l)l.push(u);else members.set(u.house,[u]);}
 // a house with nobody left: to the houses that came out of it, else to the one it came from, else back to all
 for(const h of [...own.values()])if(!members.has(h.id)){
  const kin=[...own.values()].filter(x=>x!==h&&members.has(x.id)&&x.from===h.id),heirs=kin.length?kin:[...own.values()].filter(x=>x.id===h.from&&members.has(x.id));
  heirs.sort((a,b)=>a.since-b.since||a.id-b.id);heirs.forEach((x,i)=>endow(h,x,oneHeir?(i?0:1):1/(heirs.length-i)));
  for(const x of w.houses)if(x.owes?.to===h.id){if(heirs[0]&&heirs[0]!==x)x.owes.to=heirs[0].id;else delete x.owes;}
  if(h.fine){const it=(g.tribe(team).items??={}) as Partial<Record<Treasure,number>>;for(const k of TREASURE_KINDS)if(h.fine[k])it[k]=(it[k]??0)+h.fine[k]!;delete h.fine;} // no heirs: its things go back to the store
  own.delete(h.id);
 }
 w.houses=w.houses.filter(h=>h.team!==team||own.has(h.id));
 return {houses:[...own.values()],members};
}
function endow(a:House,b:House,part:number){
 const g=a.grain*part,c=a.coin*part,n=Math.floor(a.herd*part+1e-9);
 a.grain-=g;b.grain+=g;a.coin-=c;b.coin+=c;a.herd-=n;b.herd+=n;passLand(a,b,part);passHoard(a,b,part);
}
/** Every field is split, so land divided among many heirs soon feeds none of them. */
function passLand(a:House,b:House,part:number){
 if(part<=0)return;for(const x of a.land){const n=x[1]*Math.min(1,part),y=b.land.find(q=>q[0]===x[0]);x[1]-=n;if(y)y[1]=Math.min(1,y[1]+n);else b.land.push([x[0],n]);}
 a.land=a.land.filter(x=>x[1]>.001);
}
export const landOf=(h:House)=>h.land.reduce((n,x)=>n+x[1],0);
export function headOf(g:Game,team:number){let n=team===0?0:rivalHerdHead(rivalHerdOf(g,team));for(const a of g.state.livestock??[])if(a.team===team&&a.hp>0)n++;return n;}
/** Does this people's ruler open the stores in hunger, or are they lent out? */
export function opensStores(g:Game,team:number){
 const gv=governanceOf(g,team);if(gv.gov==='bandCouncil'||(gv.policies as string[]).includes('granaryDole'))return true;
 return (rulerOf(g,team)?.ruler?.traits.generosity??50)>=50;
}
const tell=(g:Game,team:number,t:WealthTeam,text:string,loud=false)=>{t.news=text;t.newsAt=g.state.time;if(loud)lifeEvent(g,team,text);};

export function reviewWealth(g:Game,team:number,dt:number=WEALTH.every){
 const w=wealthOf(g.state);if(!w||team===3||!g.tribe(team)?.alive)return;
 const tr=g.tribe(team),people=g.state.units.filter(u=>u.team===team&&alive(u)),t=w.teams[String(team)]??=freshTeam(),year=yearSecondsOf(g.state),scale=yearScaleOf(g.state);
 if(!people.length)return;
 for(const u of people)if(u.fine&&g.state.time-u.fine.at>WEALTH.fineYears*year)delete u.fine;
 const {houses,members}=settleHouses(g,team,people),farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b)),yields=new Map(farms.map(b=>[b.id,farmHarvestEstimate(g,b,1,1,1)]));
 // ---- how much is anybody's own
 const lots=foodInventory(tr),total=Object.values(lots).reduce((a,b)=>a+(b||0),0),lasting=LASTING.reduce((n,k)=>n+(lots[k]||0),0)+(farms.length?lots.provisions||0:0);
 const yearNeed=Math.max(1,people.length*FOOD_PER_PERSON_SECOND*year),crop=[...yields.values()].reduce((a,b)=>a+b,0),head=headOf(g,team),gov=governanceOf(g,team).gov;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).length;
 const aim=keeping({people:people.length,storable:Math.max(total>0?lasting/total*Math.min(1,total/(yearNeed*.3)):0,.9*Math.min(1,crop/yearNeed)),herds:head/people.length,towns:halls,gov,custom:t.custom});
 t.keep+=(aim-t.keep)*Math.min(1,dt/year*(t.custom?4:1));if(Math.abs(aim-t.keep)<.002)t.keep=aim;
 if(t.keep<WEALTH.least){ // a commune: the fields, the herd and the store are everybody's
  for(const h of houses){h.grain=h.coin=h.herd=0;h.land=[];delete h.owes;giveBack(g,team,h);}t.gini=0;t.debt=0;t.want={};delete t.hungry;t.show=showOf(people,0);return;
 }
 const by=new Map(houses.map(h=>[h.id,h])),ruler=people.find(u=>u.type==='leader')?.house;
 // ---- fields: ground that nobody holds slowly becomes the family's that works it; grain to feed helpers counts for something
 const taken=new Map<number,number>();for(const h of houses)h.land=h.land.filter(x=>{if(!yields.has(x[0]))return false;x[1]=Math.min(x[1],1-(taken.get(x[0])??0));taken.set(x[0],(taken.get(x[0])??0)+x[1]);return x[1]>0;});
 const work=toil.get(g.state);
 for(const b of farms){const rest=1-(taken.get(b.id)??0),row=work?.get(b.id);if(!row)continue;work!.delete(b.id);if(rest<.001)continue;
  const at=[...row].flatMap(([id,s])=>{const h=by.get(id);return h?[{h,v:s*(1+h.grain/(h.grain+200))}]:[];}),sum=at.reduce((n,x)=>n+x.v,0),now=rest<.02?rest:Math.min(rest,dt/year/WEALTH.tilth);if(sum<=0)continue;
  for(const x of at){const n=now*x.v/sum,y=x.h.land.find(q=>q[0]===b.id);if(y)y[1]+=n;else x.h.land.push([b.id,n]);}taken.set(b.id,1-rest+now);}
 // ---- animals: young go with the herd they are born in; the first go to whoever has most hands with them
 const herd=houses.reduce((n,h)=>n+h.herd,0);
 if(head>herd){const keepers=houses.map(h=>(members.get(h.id)??[]).filter(u=>u.husbandryWork||(u as Unit&{herdWork?:unknown}).herdWork).length),any=herd>0||keepers.some(n=>n>0);
  if(any)deal(houses.map((h,i)=>h.herd+keepers[i]*2),houses.map(()=>0),head-herd).forEach((n,i)=>houses[i].herd+=n);}
 else for(let n=herd-head;n>0;n--){const big=houses.reduce((a,b)=>b.herd/(b.herd+1)*b.herd>a.herd/(a.herd+1)*a.herd?b:a);big.herd=Math.max(0,big.herd-1);}
 // ---- what is laid by, and who made it
 const landless=houses.filter(h=>landOf(h)<.1).length,ox=people.filter(u=>u.farmTool==='woodenArd').length/Math.max(1,farms.length);
 const rent=rentOf({landless,houses:houses.length,freeLand:farms.some(b=>(taken.get(b.id)??0)<.9),ox});
 const rows:Hold[]=houses.map(h=>({hands:(members.get(h.id)??[]).reduce((n,u)=>n+(grown(g,u)?hand(u):0),0),land:h.land.reduce((n,x)=>n+x[1]*(yields.get(x[0])??0),0),stock:h.herd*WEALTH.headYield*scale,...(h.id===ruler?{rules:true}:{})}));
 // each house first eats of its own; whoever makes more than it eats piles up, whoever makes less is soon living from the common store
 const output=Math.max(yearNeed,crop);const room=t.keep*Math.max(0,Math.min(lasting,total-foodDemand(g,team)*year*WEALTH.needYears)),stock=()=>houses.reduce((n,h)=>n+h.grain,0);
 live(g,team,t,houses,members,by,FOOD_PER_PERSON_SECOND*dt);
 // whatever else has gone from the store was eaten too, mouth by mouth: those with little run out first
 for(let k=0;k<4&&stock()>room+1;k++)live(g,team,t,houses,members,by,(stock()-room)/people.length);
 const held=stock();if(held>room+1e-6)shrink(g,team,t,houses,room/held);
 else if(room>held)earn(by,houses,shareOut(rows,room-held,output,rent,DUES[gov]));
 if(t.hungry&&storeYears(g,team)>WEALTH.needYears+.25)delete t.hungry;
 const coins=t.keep*Math.max(0,tr.items?.coins??0),mine=houses.reduce((n,h)=>n+h.coin,0);
 if(mine>coins)for(const h of houses)h.coin*=mine?coins/mine:0;else shareOut(rows,coins-mine,output,rent,DUES[gov]).forEach((n,i)=>houses[i].coin+=n);
 debts(g,team,t,by,houses,members,yields,rent,dt/year);
 spend(g,team,t,houses,members,FOOD_PER_PERSON_SECOND*year,dt/year);
 // ---- what it has come to
 const landWorth=(h:House)=>h.land.reduce((n,x)=>n+x[1]*(yields.get(x[0])??0),0)*rent*WEALTH.years,headWorth=WEALTH.headYield*scale*WEALTH.years/2;
 // what is still held in common belongs to every house alike, and is counted so
 const shared=((crop*rent*WEALTH.years+head*headWorth)*(1-t.keep)+Math.max(0,lasting)*(1-t.keep))/houses.length;
 t.gini=gini(houses.map(h=>shared+purse(h)+hoardWorth(h)+(landWorth(h)+h.herd*headWorth)*t.keep+(members.get(h.id)??[]).reduce((n,u)=>n+(u.fine?FINE_WORTH[u.fine.cloth]*4:0),0)));
 t.debt=houses.filter(h=>h.owes&&h.owes.n>1).length/Math.max(1,houses.length);t.show=showOf(people,head)+Math.min(8,houses.reduce((n,h)=>n+hoardWorth(h),0)/60);
}
/** What a pair of hands is worth: its tools and its skill. */
function hand(u:Unit){const r=unitRecord(u);let m=0;if(r)for(const s of SKILL_IDS)if(r.x[s])m=Math.max(m,entryMastery(r,s));return (.85+.4*m)*(u.farmTool==='ironTools'?1.25:u.farmTool==='copperTools'?1.12:1);}
export const showOf=(people:readonly Unit[],head:number)=>people.reduce((n,u)=>n+(u.fine?FINE_SHOW[u.fine.cloth]:0),0)+Math.min(4,head*.04);

/** A house eats of its own first. When that is gone it eats from what is common, and, so far as nothing is common any more, from a better-off house:
 *  a council shares that out as a gift, elsewhere it is a debt. In want a generous ruler opens the stores and nothing is owed. */
function live(g:Game,team:number,t:WealthTeam,houses:House[],members:Map<number,Unit[]>,by:Map<number,House>,eats:number){
 const keepBack=(h:House)=>h.grain-FOOD_PER_PERSON_SECOND*yearSecondsOf(g.state)*.25*(members.get(h.id)?.length??0);
 const gift=governanceOf(g,team).gov==='bandCouncil'||lowStore(g,team)&&opensStores(g,team),short:{h:House;n:number}[]=[];
 for(const h of houses){const need=eats*(members.get(h.id)?.length??0),own=Math.min(h.grain,need);h.grain-=own;if(need>own)short.push({h,n:(need-own)*t.keep});}
 if(!short.length)return;const lenders=houses.map(h=>({h,n:keepBack(h)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n||a.h.id-b.h.id);let k=0;
 for(const s of short){const old=s.h.owes&&by.get(s.h.owes.to);let from=old?lenders.find(x=>x.h===old&&x.n>=s.n):undefined;
  if(!from){while(k<lenders.length&&lenders[k].n<s.n)k++;from=lenders[k];if(from&&old&&!gift)continue;}
  if(!from)continue;from.n-=s.n;from.h.grain-=s.n;
  if(gift)from.h.given+=s.n;else if(s.h.owes)s.h.owes.n+=s.n;else s.h.owes={to:from.h.id,n:s.n};}
}
/** Everything edible that is stored, cooked or not, against what is eaten. */
const storeYears=(g:Game,team:number)=>Object.values(foodInventory(g.tribe(team))).reduce((a,b)=>a+(b||0),0)/Math.max(1,foodDemand(g,team)*yearSecondsOf(g.state));
const lowStore=(g:Game,team:number)=>storeYears(g,team)<WEALTH.needYears+.05;
/** The store itself has shrunk below what families had put by: everybody's part shrinks with it. */
function shrink(g:Game,team:number,t:WealthTeam,houses:House[],to:number){
 const rich=houses.reduce((a,b)=>b.grain>a.grain?b:a),loss=rich.grain*(1-to);for(const h of houses)h.grain*=to;
 if(t.hungry||!lowStore(g,team))return;t.hungry=true;const open=opensStores(g,team);if(open)rich.given+=loss;
 tell(g,team,t,open?`The store runs low. All eat alike; the house of ${rich.name} gives most.`:`The store runs low. Those with nothing eat on loan from the house of ${rich.name}.`,storeYears(g,team)<.1);
}
function earn(by:Map<number,House>,houses:House[],got:number[]){
 houses.forEach((h,i)=>{let n=got[i];const o=h.owes,to=o&&by.get(o.to);if(o&&to&&to!==h){const pay=Math.min(o.n,n*WEALTH.repay);o.n-=pay;to.grain+=pay;n-=pay;if(o.n<=.01)delete h.owes;}else if(o)delete h.owes;h.grain+=n;});
}
function debts(g:Game,team:number,t:WealthTeam,by:Map<number,House>,houses:House[],members:Map<number,Unit[]>,yields:Map<number,number>,rent:number,years:number){
 const eats=FOOD_PER_PERSON_SECOND*yearSecondsOf(g.state);
 for(const h of houses){const o=h.owes;if(!o)continue;const to=by.get(o.to);if(!to||to===h){delete h.owes;continue;}
  while(h.fine&&o.n>1){const k=TREASURE_KINDS.find(q=>h.fine![q]);if(!k)break;o.n-=TREASURES[k].worth;h.fine[k]!--;if(!h.fine[k])delete h.fine[k];(to.fine??={})[k]=(to.fine[k]??0)+1;if(!hoardPieces(h))delete h.fine;} // fine things go before land
  if(o.n<=.01){delete h.owes;continue;}
  const mouths=eats*(members.get(h.id)?.length??1);o.n=Math.min(mouths*WEALTH.deepest,o.n*(1+WEALTH.interest*years));if(o.n<mouths*WEALTH.patience||!h.land.length)continue;
  const worth=h.land.reduce((n,x)=>n+x[1]*(yields.get(x[0])??0),0)*rent*WEALTH.years;if(worth<=0)continue;
  const part=Math.min(1,o.n/worth);passLand(h,to,part);o.n-=worth*part;if(o.n<=.01)delete h.owes;tell(g,team,t,`The house of ${h.name} paid the house of ${to.name} in land.`);}
 // a merciful ruler wipes the slate when too many are bound; the player decides for himself
 if(team!==0&&houses.filter(h=>h.owes&&h.owes.n>1).length>houses.length*.35){const r=rulerOf(g,team)?.ruler?.traits;if(r&&r.mercy+r.generosity>=110)cancelDebts(g,team);}
}
export function cancelDebts(g:Game,team:number){
 const w=wealthOf(g.state),t=w?.teams[String(team)];if(!w||!t)return{ok:false,reason:'Families own nothing apart here'};
 const bound=w.houses.filter(h=>h.team===team&&h.owes);if(!bound.length)return{ok:false,reason:'Nobody is in debt'};
 for(const h of bound)delete h.owes;t.debt=0;tell(g,team,t,`All debts are cancelled. ${bound.length} ${bound.length===1?'house is':'houses are'} free again.`,true);return{ok:true,reason:t.news!};
}
export function setCustom(g:Game,team:number,custom:Custom|'auto'){
 const w=wealthOf(g.state);if(!w)return{ok:false,reason:'This world keeps no households'};const t=w.teams[String(team)]??=freshTeam();
 if(custom==='auto')delete t.custom;else t.custom=custom;
 return{ok:true,reason:custom==='common'?'All is held in common. Within the year fields and herds return to everyone.':custom==='families'?'Families keep what they make.':'Custom takes its own course.'};
}
/** Bolts the player is saving for the hall are left alone until a cloth of that colour hangs there. */
const saved=(g:Game,team:number,k:FineCloth)=>{if(team!==0)return 0;const s=g.state as unknown as {ladderCWorks?:{hangings?:{cloth:string}[]};ladderDWorks?:{tapestries?:unknown[]}};return k==='broadcloth'?(s.ladderDWorks?.tapestries?.length?0:4):s.ladderCWorks?.hangings?.some(h=>h.cloth===k)?0:k==='purpleCloth'?3:4;};
const feasted=new WeakMap<object,Map<number,number>>();
/** What is left when a house has enough for itself goes into being seen: dyed cloth if any can be had, a bigger home, a feast. */
function spend(g:Game,team:number,t:WealthTeam,houses:House[],members:Map<number,Unit[]>,eats:number,years:number){
 const items=g.tribe(team).items,free=houses.map(h=>Math.max(0,purse(h)-eats*.25*(members.get(h.id)?.length??0)-(h.owes?.n??0))),done=new Set<number>();t.want={};
 for(const k of FINE_CLOTHS){
  const bids=houses.map((h,i)=>({h,i,bid:free[i]*.25,who:wearer(g,members.get(h.id))})).filter(x=>x.who&&!done.has(x.i)&&x.bid>=FINE_WORTH[k]).sort((a,b)=>b.bid-a.bid||a.h.id-b.h.id);
  const stock=Math.max(0,Math.floor((items?.[k]??0)-saved(g,team,k))),price=Math.max(FINE_WORTH[k],bids[stock]?.bid??0); // as dear as the first who goes without would have paid
  for(const x of bids.slice(0,stock)){pay(x.h,price);items![k]=items![k]!-1;x.who!.fine={cloth:k,at:g.state.time};done.add(x.i);}
  const want=bids.length-Math.min(stock,bids.length);if(want)t.want[k]=want;
 }
 // then things for the house, dearest first: gold and silver, glass, carved stone, wine
 for(const k of TREASURE_KINDS){
  const r=TREASURES[k],bids=houses.map((h,i)=>({h,i,bid:free[i]*HOARD.spend})).filter(x=>!done.has(x.i)&&x.bid>=r.worth&&(x.h.fine?.[k]??0)<r.most).sort((a,b)=>(a.h.fine?.[k]??0)-(b.h.fine?.[k]??0)||b.bid-a.bid||a.h.id-b.h.id);
  const stock=Math.max(0,Math.floor(((items as Partial<Record<Treasure,number>>)?.[k]??0)-r.keep)),price=Math.max(r.worth,bids[stock]?.bid??0);
  for(const x of bids.slice(0,stock)){pay(x.h,price);(items as Partial<Record<Treasure,number>>)[k]!-=1;(x.h.fine??={})[k]=(x.h.fine[k]??0)+1;done.add(x.i);}
  const want=bids.length-Math.min(stock,bids.length);if(want)t.want[k]=want;
 }
 if(years>0)for(const h of houses)if(h.fine?.wine&&Math.floor((g.state.time+h.id*37)/(HOARD.wineYears*yearSecondsOf(g.state)))!==Math.floor((g.state.time+h.id*37-years*yearSecondsOf(g.state))/(HOARD.wineYears*yearSecondsOf(g.state)))){if(!--h.fine.wine)delete h.fine.wine;if(!hoardPieces(h))delete h.fine;} // drunk
 // the best-off house that bought nothing to wear builds instead
 const builder=houses.map((h,i)=>({h,i})).filter(x=>!done.has(x.i)&&free[x.i]>60).sort((a,b)=>free[b.i]-free[a.i]||a.h.id-b.h.id)[0];
 if(builder){const cost=biggerHome(g,team,builder.h,members.get(builder.h.id)??[],free[builder.i]);if(cost){pay(builder.h,cost);done.add(builder.i);tell(g,team,t,`The house of ${builder.h.name} is making its home bigger.`);}}
 const y=Math.floor(g.state.time/yearSecondsOf(g.state)),m=feasted.get(g.state)??new Map<number,number>();feasted.set(g.state,m);
 if(years<=0||calendar(g).phase!==2||m.get(team)===y||!opensStores(g,team)||houses.length<3)return;
 const rich=houses.map((h,i)=>({h,f:free[i],i})).sort((a,b)=>b.f-a.f||a.h.id-b.h.id)[0],mean=free.reduce((a,b)=>a+b,0)/houses.length;
 if(done.has(rich.i)||rich.f<mean*3||rich.f<40)return;m.set(team,y);
 const gift=Math.min(rich.h.grain,rich.f*WEALTH.feast),poor=houses.filter(h=>h!==rich.h).sort((a,b)=>purse(a)-purse(b)||a.id-b.id).slice(0,Math.ceil(houses.length/2));
 rich.h.grain-=gift;rich.h.given+=gift;for(const h of poor)h.grain+=gift/poor.length;tell(g,team,t,`The house of ${rich.h.name} feasted the town.`);
}
/** Where all is shared again, fine things hang in the common store. */
function giveBack(g:Game,team:number,h:House){if(!h.fine)return;const it=(g.tribe(team).items??={}) as Partial<Record<Treasure,number>>;for(const k of TREASURE_KINDS)if(h.fine[k])it[k]=(it[k]??0)+h.fine[k]!;delete h.fine;}
const wearer=(g:Game,m:Unit[]|undefined)=>m?.filter(u=>!u.fine&&grown(g,u)).sort((a,b)=>Number(b.type==='leader')-Number(a.type==='leader')||b.ageT-a.ageT||a.id-b.id)[0];
function pay(h:House,n:number){const a=Math.min(h.grain,n);h.grain-=a;if(n>a)h.coin=Math.max(0,h.coin-(n-a)/COIN);}

/** Each people has its own moment, so no tick carries them all. */
export function tickWealth(g:Game,dt:number){
 const w=wealthOf(g.state);if(!w||!(dt>0))return;
 for(const t of g.state.tribes){if(t.id===3||!t.alive)continue;const at=g.state.time+t.id*7.3;
  if(Math.floor(at/WEALTH.every)!==Math.floor((at-dt)/WEALTH.every)){reviewWealth(g,t.id);reviewTowns(g,t.id,WEALTH.every);}}
}
