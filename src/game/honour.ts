/** WHY PEOPLE FOLLOW THEM. A house is trusted for what it does where everybody can see it: raiders beaten off, a camp burnt out, big game brought home, a harvest in, people fed and housed, a well and a bath to go to.
 *  Deeds fade within a year or two; a good life counts for as long as it lasts. The same for every people; it goes into the legitimacy every rule already asks for. */
import type {Game} from './sim';
import type {GameState} from './types';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {reserveSeconds} from './settlement';
export type Deed='raid'|'camp'|'hunt'|'harvest'|'sacked'|'plunder'|'fire';
export type Honour={v:number;log:{at:number;deed:Deed;n:number}[]};
type S={honour?:Record<string,Honour>};
export const HONOUR={fire:6,raid:5,camp:6,hunt:1,harvest:1.2,sacked:-6,plunder:3,most:18,/** seconds of the clock in which half of it is forgotten */half:1800,/** one kind of deed in one year gives no more than this */yearly:8,every:5,year:1800} as const;
export const DEED_WORDS:Record<Deed,string>={fire:'They tamed fire',raid:'Raiders beaten',camp:'Raider camp broken',hunt:'Good hunt',harvest:'Harvest in',sacked:'We were robbed',plunder:'A raid came home rich'};
const root=(s:GameState)=>s as GameState&S;
export const honourRecord=(s:GameState,team:number):Honour|undefined=>root(s).honour?.[String(team)];
export function noteDeed(g:Game,team:number,deed:Deed,n:number=HONOUR[deed]){
 if(team===3||!g.tribe(team)?.alive||g.fieldOnly)return;const all=root(g.state).honour??={},h=all[String(team)]??={v:0,log:[]},now=g.state.time;
 const had=h.log.filter(d=>d.deed===deed&&now-d.at<HONOUR.year).reduce((a,d)=>a+Math.abs(d.n),0),give=Math.sign(n)*Math.min(Math.abs(n),Math.max(0,HONOUR.yearly-had));if(Math.abs(give)<.05)return;
 h.v=Math.max(-HONOUR.most,Math.min(HONOUR.most,h.v+give));const last=h.log[h.log.length-1];if(last&&last.deed===deed&&now-last.at<60)last.n+=give;else h.log.push({at:Math.floor(now),deed,n:give});if(h.log.length>12)h.log.splice(0,h.log.length-12);
 if(team===0&&Math.abs(give)>=3)g.banner(`${DEED_WORDS[deed]} · legitimacy ${give>0?'+':'−'}${Math.round(Math.abs(give))}`,5);
}
/** What makes a place good to live in, beyond a roof and a meal. */
const COMFORTS=['well','cistern','bathhouse','hearth','oven','temple','theatre','market','school','college','hospital','infirmary','garden','tavern','library','fountain','park','aqueduct'];
const lives=new WeakMap<Game,Map<number,{at:number;n:number;why:string[]}>>();
/** The good or bad life they have now, -8..8. */
export function goodLife(g:Game,team:number):{n:number;why:string[]}{
 let m=lives.get(g);if(!m)lives.set(g,m=new Map());const k=m.get(team);if(k&&g.state.time-k.at<HONOUR.every&&g.state.time>=k.at)return k;
 const why:string[]=[];let n=0;const people=g.popNow(team);
 if(people>0&&g.tribe(team)?.alive){const food=reserveSeconds(g,team);if(food>420){n+=3;why.push('Fed');}else if(food<90){n-=4;why.push('Hungry');}
  if(g.popCap(team)>=people)n+=1;else{n-=2;why.push('Crowded');}
  const kinds=new Set<string>();for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&COMFORTS.includes(b.type)&&g.finished(b))kinds.add(b.type);const c=Math.min(4,kinds.size*.8);if(c>=1.5)why.push('Comforts');n+=c;}
 const r={at:g.state.time,n,why};m.set(team,r);return r;
}
/** Points added to the legitimacy of the house. */
export const honourOf=(g:Game,team:number)=>(honourRecord(g.state,team)?.v??0)+goodLife(g,team).n;
const seen=new WeakMap<Game,number>();
/** Fire tamed: the first hearth of a people, once. */
const fireLooked=new WeakMap<Game,number>();
registerTickHook('honour:fire',g=>{const now=g.state.time;if(now-(fireLooked.get(g)??-9)<4&&now>=(fireLooked.get(g)??0))return;fireLooked.set(g,now);if(g.fieldOnly)return;const r=root(g.state) as {tamedFire?:number[]};
 for(const b of g.state.buildings)if(b.type==='hearth'&&b.hp>0&&g.finished(b)&&g.tribe(b.team)&&b.team!==3&&!r.tamedFire?.includes(b.team)){(r.tamedFire??=[]).push(b.team);noteDeed(g,b.team,'fire');}});
registerTickHook('honour',(g,dt)=>{void dt;const all=root(g.state).honour;if(!all)return;const was=seen.get(g)??g.state.time,now=g.state.time;if(now-was<HONOUR.every&&now>=was){if(!seen.has(g))seen.set(g,now);return;}seen.set(g,now);
 const keep=.5**(Math.max(0,Math.min(120,now-was))/HONOUR.half);for(const h of Object.values(all))h.v*=keep;});
registerStateSanitizer('honour',s=>{const h=root(s).honour;if(h===undefined)return;if(!h||typeof h!=='object'||Array.isArray(h)){delete root(s).honour;return;}
 for(const [k,x] of Object.entries(h)){if(!/^\d+$/.test(k)||!x||typeof x.v!=='number'||!Number.isFinite(x.v)||!Array.isArray(x.log)){delete h[k];continue;}x.v=Math.max(-HONOUR.most,Math.min(HONOUR.most,x.v));x.log=x.log.filter(d=>d&&Number.isFinite(d.at)&&Number.isFinite(d.n)&&Object.hasOwn(DEED_WORDS,d.deed)).slice(-12);}});
