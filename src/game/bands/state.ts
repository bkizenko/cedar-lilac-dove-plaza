/** Raider bands as living groups. One record for every band, whether it lives in a camp on this map or beyond its edge: who leads it, how many
 * they are, what they have to eat, what they remember of each town, and who paid them for what. Optional field: made on first use in a world where
 * raids are allowed, repaired on load, never a reason to refuse a save. */
import type {Game} from '../sim';
import type {Building,GameState,Unit} from '../types';
import {registerStateSanitizer} from '../extensions';
import {prehistoricName} from '../people';

export type BandCause='hunger'|'broken'|'unpaid'|'outlaws';
/** What a band knows about one town, from its own visits. */
export type TownMemory={hall:number;team:number;at:number;/** fighters it met there */guard:number;/** food's worth it got away with */got:number;/** people it lost */lost:number;tries:number};
/** What stands between a band and one people. */
export type Dealing={team:number;/** they stay away until then */until:number;/** how often this people has paid them */paid:number;/** they took the pay and came all the same */broke?:number;/** sent away with nothing */slight?:boolean;/** they have met */met:number};
export type BandJob={by:number;/** a people */against:number;until:number;price:number;done?:boolean;known?:boolean;/** or another band instead of a people */foe?:number};
export type OfferKind='stay'|'hire'|'land'|'ransom'|'rival';
/** A bargain on its way to be struck at a hall: goods and word change hands only there. */
export type Offer={kind:OfferKind;pay:'food'|'coins';price:number;/** the people to be attacked */against?:number;/** the band to be attacked */foe?:number;/** the band's own demand, still to be answered */demand?:boolean;answer?:boolean;waited?:number;done?:boolean};
export type BandRaid={offer?:Offer;id:number;hall:number;team:number;sent:number;at:number;aim:BandAim;by?:number;seen?:boolean;home:number;got:number;took:number;tired?:boolean};
export type BandAim='food'|'people'|'burn'|'rule'|'look'|'road'|'talk'|'land';
export type Captive={id:number;name:string;team:number;at:number;unit:Unit};
export type RaiderBand={
 id:number;name:string;chief:{name:string;/** wants more */greed:number;/** keeps a bargain */faith:number;/** goes for the hard mark */bold:number};
 cause:BandCause;from?:number;
 /** the camp on this map, or the bearing and distance of their home beyond it */camp?:number;bearing:number;
 /** people at home beyond the map; those of a camp are counted there */people:number;
 /** what they have to eat at home beyond the map */food:number;
 thinkAt:number;born:number;known:TownMemory[];dealings:Dealing[];jobs:BandJob[];raid?:BandRaid;captives?:Captive[];/** when they last lay by a people's road */roads?:Record<number,number>;
 wins:number;losses:number;
};
export type BandState={version:1;nextId:number;bands:RaiderBand[];/** bands that are no more, for the chronicle */gone:{name:string;at:number;how:string}[];/** when a people was last told to pay */asked?:Record<string,number>};
export const BAND_CAPS={bands:14,towns:24,dealings:16,jobs:4,captives:24,gone:12,people:80,party:36} as const;

const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const st=(s:object)=>s as {raiderBands?:BandState};
export const bandState=(g:Game)=>st(g.state).raiderBands;
export const bandsOf=(g:Game):readonly RaiderBand[]=>st(g.state).raiderBands?.bands??[];
export const bandById=(g:Game,id:number|undefined)=>id===undefined?undefined:bandsOf(g).find(b=>b.id===id);
export const bandOfUnit=(g:Game,u:Unit)=>bandById(g,u.raiderBand)??(u.homeCamp!==undefined||u.campTrip?bandOfCamp(g,u.homeCamp??u.campTrip!.campId):undefined);
export const bandOfCamp=(g:Game,campId:number)=>bandsOf(g).find(b=>b.camp===campId);
export const campOfBand=(g:Game,b:RaiderBand):Building|undefined=>b.camp===undefined?undefined:g.state.buildings.find(x=>x.id===b.camp&&x.raiderCamp&&x.hp>0);
/** Everyone of the band who is on this map now. */
export const bandAbroad=(g:Game,b:RaiderBand)=>g.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&u.raiderBand===b.id);
export const campPeople=(g:Game,campId:number)=>g.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&(u.homeCamp===campId||u.campTrip?.campId===campId||u.campSupport?.campId===campId));
export const bandStrength=(g:Game,b:RaiderBand)=>b.camp!==undefined?campPeople(g,b.camp).length:b.people+bandAbroad(g,b).length;
/** A steady number from 0 to 1 for these facts: a band's nature and luck do not change with the frame rate. */
export function luck(g:Game,...n:number[]):number{let h=(g.state.seed^0x51ed270b)>>>0;for(const v of n){h=Math.imul(h^(Math.floor(v)|0),0x9e3779b1)>>>0;h=Math.imul(h^(h>>>15),0x85ebca6b)>>>0;h^=h>>>13;}return (h>>>0)/4294967296;}

const NAMES=['Grey Oars','Red Flint','Salt Ravens','Iron Tide','Black Reeds','Wolf Road','Ash Sails','Long Knives','Bone Combs','Night Herd','Broken Bow','Cold Hearth','Thorn Gate','Low Moon','Dry Well','Burnt Hand'];
export function newBand(g:Game,o:{cause:BandCause;people:number;food:number;from?:number;camp?:number;bearing?:number}):RaiderBand|null{
 const s=st(g.state).raiderBands??=(st(g.state).raiderBands={version:1,nextId:1,bands:[],gone:[]});
 if(s.bands.length>=BAND_CAPS.bands)return null;
 const id=s.nextId++,used=new Set(s.bands.map(b=>b.name)),start=Math.floor(luck(g,id,1)*NAMES.length);
 let name='';for(let i=0;i<NAMES.length&&!name;i++){const n=NAMES[(start+i)%NAMES.length];if(!used.has(n))name=n;}
 const b:RaiderBand={id,name:name||`Band ${id}`,chief:{name:prehistoricName(g.state.seed,7001+id*13),greed:.25+luck(g,id,2)*.75,faith:.15+luck(g,id,3)*.85,bold:.15+luck(g,id,4)*.85},
  cause:o.cause,...(o.from!==undefined?{from:o.from}:{}),...(o.camp!==undefined?{camp:o.camp}:{}),bearing:o.bearing??luck(g,id,5)*Math.PI*2,people:Math.max(0,Math.min(BAND_CAPS.people,Math.round(o.people))),food:Math.max(0,o.food),
  thinkAt:g.state.time+luck(g,id,6)*60,born:g.state.time,known:[],dealings:[],jobs:[],wins:0,losses:0};
 s.bands.push(b);return b;
}
export function endBand(g:Game,b:RaiderBand,how:string){
 const s=bandState(g);if(!s)return;s.bands=s.bands.filter(x=>x!==b);s.gone.push({name:b.name,at:g.state.time,how:how.slice(0,160)});if(s.gone.length>BAND_CAPS.gone)s.gone.shift();
}
export const dealingWith=(b:RaiderBand,team:number)=>b.dealings.find(d=>d.team===team);
export function meet(g:Game,b:RaiderBand,team:number):Dealing{
 let d=dealingWith(b,team);if(!d){d={team,until:0,paid:0,met:g.state.time};b.dealings.push(d);if(b.dealings.length>BAND_CAPS.dealings)b.dealings.shift();}return d;
}
/** They have been paid by this people and the time is not over. */
export const paidOff=(g:Game,b:RaiderBand,team:number)=>(dealingWith(b,team)?.until??0)>g.state.time;
export const jobOf=(g:Game,b:RaiderBand)=>b.jobs.find(j=>!j.done&&j.foe===undefined&&j.until>g.state.time);
export function remember(b:RaiderBand,m:Omit<TownMemory,'tries'>){
 const old=b.known.find(k=>k.hall===m.hall);if(old)Object.assign(old,m,{tries:old.tries+1});else{b.known.push({...m,tries:1});if(b.known.length>BAND_CAPS.towns)b.known.sort((x,y)=>y.at-x.at).pop();}
}

registerStateSanitizer('raiders:bands',s=>{
 const raw=st(s).raiderBands as unknown;const ids=new Set<number>();
 if(raw!==undefined){
  if(!obj(raw)||raw.version!==1||!Array.isArray(raw.bands)){delete st(s).raiderBands;}
  else{
   const teams=(s.tribes??[]).length,camps=new Set((s.buildings??[]).filter(b=>b?.raiderCamp).map(b=>b.id)),team=(v:unknown)=>Number.isSafeInteger(v)&&(v as number)>=0&&(v as number)<teams&&v!==3,pos=(v:unknown)=>fin(v)&&v>=0,share=(v:unknown)=>fin(v)&&v>=0&&v<=1;
   const out:BandState={version:1,nextId:1,bands:[],gone:[]};
   for(const b of (raw.bands as RaiderBand[]).slice(0,BAND_CAPS.bands)){
    if(!obj(b)||!Number.isSafeInteger(b.id)||b.id<1||ids.has(b.id)||typeof b.name!=='string'||!obj(b.chief)||typeof b.chief.name!=='string'||![b.chief.greed,b.chief.faith,b.chief.bold].every(share)||!['hunger','broken','unpaid','outlaws'].includes(b.cause)||!fin(b.bearing)||!pos(b.people)||!pos(b.food)||!fin(b.thinkAt)||!fin(b.born))continue;
    if(b.camp!==undefined&&!camps.has(b.camp))continue;
    b.people=Math.min(BAND_CAPS.people,Math.floor(b.people));b.name=b.name.slice(0,40);if(b.from!==undefined&&!team(b.from))delete b.from;b.wins=pos(b.wins)?b.wins:0;b.losses=pos(b.losses)?b.losses:0;
    b.known=(Array.isArray(b.known)?b.known:[]).filter(k=>obj(k)&&Number.isSafeInteger(k.hall)&&team(k.team)&&[k.at,k.guard,k.got,k.lost,k.tries].every(pos)).slice(0,BAND_CAPS.towns);
    b.dealings=(Array.isArray(b.dealings)?b.dealings:[]).filter(d=>obj(d)&&team(d.team)&&[d.until,d.paid,d.met].every(pos)).slice(0,BAND_CAPS.dealings);
    b.jobs=(Array.isArray(b.jobs)?b.jobs:[]).filter(j=>obj(j)&&team(j.by)&&team(j.against)&&[j.until,j.price].every(pos)).slice(0,BAND_CAPS.jobs);
    b.captives=(Array.isArray(b.captives)?b.captives:[]).filter(c=>obj(c)&&team(c.team)&&typeof c.name==='string'&&fin(c.at)&&obj(c.unit)&&c.unit.id===c.id&&!s.units.some(u=>u.id===c.id)).slice(0,BAND_CAPS.captives);if(!b.captives.length)delete b.captives;
    if(b.roads!==undefined&&(!obj(b.roads)||!Object.values(b.roads).every(fin)))delete b.roads;
    if(b.raid&&(!obj(b.raid)||![b.raid.id,b.raid.hall,b.raid.sent,b.raid.at,b.raid.home,b.raid.got,b.raid.took].every(pos)||!team(b.raid.team)||b.raid.offer!==undefined&&(!obj(b.raid.offer)||!['stay','hire','land','ransom','rival'].includes(b.raid.offer.kind)||!pos(b.raid.offer.price)||b.raid.offer.against!==undefined&&!team(b.raid.offer.against))))delete b.raid;
    ids.add(b.id);out.bands.push(b);
   }
   out.nextId=Math.max(1,...[...ids].map(i=>i+1),Number.isSafeInteger(raw.nextId)?raw.nextId as number:1);
   if(Array.isArray(raw.gone))out.gone=(raw.gone as BandState['gone']).filter(x=>obj(x)&&typeof x.name==='string'&&typeof x.how==='string'&&fin(x.at)).slice(-BAND_CAPS.gone);
   if(obj(raw.asked)){out.asked={};for(const[k,v]of Object.entries(raw.asked).slice(0,256))if(fin(v))out.asked[k]=v;}
   st(s).raiderBands=out;
  }
 }
 for(const u of s.units??[])if(u?.raiderBand!==undefined&&(u.team!==3||!ids.has(u.raiderBand)))delete u.raiderBand;
});
