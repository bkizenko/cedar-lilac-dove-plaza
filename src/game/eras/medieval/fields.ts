/** HEAVY PLOUGH AND THREE FIELDS. An iron share and a board that turns the sod open the wet, heavy valley soils that a light ard only scratches; it needs a team of beasts,
 *  so neighbours share one. Dry slopes gain nothing. Turned every year such ground tires, so a third of the fields is left to rest and to the animals. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerCropYearHook,registerFarmYieldModifier} from '../../extensions';
import {herdRules,isDraftSpecies} from '../../animalSpecies';
import {calendar,crop,reserveSeconds} from '../../settlement';
import {ensureWays,waysOf} from '../shared/state';
import {has,onItsOwn,registerEraPart} from '../shared/core';
export const PLOUGH={/** fields one plough and one pair of beasts can turn in a spring */fields:3,beasts:2,gain:.24,/** ground this high above the water is light and dry */dry:8,wet:2,tires:.03,/** fields a plough lasts */life:24,worn:.85,rest:300,least:3} as const;
/** 0 light and dry .. 1 heavy valley ground. */
export function heavyGround(g:Game,b:{x:number;z:number}):number{const up=g.height(b.x,b.z)-g.waterAt(b.x,b.z);return Math.max(0,Math.min(1,(PLOUGH.dry-up)/(PLOUGH.dry-PLOUGH.wet)));}
/** Grown beasts that can pull. Other peoples keep theirs in the stable. */
export const beasts=(g:Game,team:number)=>(g.state.livestock??[]).reduce((n,a)=>n+(a.team===team&&a.hp>0&&isDraftSpecies(a.species)&&g.state.time-(a.born??-1e9)>=herdRules(a.species).maturity?1:0),0)+(team>0?g.state.buildings.filter(b=>b.team===team&&b.type==='stables'&&b.hp>0&&g.finished(b)).length*4:0);
const fieldsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b));
const memo=new WeakMap<object,Map<number,{at:number;set:Set<number>}>>();
/** The fields that get the heavy plough this year: heaviest ground first, as far as ploughs and beasts go. */
export function turned(g:Game,team:number):Set<number>{
 let m=memo.get(g.state);if(!m)memo.set(g.state,m=new Map());const hit=m.get(team);if(hit&&g.state.time>=hit.at&&g.state.time-hit.at<5)return hit.set;
 const teams=Math.min(Math.floor(g.tribe(team).items?.heavyPlough??0),Math.floor(beasts(g,team)/PLOUGH.beasts)),set=new Set<number>();
 if(teams>0)for(const f of fieldsOf(g,team).map(b=>({b,h:heavyGround(g,b)})).filter(x=>x.h>.1).sort((a,b)=>b.h-a.h||a.b.id-b.b.id).slice(0,teams*PLOUGH.fields))set.add(f.b.id);
 m.set(team,{at:g.state.time,set});return set;
}
/** How many more ploughs would find work: heavy fields without one, and beasts to pull it. */
export function ploughsWanted(g:Game,team:number):number{const have=Math.floor(g.tribe(team).items?.heavyPlough??0),heavy=fieldsOf(g,team).filter(b=>heavyGround(g,b)>.25).length;return Math.max(0,Math.min(Math.ceil(heavy/PLOUGH.fields),Math.floor(beasts(g,team)/PLOUGH.beasts))-have);}
registerFarmYieldModifier('eras:plough',(g,b)=>(g.tribe(b.team)?.items?.heavyPlough??0)>=1&&turned(g,b.team).has(b.id)?1+PLOUGH.gain*heavyGround(g,b):1);
registerCropYearHook('eras:plough',(g,b,prev)=>{
 if((g.tribe(b.team)?.items?.heavyPlough??0)<1||prev.planted<=0||!turned(g,b.team).has(b.id))return;
 b.fertility=Math.max(.5,(b.fertility??1)-PLOUGH.tires);const f=ensureWays(g,b.team).fields??={wear:0};f.wear++;
 if(f.wear>=PLOUGH.life){f.wear-=PLOUGH.life;const i=g.tribe(b.team).items!;i.heavyPlough=Math.max(0,(i.heavyPlough??0)-1);memo.delete(g.state);}
});
/** In spring, before sowing: the most tired fields rest, never more than a third and never in a lean year. */
export function restThird(g:Game,team:number):number{
 const all=fieldsOf(g,team),year=calendar(g).year,f=ensureWays(g,team).fields??={wear:0};if(calendar(g).phase!==0||f.year===year)return 0;f.year=year;
 if(all.length<PLOUGH.least||reserveSeconds(g,team)<PLOUGH.rest)return 0;let n=all.filter(b=>b.fallowYear===year).length,made=0;
 for(const b of all.sort((a,b)=>(a.fertility??1)-(b.fertility??1)||a.id-b.id)){if(n>=Math.floor(all.length/3)||(b.fertility??1)>PLOUGH.worn)break;if(b.fallowYear===year||crop(g,b).planted>0)continue;b.fallowYear=year;n++;made++;
  for(const u of g.state.units)if(u.node===b&&u.order==='gather'){u.node=null;u.order=u.carry>0?'return':'idle';u.workCheckAt=0;}}
 if(made)g.workBoard.reset();return made;
}
registerEraPart({id:'fields',
 review:(g,team)=>{const f=waysOf(g,team)?.fields;if(!f&&!((g.tribe(team).items?.heavyPlough??0)>=1))return;if(f?.three||!f?.chosen&&onItsOwn(g,team))restThird(g,team);},
 card:(g,b)=>{if(b.type!=='farm'||g.tribe(b.team).age<3)return null;const h=heavyGround(g,b),on=turned(g,b.team).has(b.id),f=waysOf(g,b.team)?.fields,n=Math.floor(g.tribe(b.team).items?.heavyPlough??0);if(!n&&!has(g,b.team,'wheelwright'))return null;
  return{title:'Ploughing',lines:[on?`A heavy plough turns this ground: ${Math.round(PLOUGH.gain*h*100)}% more crop. It tires the soil.`:h<=.25?'Light, dry ground. A heavy plough would gain little.':n?'Heavy ground. More ploughs or beasts would reach it.':'Heavy ground. A heavy plough from the wheelwright would open it.',`${n} heavy ploughs, ${beasts(g,b.team)} beasts to pull them.`],
   choices:[{id:'fields:all',label:'Sow every field',on:!f?.three},{id:'fields:three',label:'Rest a third each year',on:!!f?.three}]};},
 choose:(g,team,_b,k)=>{if(k!=='all'&&k!=='three')return null;const f=ensureWays(g,team).fields??={wear:0};f.three=k==='three';f.chosen=true;if(f.three)restThird(g,team);return f.three?'The most tired third of your fields will rest each year.':'Every field is sown.';}});
