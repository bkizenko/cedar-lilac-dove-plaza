import type {Game} from './sim';
import type {GameState} from './types';
import {yearSecondsOf} from './calendarPacing';
import {foodInventory} from './pantry';
import {cisternTotals} from './cisterns';
import {lossLabels,type FatalCause} from './losses';

// Flat numeric series keep long games cheap to save. Time is local to the year.
// Two observations per month, with a final observation even between ticks.
export const slices=24,limit=512;
export const metrics=['Residents','Ready food','Raw food','Water (L)','Logs','Stone','Copper','Iron','Sheltering'] as const;
export const stride=metrics.length+1;
export type AnnualRecord={
 year:number; data:number[]; deaths:Partial<Record<FatalCause,number>>;
 // Sparse, indexed by sample slot. Older saves have totals only.
 shelterBreakdown?:Array<[number,number,number,number]|null>;
 stories?:string[]; events:string[]; wave:number; age:number; halls:number; wars:number;
};
function season(f:number){return ['Spring','Summer','Autumn','Winter'][Math.min(3,Math.floor(f*4))];}
function note(r:AnnualRecord,f:number,text:string){
 if(r.events.length<24)r.events.push(season(f)+' · '+text);
}
export function recordCampaign(g:Game){
 const s=g.state;
 if(s.founding||!s.tribes[0])return;
 const y=s.time/yearSecondsOf(s),year=Math.floor(y)+1,f=y-Math.floor(y);
 const history=s.campaignHistory??=[],prev=history.at(-1);
 const fresh=!prev||prev.year!==year;
 if(!fresh&&!s.ended&&s.raidWave===prev.wave&&s.tribes[0].age===prev.age&&
    Math.floor(f*slices)===Math.floor(prev.data[prev.data.length-stride]*slices))return;
 const t=g.tribe(0),stock=foodInventory(t);
 let pop=0,shelter=0,children=0,injured=0,otherAlarm=0;
 for(const u of s.units)if(u.team===0&&u.hp>0&&u.type!=='leader'){
  pop++;
  if(u.shelterId==null)continue;
  shelter++;
  if(!u.emergency)continue;
  if((u.maturesAt??0)>s.time)children++;
  else if(u.hp<u.maxHp*.5)injured++;
  else otherAlarm++;
 }
 const halls=s.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall'&&g.finished(b)).length;
 const wars=s.tribes.filter(v=>v.alive&&v.hostile&&v.id!==0&&v.id!==3).length;
 const r:AnnualRecord=fresh?{year,data:[],events:[],deaths:{},wave:s.raidWave,age:t.age,halls,wars}:prev;
 if(fresh){
  history.push(r);
  if(history.length>limit)history.shift();
 }
 // Retain significant chronicle entries before the live feed rolls over.
 const since=prev?(prev.year-1+prev.data[prev.data.length-stride])*yearSecondsOf(s):s.time-1;
 const remember=(when:number,text:string)=>{
  if(when<=since||when>s.time||!text||/^(Spring|Summer|Autumn|Winter) ended/.test(text))return;
  const item=text.slice(0,156),dest=when<(year-1)*yearSecondsOf(s)&&prev?prev:r;
  const stories=dest.stories??=[];
  if(!stories.includes(item)&&stories.length<8)stories.push(item);
 };
 for(const e of s.lifeHistory??[])if(e.team===0)remember(e.time,e.text);
 for(const line of s.rulers?.societies?.['0']?.dynasty?.log??[]){
  const m=/^(\d+):\s*(.+)$/.exec(line);
  if(m&&/war|peace|treaty|throne|rule|succession|crowned|reign/i.test(m[2]))remember(Number(m[1])*90,m[2]);
 }
 if(prev){
  if(s.raidWave>prev.wave)note(r,f,'Raid '+s.raidWave);
  if(t.age>prev.age)note(r,f,'Advanced an age');
  if(halls!==prev.halls)note(r,f,'Town halls '+prev.halls+' → '+halls);
  if(wars!==prev.wars)note(r,f,'Hostile rivals '+prev.wars+' → '+wars);
 }
 r.wave=s.raidWave;r.age=t.age;r.halls=halls;r.wars=wars;
 const ready=Math.floor(Math.max(0,t.food-stock.fish-stock.grain)+1e-7);
 const raw=stock.fish+stock.grain+(t.items?.rawMeat??0)+(t.items?.flour??0)+(t.items?.grainSheaves??0)+(t.items?.roughGrain??0);
 const water=s.survivalVersion===1?Math.floor((t.survival?.waterLiters??0)+cisternTotals(g,0).stored):-1;
 const last=prev?prev.data.length-stride:-1;
 const routine=shelter-children-injured-otherAlarm;
 if(prev&&prev.data[last+2]>0&&!ready)note(r,f,'No ready food · '+(shelter-routine)+' in emergency shelter · '+routine+' resting or under cover');
 if(prev&&prev.data[last+4]>0&&water===0)note(r,f,'Water depleted');
 const point=[pop,ready,Math.floor(raw),water,t.wood,t.stone,t.copper,t.iron,shelter];
 // Replace a repeated same-slot observation only for an event or the ending.
 if(!fresh&&Math.floor(prev.data[last]*slices)===Math.floor(f*slices))r.data.length-=stride;
 const index=r.data.length/stride;
 if(shelter||r.shelterBreakdown){
  const details=r.shelterBreakdown??=Array(index).fill(null);
  details[index]=[children,injured,otherAlarm,routine];
 }
 r.data.push(f,...point.map((n,i)=>i===3&&n===-1?-1:Number.isFinite(n)?Math.max(0,Math.floor(n)):0));
}
export function campaignDeaths(s:GameState,cause:FatalCause){
 const r=s.campaignHistory?.at(-1);
 if(!r||r.year!==1+Math.floor(s.time/yearSecondsOf(s)))return;
 if(!r.deaths[cause])note(r,s.time/yearSecondsOf(s)%1,'First death from '+lossLabels[cause].toLowerCase());
 r.deaths[cause]=(r.deaths[cause]??0)+1;
}
// Optional diagnostic records never make the underlying village unplayable.
export function validCampaign(a:unknown):a is AnnualRecord[]{
 const nat=(x:number)=>Number.isSafeInteger(x)&&x>=0;
 return Array.isArray(a)&&a.length<=limit&&a.every((r,i)=>r&&nat(r.year)&&r.year>0&&(!i||r.year>a[i-1].year)&&
  [r.wave,r.age,r.halls,r.wars].every(nat)&&Array.isArray(r.events)&&r.events.length<=24&&r.events.every((e:unknown)=>typeof e==='string'&&e.length<=128)&&
  (r.stories===undefined||Array.isArray(r.stories)&&r.stories.length<=8&&r.stories.every((v:unknown)=>typeof v==='string'&&v.length<=156))&&
  r.deaths&&typeof r.deaths==='object'&&!Array.isArray(r.deaths)&&Object.keys(r.deaths).every(k=>Object.hasOwn(lossLabels,k)&&nat(r.deaths[k]))&&
  Array.isArray(r.data)&&r.data.length>=stride&&r.data.length<=stride*slices&&r.data.length%stride===0&&
  (r.shelterBreakdown===undefined||Array.isArray(r.shelterBreakdown)&&r.shelterBreakdown.length===r.data.length/stride&&
   r.shelterBreakdown.every((a:number[]|null,i:number)=>a===null||Array.isArray(a)&&a.length===4&&a.every(nat)&&a.reduce((x,y)=>x+y,0)===r.data[i*stride+9]))&&
  r.data.every((v:number,j:number)=>j%stride===0?Number.isFinite(v)&&v>=0&&v<1&&(!j||v>r.data[j-stride]):nat(v)||(j%stride===4&&v===-1)));
}
