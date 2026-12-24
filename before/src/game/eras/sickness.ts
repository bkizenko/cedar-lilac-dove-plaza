/** Sickness that passes from person to person, for any age. Something starts it (a ship, a foul well); how it goes depends on how crowded, clean and
 *  nursed a people is. Whoever lived through it does not catch it again, and a people that has had a strain is seasoned to it.
 *  Real people fall ill, lose strength and some die. Deterministic. Amounts are game units, not medicine. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {registerTickHook} from '../extensions';
import {markFatal} from '../losses';
import {lifeEvent} from '../communities';
import {bathHealth,hospitalCare} from '../ages/serving';
import {modernState,MODERN_CAPS,type Outbreak} from './modern';
export const SICKNESS={check:20,ill:100,weak:.25,/** at most this share of a people dies of one outbreak */most:.3,first:3} as const;
const hash=(a:number,b:number)=>{let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+0x51ed,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);return((h^h>>>13)>>>0)/4294967296;};
export const sicknessRoll=hash;
const folkOf=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader');
export const seasonedTo=(g:Game,team:number,strain:string)=>!!g.state.modern?.seasoned[strain]?.includes(team);
export function season(g:Game,team:number,strain:string){const m=modernState(g.state).seasoned;if(!m[strain]&&Object.keys(m).length>=MODERN_CAPS.strains)return;const l=m[strain]??=[];if(!l.includes(team))l.push(team);}
export const outbreakIn=(g:Game,team:number)=>g.state.modern?.outbreaks.find(o=>o.team===team);
function infect(g:Game,o:Outbreak,u:Unit){
 o.had.push(u.id);u.sickUntil=Math.max(u.sickUntil??0,g.state.time+SICKNESS.ill);u.hp=Math.max(1,u.hp-u.maxHp*SICKNESS.weak);
 if(o.dead<o.folk*SICKNESS.most&&hash(u.id,Math.floor(o.startedAt))<o.kills/hospitalCare(g,o.team)){u.hp=0;o.dead++;markFatal(u,'illness');}
}
/** The first few fall ill. False where the people is seasoned to it or already has a sickness. */
export function startOutbreak(g:Game,team:number,s:{strain:string;name:string;spread:number;kills:number}):boolean{
 const m=modernState(g.state),folk=folkOf(g,team);if(folk.length<8||seasonedTo(g,team,s.strain)||m.outbreaks.length>=MODERN_CAPS.outbreaks||outbreakIn(g,team))return false;
 const o:Outbreak={...s,team,startedAt:g.state.time,next:0,dead:0,folk:folk.length,had:[]};m.outbreaks.push(o);
 for(const u of [...folk].sort((a,b)=>hash(a.id,team)-hash(b.id,team)).slice(0,SICKNESS.first))infect(g,o,u);
 const at=g.campOf(team);lifeEvent(g,team,`${s.name} broke out`,at.x,at.z);if(team===0)g.banner(`${s.name} has broken out. It spreads fastest where homes are crowded`,7);return true;
}
export function tickSickness(g:Game){
 const m=g.state.modern;if(!m?.outbreaks.length)return;
 for(const o of m.outbreaks){
  const folk=folkOf(g,o.team),had=new Set(o.had),ill=folk.filter(u=>had.has(u.id)&&(u.sickUntil??0)>g.state.time).length,fresh=folk.filter(u=>!had.has(u.id));
  if(!ill||!fresh.length){o.folk=0;continue;}
  const crowd=Math.max(.8,Math.min(1.5,folk.length/Math.max(1,g.popCap(o.team))));
  o.next+=ill*SICKNESS.check/SICKNESS.ill*o.spread*fresh.length/folk.length*crowd*bathHealth(g,o.team);
  fresh.sort((a,b)=>hash(a.id,o.had.length)-hash(b.id,o.had.length));while(o.next>=1&&fresh.length){o.next--;infect(g,o,fresh.shift()!);}
  o.next=Math.min(1,o.next);
 }
 for(const o of m.outbreaks.filter(o=>o.folk===0)){season(g,o.team,o.strain);lifeEvent(g,o.team,`${o.name} is over. ${o.had.length} fell ill and ${o.dead} died`);if(o.team===0)g.banner(`${o.name} is over: ${o.had.length} fell ill, ${o.dead} died`,6);}
 m.outbreaks=m.outbreaks.filter(o=>o.folk>0);
}
const at=new WeakMap<Game,number>();
registerTickHook('eras:sickness',g=>{const w=Math.floor(g.state.time/SICKNESS.check);if(at.get(g)===w)return;at.set(g,w);tickSickness(g);});
