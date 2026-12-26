/** WHO HOLDS WHAT, the pure rules (docs/DESIGN-WEALTH.md). No Game, no dice, no classes.
 *  Every good is held by someone. A household gets a part of what it makes when goods can be kept and when not everyone can see everyone's store;
 *  what it holds makes the next part larger; what it holds is split among heirs, lent, given, eaten in famine or carried off. Rich and poor are
 *  only words for the result. */
import type {GovId} from '../governance';

export const WEALTH={
 /** seconds between two looks at one people */every:60,
 /** people who can still know what everybody holds, and the number at which nobody can */
 known:40,strangers:160,
 /** below this a people is simply a commune: nothing is counted as anybody's own */least:.05,
 /** share of a year's eating that is nobody's to keep apart */needYears:.2,
 /** part of a crop that goes to whoever holds the field: when land is plenty, and what is added when every field is held and many hold none */rentLow:.12,rentHigh:.38,
 /** food a year that one head of stock is reckoned to bring */headYield:26,
 /** years of its yield that a field, or an animal, is worth */years:4,
 /** yearly interest on lent grain: a third, as on Mesopotamian barley loans */interest:1/3,/** share of new income that goes to whoever is owed */repay:.4,
 /** years of its own eating that a house may owe before it must pay in land */patience:.5,/** most it can come to owe, in years of eating */deepest:4,
 /** years of steady work by which ground that nobody holds becomes a family's */tilth:1.5,
 /** what a son or daughter who founds a house takes along: an even split, or a lesser portion where one heir takes the land */portionEldest:.35,
 /** share of a hoard that goes into one feast */feast:.25,
 /** years fine clothes last */fineYears:6,
 maxHouses:600,
} as const;
const clamp01=(x:number)=>Math.max(0,Math.min(1,x));

/** How far a form of rule lets families hold their own. A band council shares: that is what it is. */
export const HOLDING:Record<GovId,number>={bandCouncil:.25,theocracy:.6,chiefdom:.7,monarchy:.85,aristocracy:1,feudalKingdom:1,oligarchy:1,republic:.9,merchantRepublic:1,constitutionalMonarchy:1,parliamentaryRepublic:.95};
/** A council can share only among people who know each other. Past that many it goes on in name, and families begin to keep their own as they do under any other rule. */
export const COUNCIL={from:160,full:400,most:.75} as const;
export const holdingOf=(gov:GovId,people:number)=>gov==='bandCouncil'?HOLDING.bandCouncil+(COUNCIL.most-HOLDING.bandCouncil)*clamp01((people-COUNCIL.from)/(COUNCIL.full-COUNCIL.from)):HOLDING[gov];
/** What the house that keeps the store takes for keeping it. */
export const DUES:Record<GovId,number>={bandCouncil:0,chiefdom:.06,theocracy:.08,monarchy:.12,oligarchy:.06,republic:.02,aristocracy:.08,feudalKingdom:.12,merchantRepublic:.03,constitutionalMonarchy:.05,parliamentaryRepublic:.02};
export type Custom='common'|'families';
/** 0 = all in common, 1 = every household keeps all it makes.
 *  storable: share of the food that lasts past the season. herds: animals per person (they walk, and each knows its keeper). towns: halls, for nobody sees another town's store. */
export function keeping(f:{people:number;storable:number;herds:number;towns:number;gov:GovId;custom?:Custom}):number{
 if(f.custom==='common')return 0;
 const known=WEALTH.known*(1-.5*clamp01(f.herds/2)),unseen=clamp01((f.people-known)/(WEALTH.strangers-WEALTH.known)+.1*Math.max(0,f.towns-1)*Number(f.people>known));
 const lasts=clamp01(Math.max(f.storable,.5*clamp01(f.herds)));
 return f.custom==='families'?lasts*Math.max(.8,unseen):unseen*lasts*holdingOf(f.gov,f.people);
}
/** What land earns without work rises as fields run out and hands do not, and again where oxen pull the plough. */
export const rentOf=(f:{landless:number;houses:number;freeLand:boolean;ox:number})=>f.houses?clamp01(WEALTH.rentLow+WEALTH.rentHigh*clamp01(f.landless/f.houses)*(f.freeLand?.3:1)+.1*clamp01(f.ox)):0;

export type Hold={/** weight of its working hands */hands:number;/** yearly food its fields and animals can bring */land:number;stock:number;rules?:boolean};
/** Divide what a people has laid by. Of all it brings in a year (`output`), the fields' part goes to whoever holds them, the animals' part likewise, and the rest is
 *  the pay of work; the keeper of the store takes a due for keeping it. */
export function shareOut(rows:readonly Hold[],amount:number,output:number,rent:number,due:number):number[]{
 const h=rows.reduce((n,r)=>n+r.hands,0),land=rows.reduce((n,r)=>n+r.land,0),stock=rows.reduce((n,r)=>n+r.stock,0),keeper=rows.findIndex(r=>r.rules);
 const toKeeper=keeper>=0?amount*due:0,rest=amount-toKeeper,pay=h>0?Math.max(output*.25,output-rent*land-stock)/h:0,total=h*pay+rent*land+stock;
 if(!(total>0))return rows.map((_,i)=>i===keeper?amount:0);
 return rows.map((r,i)=>rest*(r.hands*pay+rent*r.land+r.stock)/total+(i===keeper?toKeeper:0));
}
/** Highest-average count: deals `n` whole things by weight, always the same way. */
export function deal(weights:readonly number[],have:readonly number[],n:number):number[]{
 const out=[...have];for(let k=0;k<n;k++){let best=-1,top=0;weights.forEach((w,i)=>{const v=w/(out[i]+1);if(v>top+1e-12){top=v;best=i;}});if(best<0)break;out[best]++;}return out;
}
/** 0 = all alike, 1 = one has everything. */
export function gini(values:readonly number[]):number{
 const v=values.map(x=>Math.max(0,x)).sort((a,b)=>a-b),n=v.length,s=v.reduce((a,b)=>a+b,0);if(n<2||s<=0)return 0;
 return v.reduce((a,x,i)=>a+(2*(i+1)-n-1)*x,0)/(n*s);
}
/** Part of a house's goods that a child founding a house of its own takes along. */
export const portionOf=(siblings:number,oneHeir:boolean)=>1/(siblings+1)*(oneHeir?WEALTH.portionEldest:1);
