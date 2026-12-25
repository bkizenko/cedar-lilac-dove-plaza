/** How each people really gets its food, and the season camps it keeps. Leaf module: types, the yearly account and the save repair. Absent in older saves, which run as before. */
import type {CropKind,FoodKind,GameState} from '../types';
import type {CropLine,Plot} from './plots';
import {yearSecondsOf} from '../calendarPacing';

/** Food brought in during one year, by where it came from, and how much of it was made to keep. */
export type FoodYear={year:number;plants:number;fish:number;game:number;field:number;herd:number;kept:number;/** wild seed picked, so a field's share of the same grain can be told apart */seed:number};
/** What going out for one kind of food has really brought: food for each person and second away, and when that was learnt. */
export type Trip={rate:number;year:number};
export type PeopleWay={now:FoodYear;last?:FoodYear;trips?:Partial<Record<CampKind,Trip>>;/** the hut and the hearth stand: from here the ordinary village rules apply, whatever the period is called */home?:1;/** turns away marriages */keepsOwn?:1;/** year of the last meeting with each people */met?:Record<string,number>;/** time of the last look at the land */looked?:number;gifts?:Gift[];/** feasts held with other peoples */feasts?:number;/** has sent a camp out */camped?:1};
export type CampKind='run'|'drive'|'stand';
export type CampStore=Partial<Record<FoodKind,number>>;
export type SeasonCamp={/** when they left home, and how many */left?:number;party?:number;id:number;team:number;kind:CampKind;/** the food ground */x:number;z:number;/** where the fire and the racks are */cx:number;cz:number;species?:string;herd?:number[];members:number[];phase:'going'|'working';since:number;fresh:CampStore;dried:CampStore;hides:number;taken:number;/** logs for the camp fire */wood:number;/** peoples who share this ground now */with?:number[]};
/** The autumn run in one stretch of river: how strong it was, and how much of it is still to come past. */
export type FishRun={year:number;strength:number;size:number;left:number};
export type GiftKind='shell'|'obsidian'|'amber'|'ochre';
/** A present held by a people: who gave it, who first made it, and when it came. */
export type Gift={kind:GiftKind;from:number;maker:number;year:number};
/** What one people's care has done for a wild stand. */
export type TendedStand={team:number;year:number;care:number;took:number;/** last year it was stripped */bare?:number};
/** A ground one people has come back to year after year. */
export type KeptGround={team:number;kind:CampKind;x:number;z:number;years:number;last:number;/** the news of it has gone round */told?:1};
export type ForagersState={v:1;kept?:KeptGround[];peoples:Record<string,PeopleWay>;camps:SeasonCamp[];runs:Record<string,FishRun>;stands:Record<string,TendedStand>;/** seed in the ground, spilled or sown (plots.ts) */plots?:Plot[];/** what each people knows of each plant */crops?:Record<string,Partial<Record<CropKind,CropLine>>>};

export const emptyForagersState=():ForagersState=>({v:1,peoples:{},camps:[],runs:{},stands:{}});
type Holder={state:GameState};
export const foragersOn=(g:Holder)=>g.state.foragers?.v===1;
export const yearOf=(s:GameState)=>Math.floor(s.time/yearSecondsOf(s));
const blank=(year:number):FoodYear=>({year,plants:0,fish:0,game:0,field:0,herd:0,kept:0,seed:0});
export function peopleWay(g:Holder,team:number):PeopleWay|undefined{
 const s=g.state.foragers;if(!s)return undefined;const year=yearOf(g.state),p=s.peoples[team]??={now:blank(year)};
 if(p.now.year!==year){p.last=p.now.year===year-1?p.now:undefined;p.now=blank(year);if(!p.last)delete p.last;}
 return p;
}
/** How well a wild stand is looked after, 0..1, and what that does for what it bears. Read by the growth of wild plants. */
export const CARE={/** how much more a well kept stand bears */more:.6,/** care lost in a year nobody comes */lapse:.2} as const;
export const past=(year:number,then:number)=>Math.max(0,year-then-1)*CARE.lapse;
export function careOf(g:Holder,n:{id:number}){const s=g.state.foragers?.stands[n.id];return s?Math.max(0,s.care-past(yearOf(g.state),s.year)):0;}
export const standYield=(g:Holder,n:{id:number})=>g.state.foragers?1+CARE.more*careOf(g,n):1;
/** Peoples who come together to feast have the hands and the reason for great stones, long before metal. */
export const raisesStones=(g:Holder,team:number)=>(g.state.foragers?.peoples[team]?.feasts??0)>=2;
const KEPT=new Set<FoodKind>(['driedMeat','driedFish','smokedMeat','smokedFish','driedBerries','tallow','jam']),HERD=new Set<FoodKind>(['milk','eggs']),SEED=new Set<FoodKind>(['grain','pulses','tubers']);
/** Food picked from a wild plant by hand. */
export function notePicked(g:Holder,team:number,amount:number,seed:boolean){const p=peopleWay(g,team);if(!p||!(amount>0))return;p.now.plants+=amount;if(seed)p.now.seed+=amount;}
/** Food a people carried home itself, or made at home. Goods from trade never come here. */
export function noteBroughtIn(g:Holder,team:number,kind:FoodKind,amount:number,made:boolean){
 const p=peopleWay(g,team);if(!p||!(amount>0))return;const y=p.now;
 if(KEPT.has(kind))y.kept+=amount;
 if(kind==='fish'||(kind==='driedFish'||kind==='smokedFish')&&!made)y.fish+=amount;
 else if(kind==='meat'||kind==='provisions'&&made/* meat off the hearth */||kind==='smokedMeat'||kind==='driedMeat'&&!made)y.game+=amount;
 else if(HERD.has(kind))y.herd+=amount;
 else if(SEED.has(kind)){const wild=Math.min(y.seed,amount);y.seed-=wild;y.field+=amount-wild;}
}

const num=(v:unknown,hi=1e9):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=hi;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const okYear=(v:unknown):v is FoodYear=>obj(v)&&['year','plants','fish','game','field','herd','kept','seed'].every(k=>num(v[k]));
const FOOD=new Set<string>(['berries','fish','meat','grain','pulses','tubers','driedFish','driedMeat','smokedFish','smokedMeat','driedBerries']);
const store=(v:unknown):CampStore=>obj(v)?Object.fromEntries(Object.entries(v).filter(([k,n])=>FOOD.has(k)&&num(n))) as CampStore:{};
/** Repairs a loaded record in place; what cannot be read is dropped and its people go back to ordinary work. */
export function sanitizeForagers(s:GameState){
 const raw=s.foragers as unknown;const free=(keep:Set<number>)=>{for(const u of s.units??[])if(u.seasonCampId!==undefined&&!keep.has(u.id)){delete u.seasonCampId;}};
 if(raw===undefined){free(new Set());return;}
 if(!obj(raw)||raw.v!==1){delete s.foragers;free(new Set());return;}
 const out=emptyForagersState(),team=(v:unknown)=>num(v,1e4)&&Number.isInteger(v)&&!!s.tribes?.[v as number];
 for(const [k,p] of Object.entries(obj(raw.peoples)?raw.peoples:{}))if(team(+k)&&obj(p)&&okYear(p.now))out.peoples[k]={now:p.now,...(okYear(p.last)?{last:p.last}:{}),...(p.home===1?{home:1 as const}:{}),...(obj(p.trips)?{trips:Object.fromEntries(Object.entries(p.trips).filter(([k,t])=>['run','drive','stand'].includes(k)&&obj(t)&&num(t.rate,1e4)&&num(t.year))) as PeopleWay['trips']}:{}),...(p.camped===1?{camped:1 as const}:{}),...(p.keepsOwn===1?{keepsOwn:1 as const}:{}),...(num(p.looked)?{looked:p.looked}:{}),...(num(p.feasts,1e6)?{feasts:p.feasts}:{}),
  ...(Array.isArray(p.gifts)?{gifts:(p.gifts as unknown[]).filter((q):q is Gift=>obj(q)&&['shell','obsidian','amber','ochre'].includes(q.kind as string)&&team(q.from)&&team(q.maker)&&num(q.year)).slice(-12).map(q=>({kind:q.kind,from:q.from,maker:q.maker,year:q.year}))}:{}),
  ...(obj(p.met)?{met:Object.fromEntries(Object.entries(p.met).filter(([,y])=>num(y))) as Record<string,number>}:{})};
 const busy=new Set<number>();
 for(const c of Array.isArray(raw.camps)?raw.camps.slice(0,64):[]){
  if(!obj(c)||!num(c.id)||!team(c.team)||!['run','drive','stand'].includes(c.kind as string)||![c.x,c.z,c.cx,c.cz].every(v=>typeof v==='number'&&Number.isFinite(v))||!Array.isArray(c.members)||!['going','working'].includes(c.phase as string)||!num(c.since,s.time)||!num(c.hides,1e4)||!num(c.taken)||!num(c.wood,1e4))continue;
  const members=(c.members as unknown[]).filter((id):id is number=>!busy.has(id as number)&&(s.units??[]).some(u=>u.id===id&&u.team===c.team&&u.seasonCampId===c.id));if(!members.length)continue;for(const id of members)busy.add(id);
  out.camps.push({id:c.id as number,team:c.team as number,kind:c.kind as CampKind,x:c.x as number,z:c.z as number,cx:c.cx as number,cz:c.cz as number,members,phase:c.phase as 'going',since:c.since as number,fresh:store(c.fresh),dried:store(c.dried),hides:c.hides as number,taken:c.taken as number,wood:c.wood as number,
   ...(num(c.left,s.time)&&num(c.party,64)?{left:c.left,party:c.party}:{}),...(typeof c.species==='string'?{species:c.species}:{}),...(Array.isArray(c.herd)?{herd:(c.herd as unknown[]).filter((n):n is number=>num(n)).slice(0,64)}:{}),...(Array.isArray(c.with)?{with:(c.with as unknown[]).filter((n):n is number=>team(n))}:{})});
 }
 for(const [k,r] of Object.entries(obj(raw.runs)?raw.runs:{}))if(num(+k)&&obj(r)&&num(r.year)&&num(r.strength,2)&&num(r.size,1e5)&&num(r.left,r.size as number))out.runs[k]={year:r.year,strength:r.strength,size:r.size,left:r.left};
 for(const [k,r] of Object.entries(obj(raw.stands)?raw.stands:{}))if(num(+k)&&obj(r)&&team(r.team)&&num(r.year)&&num(r.care,1)&&num(r.took))out.stands[k]={team:r.team as number,year:r.year,care:r.care,took:r.took,...(num(r.bare)?{bare:r.bare}:{})};
 if(Array.isArray(raw.kept)){const kept=raw.kept.slice(-256).filter((k):k is KeptGround=>obj(k)&&team(k.team)&&['run','stand'].includes(k.kind as string)&&[k.x,k.z].every(v=>typeof v==='number'&&Number.isFinite(v))&&num(k.years,1e6)&&num(k.last));if(kept.length)out.kept=kept.map(k=>({team:k.team,kind:k.kind,x:k.x,z:k.z,years:k.years,last:k.last,...(k.told===1?{told:1 as const}:{})}));}
 s.foragers=out;free(busy);
}
