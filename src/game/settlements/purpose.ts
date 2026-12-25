/** What a town is there for. A founding party goes to a place for something: ore, salt, deep soil, a fishing shore. The town then works mainly at that,
 *  and what it lacks is carried to it (townRuns.ts). Nobody hands purposes out: a people sees what the place gives that its other towns do not have.
 *  One rule for every people. The player may name the purpose, or leave it to the people who live there. docs/DESIGN-ALLEGIANCE.md */
import type {Game} from '../sim';
import type {Building,Unit,ResourceNode} from '../types';
import {isRivalTeam} from '../factions';
import {rivalKnowsFn} from '../rivalDevelopment';
import {habitatAt,soilQuality} from '../ecology';
import {LODE_ITEM,LODE_MIN_AGE,isLodeKind,type LodeKind} from '../ladder/tinLode';
import {settlementGround} from './siteQuality';
import {specialityFamily,type SpecialityId} from './speciality';

export const LAND_GIFTS=['soil','fish','wood','stone','copper','iron'] as const;
export type Good=typeof LAND_GIFTS[number]|LodeKind;
/** good 'all': the player wants a town that does a bit of everything. */
export type TownPurpose={good:Good|'all';by:'people'|'ruler';since:number};
export const isGood=(v:unknown):v is Good=>(LAND_GIFTS as readonly unknown[]).includes(v)||isLodeKind(v);
export const PURPOSE={/** metres a day's work from the hall */reach:110,fishReach:70,woodReach:55,/** how much of what its other towns have a place must beat to be known for it: more than half of all there is */stand:.55,/** seconds between looks */every:60} as const;
/** How much of a good keeps a town of a dozen busy for some years. Game units, tuned in test worlds. */
const PLENTY:Partial<Record<Good,number>>={soil:9,fish:3,wood:40,stone:80,copper:60,iron:60,tin:40,brine:20,gold:10,silverLead:30};
const plenty=(k:Good)=>PLENTY[k]??20;
export const GOOD_NAME:Record<Good|'all',string>={soil:'Fields',fish:'Fishing',wood:'Timber',stone:'Stone',copper:'Copper',iron:'Iron',tin:'Tin',brine:'Salt',silverLead:'Silver',resinPine:'Pitch',hemp:'Hemp',sulphur:'Sulphur',woad:'Blue dye',murex:'Purple dye',marble:'Marble',alum:'Alum',sand:'Glass sand',gall:'Ink galls',coal:'Coal',gold:'Gold',oil:'Oil',uranium:'Uranium',flint:'Flint',all:'A bit of everything'};
/** The kind of work a good asks for. */
export const FAMILY_OF:Record<Good,SpecialityId>={soil:'fields',fish:'wilds',murex:'wilds',wood:'timber',resinPine:'timber',gall:'timber',stone:'stone',marble:'stone',sand:'stone',alum:'stone',coal:'stone',sulphur:'stone',uranium:'stone',oil:'stone',flint:'stone',brine:'stone',copper:'metal',iron:'metal',tin:'metal',silverLead:'metal',gold:'metal',hemp:'crafts',woad:'crafts'};
/** What the diggers bring in, by the name it has in the stores. Food, logs and building stone stay in the common store as before. */
const METALS=['copper','copperOre','iron','ironOre',LODE_ITEM.tin,LODE_ITEM.silverLead,LODE_ITEM.gold] as const;
export const HAUL_ITEMS=(good:Good|'all'):readonly string[]=>good==='all'?[]:FAMILY_OF[good]==='metal'?METALS:isLodeKind(good)?[LODE_ITEM[good]]:[];
/** So much lying at a town that digging more is no use until some is carried off. */
export const HEAP=120;

type P={x:number;z:number};
const near=(a:P,b:P,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
const hallsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));
/** The town the others look to: the player's named capital, else the oldest. */
export function firstTown(g:Game,team:number,halls=hallsOf(g,team)):Building|undefined{
 const cap=team===0?halls.find(h=>h.id===g.state.settlements?.capital):undefined;if(cap)return cap;
 const born=(h:Building)=>g.state.communities?.find(c=>c.hall===h.id)?.founded??Infinity;
 return halls.slice().sort((a,b)=>born(a)-born(b)||a.id-b.id)[0];
}
export const knowsGround=(g:Game,team:number)=>team===0?(x:number,z:number)=>g.exploredAt(x,z):rivalKnowsFn(g,team);
/** What a place gives, as far as this people has seen: 1 keeps a town of a dozen busy for years. Things nobody can work yet are left out. */
export function giftsAt(g:Game,team:number,p:P,knows=knowsGround(g,team)):Map<Good,number>{
 const s=g.state,age=g.tribe(team)?.age??0,out=new Map<Good,number>(),put=(k:Good,n:number)=>{if(n>0)out.set(k,Math.min(1,n/plenty(k)));};
 const sum=(l:readonly ResourceNode[]|undefined,r:number)=>{let n=0;for(const q of l??[])if(q.amount>0&&near(q,p,r)&&knows(q.x,q.z))n+=q.amount;return n;};
 const ground=settlementGround(g,p,knows);
 put('soil',ground.usable?Math.min(16,ground.open*1.1)*habitatAt(g,p.x,p.z).crops*(.65+soilQuality(g,p.x,p.z)*.5):0);
 put('fish',sum(s.fish,PURPOSE.fishReach)/260);put('stone',sum(s.stones,PURPOSE.fishReach));
 let trees=0;for(const t of s.trees)if(t.amount>0&&near(t,p,PURPOSE.woodReach))trees++;put('wood',trees);
 if(age>=1)put('copper',sum(s.copper,PURPOSE.reach));if(age>=2)put('iron',sum(s.iron,PURPOSE.reach));
 const lodes=new Map<LodeKind,number>();for(const l of s.lodes??[])if(isLodeKind(l.kind)&&l.kind!=='flint'&&l.amount>0&&LODE_MIN_AGE[l.kind]<=age&&near(l,p,PURPOSE.reach)&&knows(l.x,l.z))lodes.set(l.kind,(lodes.get(l.kind)??0)+l.amount);
 for(const [k,n] of lodes)put(k,n);
 return out;
}
/** What this place is for, seen beside the towns a people already has: enough of something that is hard to come by at home. Nothing, when it is much like home. */
export function judgePurpose(g:Game,team:number,p:P,others:readonly P[]):Good|undefined{
 const knows=knowsGround(g,team),here=giftsAt(g,team,p,knows),home=others.map(o=>giftsAt(g,team,o,knows));let best:Good|undefined,top:number=PURPOSE.stand;
 for(const [k,n] of here){if(n<.5)continue;const there=Math.max(0,...home.map(m=>m.get(k)??0)),v=n*n/(n+there);if(v>top){top=v;best=k;}}
 return best;
}
/** What the player may name for a site: what the ground really offers, richest first. */
export const offeredPurposes=(g:Game,p:P,team=0):Good[]=>[...giftsAt(g,team,p)].filter(x=>x[1]>=.15).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);

export const purposeOf=(b:Building|undefined):Good|undefined=>b?.townPurpose&&b.townPurpose.good!=='all'?b.townPurpose.good:undefined;
/** The main work of a town, in the game's families of work: what the player set, else what the people came for. */
export function townFamily(g:Game,hall:number,policy?:unknown):SpecialityId|undefined{
 const set=specialityFamily(g.state.settlements?.halls.find(h=>h.hall===hall)?.speciality)??specialityFamily(policy);if(set)return set;
 const good=purposeOf(g.state.buildings.find(b=>b.id===hall));return good&&FAMILY_OF[good];
}
/** The player's word on it. Undefined leaves it to the people who live there. */
export function setTownPurpose(g:Game,hall:number,good:Good|'all'|undefined):{ok:boolean;reason:string}{
 const st=g.state.settlements,b=g.state.buildings.find(x=>x.id===hall&&x.type==='townhall'&&x.team===0&&x.hp>0);
 if(!st||!b)return{ok:false,reason:'Not a hall of yours'};if(hall===st.capital)return{ok:false,reason:'The capital does a bit of everything'};
 if(good!==undefined&&good!=='all'&&!isGood(good))return{ok:false,reason:'Unknown work'};
 const rec=st.halls.find(h=>h.hall===hall);if(rec)if(good&&good!=='all')rec.speciality=FAMILY_OF[good];else delete rec.speciality;
 if(good)b.townPurpose={good,by:'ruler',since:g.state.time};else{delete b.townPurpose;due.get(g.state)?.delete(0);}
 return{ok:true,reason:good?GOOD_NAME[good]:'The town chooses its own work'};
}

const due=new WeakMap<object,Map<number,number>>();
/** Now and then each people looks at its towns: a new one finds its work, one whose seam is dug out looks for another. */
export function reviewPurposes(g:Game,team:number){
 if(!g.state.settlements||team!==0&&!isRivalTeam(team))return;let m=due.get(g.state);if(!m)due.set(g.state,m=new Map());
 if((m.get(team)??0)>g.state.time)return;m.set(team,g.state.time+PURPOSE.every);
 const halls=hallsOf(g,team),first=firstTown(g,team,halls);if(!first||halls.length<2)return;delete first.townPurpose;
 for(const h of halls){
  if(h===first||h.townPurpose?.by==='ruler')continue;
  const old=purposeOf(h);
  if(old&&(giftsAt(g,team,h).get(old)??0)>=.1)continue;
  const good=judgePurpose(g,team,h,halls.filter(o=>o!==h));if(good)h.townPurpose={good,by:'people',since:g.state.time};else delete h.townPurpose;
 }
}

/** Is this the work the town is there for? A node or a workplace standing on it. */
function isPurposeWork(g:Game,hall:Building,good:Good,kind:string,n:object&P):boolean{
 if(!near(hall,n,PURPOSE.reach))return false;const k=(n as {kind?:string}).kind,type=(n as {type?:string}).type;
 if(good==='soil')return type==='farm';if(good==='fish')return k==='fish'||type==='dock';if(good==='wood')return kind==='wood';if(good==='stone')return kind==='stone';
 return k===good;
}
/** One look at a town for one person choosing work: null when it has no purpose, is hungry, or enough hands are already at it.
 *  Never more than half the grown people: the rest feed and house the town. */
export function purposeCall(g:Game,u:Unit,fed:()=>boolean):((kind:string,node:P)=>boolean)|null{
 if(u.homeHall===undefined||!g.state.settlements)return null;const hall=g.state.buildings.find(b=>b.id===u.homeHall&&b.team===u.team&&b.type==='townhall'),good=purposeOf(hall);if(!hall||!good)return null;
 if(good!=='soil'&&good!=='fish'&&!fed())return null;
 if(Object.values(hall.townHold?.goods??{}).reduce((n,v)=>n+v,0)>=HEAP)return null;
 let hands=0,at=0;for(const p of g.state.units){if(p.team!==u.team||p.homeHall!==hall.id||p.hp<=0||p.type!=='worker'||p.maturesAt!==undefined)continue;hands++;if(p!==u&&p.order==='gather'&&p.node&&isPurposeWork(g,hall,good,p.job??'',p.node))at++;}
 return at<Math.ceil(hands/2)?(kind,node)=>isPurposeWork(g,hall,good,kind,node):null;
}
/** Seams a people's mining towns came for that the common list of work leaves out: tin, salt springs, silver and the like. */
export function purposeSeams(g:Game,team:number):ResourceNode[]{
 if(!g.state.settlements||!g.state.lodes?.length)return[];const out:ResourceNode[]=[];
 for(const h of g.state.buildings){if(h.team!==team||h.type!=='townhall'||h.hp<=0)continue;const good=purposeOf(h);if(!good||!isLodeKind(good))continue;
  const item=LODE_ITEM[good];if((g.tribe(team).items?.[item]??0)+(h.townHold?.goods[item]??0)>=SEAM_STOCK)continue;
  for(const l of g.state.lodes)if(l.kind===good&&l.amount>=1&&near(h,l,PURPOSE.reach)&&!out.includes(l))out.push(l);}
 return out;
}
/** Raw ore nobody has smelted yet: beyond this the diggers do something else. */
const SEAM_STOCK=48;
