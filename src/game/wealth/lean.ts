/** A town becomes known for the work its land and its neighbours made worth doing, and gets better at it the longer it does it. Nobody assigns it.
 *  It needs somebody to exchange with: a lone town must do everything for itself. */
import type {Game} from '../sim';
import {SKILL_FAMILIES,familyOfSkill,type SpecialityId} from '../settlements/speciality';
import {SKILL_IDS,entryMastery} from '../skills';
import {unitRecord} from '../skillRuntime';
import {yearSecondsOf} from '../calendarPacing';
import {wealthOf} from './state';
export const LEAN={/** years of the same work to its full measure */years:8,/** residents before a town can be known for anything */people:10} as const;
export function reviewTowns(g:Game,team:number,dt:number){
 const w=wealthOf(g.state);if(!w)return;
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));if(!halls.length)return;
 const trades=halls.length>1||(g.state.tradeNeeds?.receipts??[]).some(r=>r.team===team&&r.stage==='delivered');
 const sums=new Map(halls.map(h=>[h.id,{n:0,v:{} as Partial<Record<SpecialityId,number>>}])),all:Partial<Record<SpecialityId,number>>={};let people=0;
 for(const u of g.state.units){if(u.team!==team||u.hp<=0)continue;const s=sums.get(u.homeHall??-1),r=unitRecord(u);if(!s||!r)continue;s.n++;people++;
  for(const k of SKILL_IDS)if(r.x[k]){const f=familyOfSkill(k);if(!f||f==='hearth')continue;const m=entryMastery(r,k);s.v[f]=(s.v[f]??0)+m;all[f]=(all[f]??0)+m;}}
 for(const h of halls){const s=sums.get(h.id)!,key=String(h.id),old=w.towns[key];let best:SpecialityId|undefined,top=0;
  if(trades&&s.n>=LEAN.people)for(const f of Object.keys(SKILL_FAMILIES) as SpecialityId[]){const here=(s.v[f]??0)/s.n;if(here<.08)continue;
   // more than the rest of its people do of it, or simply the most, where there is one town
   const rest=people>s.n?((all[f]??0)-(s.v[f]??0))/(people-s.n):0,v=here*here/(here+rest)*(f===old?.family?1.15:1);if(v>top){top=v;best=f;}}
  const step=dt/(yearSecondsOf(g.state)*LEAN.years);
  if(!old){if(best)w.towns[key]={family:best,grown:Math.min(1,step),at:g.state.time};continue;}
  if(best===old.family)old.grown=Math.min(1,old.grown+step);else{old.grown-=step*2;if(old.grown<=0){delete w.towns[key];if(best)w.towns[key]={family:best,grown:0,at:g.state.time};}}
 }
 for(const k of Object.keys(w.towns))if(!g.state.buildings.some(b=>b.id===Number(k)&&b.type==='townhall'&&b.hp>0))delete w.towns[k];
}
