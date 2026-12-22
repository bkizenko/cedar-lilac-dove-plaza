import {markFatal} from './losses';
import type {Game} from './sim';
import {unrestOf} from './rulersRuntime';
import {isDependent} from './settlement';
import {onGuardDuty} from './guardDuty';
import {lifeEvent} from './communities';

export const CIVIL_UNREST_RULES={reviewSeconds:30,warningSeconds:120,clashSeconds:90,range:12} as const;
const next=new WeakMap<Game['state'],number>();
/** Severe instability must persist before local factions fight. Both sides are real nearby residents; duty guards intervene,
 * and the injuries persist through saves. A crackdown reduces no hunger, nor does it create or erase a population. */
export function tickDomesticUnrest(g:Game){
 const s=g.state,t=s.time,R=CIVIL_UNREST_RULES;
 if(t<(next.get(s)??0))return;next.set(s,t+R.reviewSeconds);
 const u=unrestOf(g,0);if(!u||u.value<70){delete s.civilUnrestSince;return;}
 if(s.civilUnrestSince===undefined){s.civilUnrestSince=t;lifeEvent(g,0,'Uprising threatened · Hungry and discontented residents are turning against the council');return;}
 if(t-s.civilUnrestSince<R.warningSeconds||t-(s.lastCivilClashAt??-Infinity)<R.clashSeconds)return;
 const people=s.units.filter(p=>p.team===0&&p.hp>0&&!p.prisoner&&!p.expedition&&!p.scout&&!p.scoutProvisions&&!p.seaExplorationId&&!(p.order==='explore'&&!p.searchJob)&&!p.boat&&!p.emergency&&!p.foundingJourney&&!p.envoy&&!isDependent(g,p));
 const discontent=people.filter(p=>p.type==='worker'&&!p.militia&&((p.hunger??0)>30||u.value>=88)).sort((a,b)=>(b.hunger??0)-(a.hunger??0)||a.id-b.id);
 for(const rebel of discontent.slice(0,12)){
  const near=people.filter(p=>p!==rebel&&Math.hypot(p.x-rebel.x,p.z-rebel.z)<R.range);
  const guard=near.find(p=>p.militia&&onGuardDuty(g,p)&&p.hp>p.maxHp*.25);
  const other=guard??near.find(p=>!p.militia&&(p.hunger??0)<(rebel.hunger??0)+1);
  if(!other)continue;
  rebel.hp=Math.max(0,rebel.hp-(guard?rebel.maxHp*.12:rebel.maxHp*.07));other.hp=Math.max(0,other.hp-(guard?other.maxHp*.035:other.maxHp*.07));
  markFatal(rebel,'unrest');markFatal(other,'unrest');
  s.lastCivilClashAt=t;g.addFloater(rebel.x,rebel.y+2,rebel.z,'Clash','#dfaa85');
  lifeEvent(g,0,guard?'Armed watch broke up an uprising · Residents injured':'Civil unrest · Residents fought one another',rebel.x,rebel.z);return;
 }
}
