// COLD1: a glance read for the cold chip: who is cold (before they are freezing), why, and what a manual player does about it. Pure read over existing state; all societies' survival worlds.
// The old HUD only showed "N freezing" once a person had 180 s of exposure, which is already damage; this names the problem at 20 s and says which lever is missing.
import type {Game} from './sim';
import type {Unit} from './types';
import {SURVIVAL_RULES,survivalStatus} from './survivalNeeds';
import {plural} from './plural';
export const COLD_ADVICE_RULES={/** a person this cold (exposure seconds) is listed; freezing (damage) starts at SURVIVAL_RULES.coldGraceSeconds */chipSeconds:20,minPeople:2,/** firewood below this many seconds of heating is called low */lowFuelSeconds:240} as const;
export type ColdAdvice={cold:number;freezing:number;worst:Unit|null;tip:string};
const ready=(g:Game,team:number)=>{const i=g.tribe(team).items||{};return(i.skinClothes||0)+(i.leatherClothes||0)+(i.hideCoat||0)+(i.woolCoat||0);};
export function coldAdvice(g:Game,team=0):ColdAdvice|null{
 if(g.state.survivalVersion!==1)return null;
 const R=COLD_ADVICE_RULES,people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!u.expedition&&!u.visit);
 const cold=people.filter(u=>(u.coldSeconds||0)>=R.chipSeconds);
 const freezing=cold.filter(u=>(u.coldSeconds||0)>=SURVIVAL_RULES.coldGraceSeconds).length;
 if(cold.length<R.minPeople&&!freezing)return null;
 const worst=cold.reduce<Unit|null>((w,u)=>!w||(u.coldSeconds||0)>(w.coldSeconds||0)?u:w,null);
 const s=survivalStatus(g,team),bare=cold.filter(u=>!u.garment||u.garment.condition<=.15).length,hearths=g.state.buildings.filter(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b)).length;
 const who=`${plural(cold.length,'person is','people are')} cold${freezing?` (${freezing} freezing)`:''}`;
 const a=g.state.autoWorkEnabled===true;
 let fix:string;
 if(s.fuel<=0&&s.residueFuel.availableWoodEquivalent<=0)fix='no firewood: select people and press Wood, fires only burn with logs in the stores';
 else if(!hearths)fix='no hearth: build a Cooking hearth (4 logs, 4 stone) near the camp, people warm up beside a lit one';
 else if(s.fuelSeconds<R.lowFuelSeconds)fix='firewood is low: send more people to gather wood';
 else if(bare&&ready(g,team)>0)fix=`${bare} of them ${bare===1?'has':'have'} no clothes and ${ready(g,team)} garments wait in the stores: select a cold person at the stores and press Wear`;
 else if(bare)fix=`${bare} of them ${bare===1?'has':'have'} no clothes: build a Skin sewing shelter (tailor) and sew garments from hides`;
 else fix='clothes only add a few degrees: bring them to a lit hearth (the nearest one) or indoors until they recover';
 return{cold:cold.length,freezing,worst,tip:`${who}: ${fix}.${a?' Auto work warms people at hearths when it can.':''}`};
}
