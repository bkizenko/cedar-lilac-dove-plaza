/** WHAT A PEOPLE LIVES FROM. Some live off their fields, some off their mines and woods, some off their workshops, some by carrying and lending. Nobody is told which: hands go where the work pays (strategy/making.ts,
 *  commerce/worth.ts), and what a people does most it learns to do better, so the difference grows by itself. The same for the player and every other people. */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {registerFarmYieldModifier} from '../../extensions';
import {PRODUCTION_RECIPES} from '../../production';
import {registerInvasionModifier} from '../../invasionModifiers';
import {registerPace} from '../../ages/serving';
import {isDependent} from '../../settlement';
import {knownSettlementSite} from '../../barter';
import {ensureWays,waysOf} from '../shared/state';
import {has,registerEraPart,tell} from '../shared/core';
export const SECTORS=['fields','mines','shops','trade','raids'] as const;export type Sector=typeof SECTORS[number];
export const LIVING={/** what a people that does a little of everything spends its hours on */usual:{fields:.55,mines:.25,shops:.17,trade:.03,raids:0} as Readonly<Record<Sector,number>>,/** years over which habits form */years:2.5,/** best a whole people gets */best:{fields:.12,mines:.25,shops:.25,trade:.12,raids:.5} as Readonly<Record<Sector,number>>,/** above usual by so much = as good as it gets */far:.3,known:.35,minPop:10} as const;
export const LIVES_BY:Readonly<Record<Sector,string>>={fields:'its fields',mines:'its mines and woods',shops:'its workshops',trade:'trade and lending',raids:'raiding'};
const NAME:Readonly<Record<Sector,string>>={fields:'Fields and herds',mines:'Mines and woods',shops:'Workshops',trade:'Trade and lending',raids:'Raiding'};
const FIELD=new Set<string>(['plantation','cottonGround','fishpond']),PIT=new Set<string>(['coalPit','colliery','uraniumMine','oilWell','bloomery','pumpHouse','masonYard']);
/** Work of this moment, one count for each pair of hands. */
export function hoursNow(g:Game,team:number):Record<Sector,number>{
 const n:Record<Sector,number>={fields:0,mines:0,shops:0,trade:0,raids:0},at=new Map<number,Sector>(),away=new Set<number>(),robbed=new Set((g.state.droppedCargo?.marks??[]).filter(m=>m.owner!==team).map(m=>m.unitId));
 for(const p of g.state.production?.projects??[])if(p.team===team&&p.phase==='working'&&p.actorId!=null){const w=PRODUCTION_RECIPES[p.recipe]?.workplace;at.set(p.actorId,FIELD.has(w)?'fields':PIT.has(w)?'mines':'shops');}
 for(const o of g.state.tradeNeeds?.offers??[])if((o.from===team||o.to===team)&&!['complete','declined','lost'].includes(o.phase))for(const id of [...o.carriers,...o.escorts])away.add(id);
 for(const u of g.state.units as Unit[]){if(u.team!==team||u.hp<=0||u.type==='leader'||u.prisoner||isDependent(g,u))continue;
  // out to take what others made, or coming home with it
  if(u.prowl||u.townGoal==='raid'||robbed.has(u.id)){n.raids++;continue;}if(u.type!=='worker')continue;
  if(away.has(u.id)||u.trade)n.trade++;else if(at.has(u.id))n[at.get(u.id)!]++;else if(u.job==='food')n.fields++;else if(u.job==='wood'||u.job==='stone'||u.job==='copper'||u.job==='iron')n.mines++;}
 // coin out at interest works while its owners sleep
 n.trade+=(g.state.modern?.debts??[]).filter(d=>d.from===team).length*1.5;return n;
}
export const livingOf=(g:Game,team:number)=>waysOf(g,team)?.living??null;
/** How far beyond the usual a people has gone in this, 0 to 1. */
export function depth(g:Game,team:number,s:Sector){const l=livingOf(g,team);return l?Math.max(0,Math.min(1,((l[s]??0)-LIVING.usual[s])/LIVING.far)):0;}
export const edge=(g:Game,team:number,s:Sector)=>LIVING.best[s]*depth(g,team,s);
/** What others say of them, once it is plain. */
export function knownFor(g:Game,team:number):Sector|null{let best:Sector|null=null,most:number=LIVING.known;for(const s of SECTORS){const d=depth(g,team,s);if(d>most){most=d;best=s;}}return best;}
/** People who live by taking are feared, and struck first by whoever dares. */
registerInvasionModifier((g,from,to)=>depth(g,to,'raids')*.35);
registerPace('living:shops',(g,team)=>1+edge(g,team,'shops'));
registerFarmYieldModifier('living:fields',(g,b)=>1+edge(g,b.team,'fields'));
registerEraPart({id:'living',
 review(g,team,years){
  if(g.state.worldOptions?.flowFieldVersion!==1||g.state.away||g.popNow(team)<LIVING.minPop)return;const n=hoursNow(g,team),all=SECTORS.reduce((s,k)=>s+n[k],0);if(!all)return;
  const w=ensureWays(g,team),l=w.living??={...LIVING.usual},before=knownFor(g,team),k=Math.min(1,years/LIVING.years);for(const s of SECTORS)l[s]=(l[s]??0)+(n[s]/all-(l[s]??0))*k;
  const now=knownFor(g,team);if(now&&now!==before&&w.livingTold!==now){w.livingTold=now;if(team!==0&&knownSettlementSite(g,team,0)||team===0)tell(g,team,`${g.tribe(team).name} are known for ${LIVES_BY[now].replace('its','their')}`);}
 },
 card(g,b){
  if(b.type!=='market'&&b.type!=='townhall'||b.type==='townhall'&&has(g,b.team,'market'))return null;const l=livingOf(g,b.team);if(!l)return null;const mine=knownFor(g,b.team),better:Record<Sector,string>={fields:'more from every field',mines:'faster digging and felling',shops:'faster work',trade:'less lost in every trade',raids:'more carried home from every raid'};
  const lines=[SECTORS.filter(s=>(l[s]??0)>=.02).sort((x,y)=>(l[y]??0)-(l[x]??0)).map(s=>`${NAME[s]} ${Math.round((l[s]??0)*100)}%`).join(' · ')];if(mine)lines.push(`We are known for ${LIVES_BY[mine].replace('its','our')}: ${Math.round(edge(g,b.team,mine)*100)}% ${better[mine]}.`);
  for(const t of g.state.tribes){if(t.id===b.team||t.id===3||!t.alive||!knownSettlementSite(g,t.id,b.team))continue;const k=knownFor(g,t.id);if(k)lines.push(`${t.name} live from ${LIVES_BY[k].replace('its','their')}.`);}
  return{title:'What we live from',lines:lines.slice(0,8)};
 }
});
