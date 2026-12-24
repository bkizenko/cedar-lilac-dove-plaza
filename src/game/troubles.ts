/** What really troubles a people, counted in persons. One reading for every people: the player's screen draws it and any ruler can act on it.
 * Every entry comes from state the simulation already keeps; nothing is estimated from what only the player can see, and nothing is changed here. */
import type {Game} from './sim';
import type {Unit} from './types';
import {unrestOf,wearinessOf} from './rulersRuntime';
import {societyRelation} from './societyRelations';
import {governanceUnrest} from './governance';
import {wealthOf} from './wealth/state';
import {clothingNeed} from './clothingNeed';
import {healthRisk} from './healthRisk';
import {SURVIVAL_RULES,ambientTemperature,collectedWaterDemand,survivalStatus} from './survivalNeeds';
import {reserveSeconds} from './settlement';
import {farmToolCondition} from './farmTools';
import {WORK_TOOLS,type WorkToolsUnit} from './workTools';
export type TroubleKind='hunger'|'thirst'|'cold'|'clothes'|'home'|'crowd'|'hurt'|'sick'|'tired'|'war'|'tax'|'debt'|'ruler'|'tools';
export type Trouble={kind:TroubleKind;/** people it really touches */touched:number;/** touched as a share of the people, 0..1 */share:number;/** how bad it is for them, 0..1: 1 kills or splits the people */depth:number;/** share x depth, with a floor for what kills; sorts the list */weight:number;/** the one worst off, or the place */at?:{x:number;z:number;id?:number}};
export const TROUBLE_RULES={/** missed meals, as civic life counts them */hungry:45,/** seconds of food or water at which everybody starts to worry */lowFood:240,lowWater:150,tired:.6,tool:.25,weary:25,tax:10,legit:35,/** below this a trouble is not worth a mention */least:.004} as const;
const clamp=(x:number)=>x<0?0:x>1?1:x;
type Row=Omit<Trouble,'share'|'weight'>;
export function troublesOf(g:Game,team:number):Trouble[]{
 const s=g.state,R=TROUBLE_RULES,people:Unit[]=[];for(const u of s.units)if(u.team===team&&u.hp>0&&!u.prisoner)people.push(u);
 const n=people.length;if(!n)return[];
 const rows:Row[]=[],put=(kind:TroubleKind,touched:number,depth:number,at?:Unit)=>{const t=Math.min(n,Math.round(touched));if(t>0&&depth>0)rows.push({kind,touched:t,depth:clamp(depth),...(at?{at:{x:at.x,z:at.z,id:at.id}}:{})});};
 // one walk over the people: every bodily trouble, and who has it worst
 const c={hunger:[0,0] as [number,number],thirst:[0,0] as [number,number],cold:[0,0] as [number,number],hurt:[0,0] as [number,number],sick:[0,0] as [number,number],tired:[0,0] as [number,number],tools:[0,0] as [number,number]},worst:Partial<Record<keyof typeof c,Unit>>={};
 const mark=(k:keyof typeof c,d:number,u:Unit)=>{c[k][0]++;if(d>c[k][1]){c[k][1]=d;worst[k]=u;}};
 const wounds=new Map<number,number>();for(const w of s.injuries?.wounds??[])wounds.set(w.u,Math.max(wounds.get(w.u)??0,w.sev));
 for(const u of people){
  const hunger=u.hunger??0;if(hunger>=R.hungry)mark('hunger',.35+hunger/185,u);
  const dry=u.thirstSeconds??0;if(dry>=SURVIVAL_RULES.thirstGraceSeconds)mark('thirst',.6+dry/(SURVIVAL_RULES.thirstGraceSeconds*8),u);
  const cold=u.coldSeconds??0;if(cold>=SURVIVAL_RULES.coldGraceSeconds*.5)mark('cold',.35+cold/(SURVIVAL_RULES.coldGraceSeconds*4),u);
  const wound=wounds.get(u.id)??0;if(wound>.05||u.hp<u.maxHp*.5)mark('hurt',Math.max(wound,1-u.hp/Math.max(1,u.maxHp)),u);
  if((u.sickUntil??0)>s.time)mark('sick',.45,u);
  if((u.fatigue??0)>=R.tired)mark('tired',.12+.2*clamp(u.fatigue??0),u);
  if(u.type==='worker'){const held=Object.values((u as WorkToolsUnit).workTools??{}).some(t=>t&&t.left<WORK_TOOLS[t.id].lifeSeconds*R.tool);if(held||u.farmTool&&farmToolCondition(u)<R.tool)mark('tools',.15,u);}
 }
 const food=reserveSeconds(g,team),lowFood=Number.isFinite(food)?clamp(1-food/R.lowFood):0;
 if(c.hunger[0])put('hunger',Math.max(c.hunger[0],lowFood>.5?n*.5:0),c.hunger[1],worst.hunger);else if(lowFood>0)put('hunger',n*lowFood,.3*lowFood+.05);
 if(s.survivalVersion===1){
  const lowWater=team===0||g.tribe(team)?.survival?(()=>{const use=collectedWaterDemand(g,team,people);return use>0?clamp(1-survivalStatus(g,team).waterSeconds/R.lowWater):0;})():0;
  if(c.thirst[0])put('thirst',c.thirst[0],c.thirst[1],worst.thirst);else if(lowWater>0)put('thirst',n*lowWater,.35*lowWater);
  put('cold',c.cold[0],c.cold[1],worst.cold);
 }
 const cloth=clothingNeed(g,team,ambientTemperature(g));if(cloth.season==='cold')put('clothes',cloth.without,.3);
 const beds=g.popCap(team);if(n>beds)put('home',n-beds,.4);else{const h=healthRisk(g,team);if(h.crowding>.5)put('crowd',n*h.crowding,.12);}
 put('hurt',c.hurt[0],c.hurt[1],worst.hurt);put('sick',c.sick[0],c.sick[1],worst.sick);put('tired',c.tired[0],c.tired[1],worst.tired);put('tools',c.tools[0],c.tools[1],worst.tools);
 // the realm: war, dues, debts, the house
 const wars=s.tribes.reduce((k,t,i)=>k+(i!==team&&i!==3&&t?.alive!==false&&societyRelation(g,team,i).hostile?1:0),0),weary=wearinessOf(g,team);
 if(wars||weary>=R.weary){const away=people.filter(u=>u.militia||u.emergency).length;put('war',Math.max(away,n*weary/100,wars?1:0),.3+weary/150);}
 const tax=governanceUnrest(g,team).tax;if(tax>=R.tax)put('tax',n*clamp(tax/50),.15+tax/150);
 const houses=(wealthOf(s)?.houses??[]).filter(h=>h.team===team&&(h.owes?.n??0)>1);
 if(houses.length){const ids=new Set(houses.map(h=>h.id));put('debt',people.filter(u=>u.house!==undefined&&ids.has(u.house)).length,.3);}
 const unrest=unrestOf(g,team);if(unrest&&unrest.legit<R.legit)put('ruler',n*(1-unrest.legit/R.legit)*.8+1,.35);
 return rows.map(r=>{const share=r.touched/n,deadly=r.kind==='hunger'||r.kind==='thirst'||r.kind==='cold'||r.kind==='hurt';return{...r,share,weight:share*r.depth+(deadly&&r.depth>.8?.15:0)};}).filter(r=>r.weight>=R.least).sort((a,b)=>b.weight-a.weight||a.kind.localeCompare(b.kind));
}
export type TroubleTrend='up'|'down'|'same';
/** Is it growing? Remembers the last readings of one people for about a day of play. Reading an older world starts afresh. */
export class TroubleWatch{
 private seen:{at:number;by:Map<TroubleKind,number>}[]=[];private world:unknown;
 private readonly span:number;private readonly every:number;
 constructor(span=60,every=6){this.span=span;this.every=every;}
 look(g:Game,team=0):{list:Trouble[];trend:(k:TroubleKind)=>TroubleTrend}{
  const list=troublesOf(g,team),t=g.state.time;if(this.world!==g.state||(this.seen.at(-1)?.at??0)>t){this.world=g.state;this.seen=[];}
  const last=this.seen.at(-1);if(!last||t-last.at>=this.every)this.seen.push({at:t,by:new Map(list.map(r=>[r.kind,r.weight]))});
  while(this.seen.length>2&&t-this.seen[1].at>=this.span)this.seen.shift();
  const then=this.seen[0];
  return{list,trend:k=>{if(!then||t-then.at<this.every)return'same';const a=then.by.get(k)??0,b=list.find(r=>r.kind===k)?.weight??0,d=b-a;return Math.abs(d)<Math.max(.01,a*.12)?'same':d>0?'up':'down';}};
 }
}
/** The player's own watch, shared by the bar that is always there and the page. */
export const watchTroubles=new TroubleWatch();
