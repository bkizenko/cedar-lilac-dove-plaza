import type {Game} from './sim';
import type {BldType} from './types';
import {wonderPrestige} from './wonderEffects';
import {adornPrestige,adornDPrestige} from './ladder/adorn';
import {industryPrestige} from './ladder/ladderE';
import {electricPrestige} from './ladder/ladderF';
import {coloursPrestige} from './palette/society';
import {eraFame} from './eras/hooks';
import {wealthTeam} from './wealth/state';

export const CIVIC_PRESTIGE_RULES = {
  duplicateMultiplier: .55,
  landmarkValue: {grove:8,cairn:14,temple:45,university:34} satisfies Partial<Record<BldType,number>>,
  /** S3 (motive M7): each thriving daughter city or chartered town adds prestige to the mother city, with the same duplicate falloff. */
  daughterValue: 16, townValue: 10, thrivingResidents: 6,
} as const;

/** Thriving daughters and towns of `team` (settlements only): a daughter city whose society lives with enough people and a standing hall;
 * a chartered town that is loyal or restive and lives with enough residents. Sorted by value, then by id. */
export function daughterPrestige(g:Game,team=0){
  const st=g.state.settlements;if(team!==0||!st)return {points:0,rows:[] as {kind:'daughter'|'town';id:number;value:number}[]};
  const R=CIVIC_PRESTIGE_RULES,rows:{kind:'daughter'|'town';id:number;value:number}[]=[];
  const residents=(hall:number)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&u.homeHall===hall).length;
  for(const d of st.departed??[]){
    if(d.how!=='daughter'||rows.some(r=>r.kind==='daughter'&&r.id===d.team))continue;
    const t=g.tribe(d.team);if(!t||t.alive===false)continue;
    const hall=g.state.buildings.some(b=>b.team===d.team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
    if(hall&&g.popNow(d.team)>=R.thrivingResidents)rows.push({kind:'daughter',id:d.team,value:R.daughterValue});
  }
  for(const h of st.halls)if(h.charter==='town'&&!h.intent&&(h.stage==='loyal'||h.stage==='restive')&&residents(h.hall)>=R.thrivingResidents&&g.state.buildings.some(b=>b.id===h.hall&&b.team===0&&b.hp>0&&g.finished(b)))rows.push({kind:'town',id:h.hall,value:R.townValue});
  rows.sort((a,b)=>b.value-a.value||a.id-b.id);
  return {points:rows.reduce((sum,r,i)=>sum+r.value*R.duplicateMultiplier**i,0),rows};
}

export function civicPrestige(g:Game,team=0){
  const values=new Map<BldType,number[]>();
  const weights:Partial<Record<BldType,number>>=CIVIC_PRESTIGE_RULES.landmarkValue;
  for(const building of g.state.buildings){
    const weight=weights[building.type];
    if(!weight||building.team!==team||!g.finished(building))continue;
    const condition=Math.max(0,Math.min(1,building.hp/Math.max(1,building.maxHp),building.maintenance?.condition??1));
    const group=values.get(building.type)??[];
    group.push(condition*weight);
    values.set(building.type,group);
  }
  const landmarks=[...values].map(([type,group])=>({
    type,count:group.length,points:group.sort((a,b)=>b-a).reduce((sum,value,index)=>sum+value*CIVIC_PRESTIGE_RULES.duplicateMultiplier**index,0),
  }));
  const wonders=wonderPrestige(g.state,team),daughters=daughterPrestige(g,team),adornedC=g.state.ladderC===1?adornPrestige(g,team):null,adornedD=g.state.ladderD===1?adornDPrestige(g,team):null,industry0=industryPrestige(g,team),electric=electricPrestige(g,team),later=eraFame(g,team),industry=industry0||electric||later.length?{total:(industry0?.total??0)+(electric?.total??0)+later.reduce((n,r)=>n+r.points,0),rows:[...(industry0?.rows??[]),...(electric?.rows??[]),...later]}:null,adorned=adornedC||adornedD||industry?{total:(adornedC?.total??0)+(adornedD?.total??0)+(industry?.total??0),rows:[...(adornedC?.rows??[]),...(adornedD?.rows??[]),...(industry?.rows??[])]}:null;
  const colours=coloursPrestige(g,team); // rule 5: rare colour is visible status; null unless the game has the colours option
  const show=wealthTeam(g.state,team)?.show??0,finery=show>=1?{name:'Fine clothes and herds',total:Math.round(Math.min(24,show))}:null; // what families wear and lead past the gate
  return {total:Math.round(landmarks.reduce((sum,row)=>sum+row.points,0)+daughters.points)+wonders.total+(adorned?.total??0)+(colours?.total??0)+(finery?.total??0),landmarks,wonders:wonders.rows,daughters:daughters.rows,...(adorned?{adorned:adorned.rows}:{}),...(colours?{colours:colours.rows}:{}),...(finery?{finery:[finery]}:{})};
}
