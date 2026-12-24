import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent} from './settlement';
import {rivalProfile} from './rivalCompetence';

type Point={x:number;z:number};
const range=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

// Only the observer's local view. No stock, global garrison or remote fort lookup.
export function fieldWorks(g:Game,observer:Point,site:Building,visible:Building[]){
 let strongpoints=0,barriers=0;
 for(const p of visible){
  if(p.team!==site.team||p.hp<=0||range(p,site)>35||!g.finished(p))continue;
  if(['watchtower','keep','barracks'].includes(p.type))strongpoints+=2;
  if(p.type==='gate')barriers+=p.gateOpen?.1:.8;
  if(p.type==='stonewall')barriers+=.45;
  if(['trench','moat','palisade'].includes(p.type))barriers+=.25;
 }
 const uphill=Math.max(0,g.height(site.x,site.z)-g.height(observer.x,observer.z));
 return strongpoints+Math.min(5,barriers)+Math.min(2,uphill*.25);
}
/** What one defender counts for. People fight for their homes: a farmer with a hoe is worth about a third of a spearman there, and a mark is judged with all of them, not only its guards. */
export const defenderWorth=(p:Unit)=>Math.max(.2,p.dmg/10)*Math.min(1,p.hp/Math.max(1,p.maxHp))*(p.militia||!['worker','leader'].includes(p.type)?1:HOME_FOLK);
export const HOME_FOLK=.9;
export function observeDefence(g:Game,u:Unit,b:Building,radius:number){
 const visible=g.state.buildings.filter(p=>range(p,u)<=radius);
 let power=fieldWorks(g,u,b,visible),armed=0;
 for(const p of g.state.units){
  if(p.team!==b.team||p.hp<=0||p.prisoner||isDependent(g,p)||range(p,u)>radius||range(p,b)>55)continue;
  const soldier=p.militia||!['worker','leader'].includes(p.type);
  if(soldier)armed++;
  power+=defenderWorth(p);
 }
 return {power,armed,at:g.state.time};
}
export function posture(g:Game,team:number){
 const p=rivalProfile(g,team);
 if(!p)return 'balanced';
 const trade=p.diplomacy+p.economy,war=p.military+p.expansion;
 return trade>war+.08?'trader':war>trade+.08?'conqueror':'raider';
}
