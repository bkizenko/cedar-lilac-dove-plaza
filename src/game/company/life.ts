import type {Game} from '../sim';
import type {Unit} from '../types';
import {appointCommander,assignToCommander,commandersChanged,commandersOf,commandersState,commanderOf,COMMANDER_RULES,promoteCommander,promotionChoices,releaseFromCommander,tickCommanders,type Commander,type Deed} from '../commanders';
import {isLeaving} from '../battleState';
import {eachNear,moments} from '../strike';
import {isRunning} from '../running';
import {rulerOf} from '../rulersRuntime';
import {tickPacked} from './pack';
import {judgePowers,leaderFalls} from './powers';

/** Companies and those who lead them, the same for every people. A company that stands formed always has one of its own at its head.
 * What the company really does is remembered, and what it may learn comes from that. */
export const COMPANY={/** fewer than this need no leader */least:8,/** a company without a head finds a new one after this long */headless:25,/** a leader farther off than this has lost touch with a man who stands with others */lost:40,
 /** one deed is worth: seconds stood under blows, metres marched, shots, blows out of a run, blows on walls, seconds far from home, foes who ran, seconds of drill */
 worth:{held:25,marched:400,shot:60,charged:14,breached:40,roamed:180,broke:6,drilled:200} as Record<Deed,number>,/** far from home */far:90,/** foes this near who break, broke before us */broke:18} as const;
const clocks=new WeakMap<Game,number>(),ran=new WeakMap<Unit,number>(),counted=new WeakMap<Unit,number>(),spots=new WeakMap<Commander,{x:number;z:number}>();
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const add=(c:Commander,d:Deed,n:number)=>{if(n>0)(c.deeds??={})[d]=Math.min(1e6,Math.round(((c.deeds[d]??0)+n/COMPANY.worth[d])*1e4)/1e4);};

/** Whom the others would follow: the most tried, the steadiest, a ruler or a warden before the rest. */
export const leadership=(u:Unit)=>(u.combatXP??0)+(u.discipline??0)*30+(u.type==='leader'||u.type==='warden'?60:0)+(u.range<8?25:0)/* he stands in front */+u.hp/Math.max(1,u.maxHp)*10;
export const bestLeader=(list:readonly Unit[])=>[...list].sort((a,b)=>leadership(b)-leadership(a)||a.id-b.id)[0];
/** One of these takes the lead of the rest. */
export function raiseLeader(g:Game,men:readonly Unit[],replaces?:number):Commander|undefined{
 const free=men.filter(u=>!commanderOf(g,u.id));
 for(const u of [...free].sort((a,b)=>leadership(b)-leadership(a)||a.id-b.id).slice(0,4)){
  const r=appointCommander(g,u.id,'army',{team:u.team,free:true,company:true,...(replaces!==undefined?{replaces}:{})});if(!r.accepted)continue;
  assignToCommander(g,r.commanderId!,free.filter(o=>o!==u).map(o=>o.id));return commandersState(g)!.roster.find(c=>c.id===r.commanderId);
 }
}
/** Everyone who stands in a formed company marches under somebody. */
function headCompanies(g:Game,by:Map<number,Unit>){
 for(const gr of (g.state as {formations?:{team:number;memberIds:number[]}[]}).formations??[]){
  if(gr.team===3||gr.memberIds.length<COMPANY.least)continue;
  const men=gr.memberIds.map(id=>by.get(id)).filter((u):u is Unit=>!!u&&u.hp>0&&!u.prisoner&&u.gunId===undefined);if(men.length<COMPANY.least)continue;
  const grieving=commandersOf(g,gr.team).filter(c=>c.status==='fallen'&&c.orphans&&c.replacedBy===undefined&&g.state.time-(c.fellAt??0)<COMPANY.headless);
  const heads=men.map(u=>commanderOf(g,u.id)).filter((c,i):c is Commander=>!!c&&c.kind==='army'&&c.unitId===men[i].id),free:Unit[]=[];
  for(const u of men){const c=commanderOf(g,u.id);
   if(!c){if(!grieving.some(f=>f.orphans!.includes(u.id)))free.push(u);continue;}
   if(c.kind!=='army'||c.unitId===u.id||!heads.length||heads.includes(c))continue;const at=by.get(c.unitId);
   if(at&&dist(at,u)>COMPANY.lost){releaseFromCommander(g,c.id,[u.id]);free.push(u);}}
  if(!free.length)continue;
  for(const c of heads){if(!free.length)break;const r=assignToCommander(g,c.id,free.map(u=>u.id));if(r.accepted)for(let i=free.length-1;i>=0;i--)if(c.memberIds.includes(free[i].id))free.splice(i,1);}
  if(!heads.length&&free.length>=COMPANY.least)raiseLeader(g,free);
 }
}
/** The standard is taken up again. The company keeps its ways, all but the last thing the dead had taught it. */
function succeed(g:Game,by:Map<number,Unit>){
 for(const c of [...commandersState(g)?.roster??[]]){
  if(!c.orphans||c.status!=='fallen')continue;
  const left=c.orphans.map(id=>by.get(id)).filter((u):u is Unit=>!!u&&u.hp>0&&u.team===c.team&&!u.prisoner);c.orphans=left.map(u=>u.id);
  if(c.replacedBy!==undefined||left.length<4){delete c.orphans;continue;}
  if(g.state.time-(c.fellAt??0)<COMPANY.headless||left.some(isLeaving)&&left.filter(isLeaving).length*2>left.length)continue;
  const next=raiseLeader(g,left,c.id);delete c.orphans;if(!next)continue;
  // Validation counts promotions against rank, so rank goes back by one with what is lost.
  next.promotions=c.promotions.slice(0,-1);next.level=Math.max(1,next.promotions.length+1);next.xp=COMMANDER_RULES.levelXp[next.level-1];next.promotionPoints=0;if(c.deeds)next.deeds={...c.deeds};
  if(c.team===0)g.banner(`${next.name} takes up the standard`,4);
 }
}
/** What each company did in this second. */
function countDeeds(g:Game,by:Map<number,Unit>){
 const now=g.state.time;
 for(const u of g.state.units)if(isRunning(u))ran.set(u,now);
 for(const c of commandersState(g)?.roster??[]){
  if(c.status!=='serving'||c.kind!=='army')continue;const lead=by.get(c.unitId);if(!lead)continue;
  const men=[lead,...c.memberIds.map(id=>by.get(id)).filter((u):u is Unit=>!!u)],was=spots.get(c)??lead;spots.set(c,{x:lead.x,z:lead.z});
  let shot=0,charged=0,breached=0,struck=0,ran_=0,together=0,drill=0;
  for(const u of men){const m=moments.get(u),blow=!!m&&now-m.blowAt<=1&&now>=m.blowAt;if(dist(u,lead)<20)together++;if(u.rout)ran_++;if(u.drilling)drill++;if(m&&now-m.hurtAt<2)struck++;
   if(!blow)continue;if(u.target?.kind==='building')breached++;else if(u.range>=8)shot++;else if(now-(ran.get(u)??-9)<1.6)charged++;}
  if(!men.length)continue;const share=1/Math.max(1,men.length/12);
  add(c,'shot',shot*share);add(c,'charged',charged*share);add(c,'breached',breached*share);if(struck>=Math.max(2,men.length*.08)&&ran_*6<men.length)add(c,'held',1);
  const step=dist(was,lead);if(step<12&&together*2>men.length&&(lead.order==='move'||lead.order==='attackmove'))add(c,'marched',step);
  if(drill*2>men.length)add(c,'drilled',1);
  if(!g.fieldOnly&&['move','attackmove','attack','hold'].includes(lead.order)){const homes=g.state.buildings.filter(b=>b.team===c.team&&b.type==='townhall'&&b.hp>0);if(homes.length&&homes.every(b=>dist(b,lead)>COMPANY.far))add(c,'roamed',1);}
  if(struck||shot||charged)eachNear(g,lead.x,lead.z,COMPANY.broke,o=>{if(o.team!==c.team&&o.rout&&now-o.rout.since<2&&counted.get(o)!==o.rout.since&&g.isFoe(c.team,o.team)){counted.set(o,o.rout.since);add(c,'broke',1);}});
 }
}
/** Rulers choose by what the company did and by their own temper: the bold like to strike, the careful to stand. */
export function rulerChoice(g:Game,c:Commander):string|undefined{
 const bold=(rulerOf(g,c.team)?.ruler?.traits.boldness??50)/100,lean:Record<string,number>={shock:bold,terror:bold,volley:.5,sappers:.4+.3*bold,shieldwall:1-bold,drill:.8-.4*bold,swift:.5,foragers:.7-.4*bold};
 return promotionChoices(c).map(p=>({id:p.id,n:Math.min(3,c.deeds?.[p.deed!]??0)+1.5*(lean[p.id]??.4)})).sort((a,b)=>b.n-a.n||a.id.localeCompare(b.id))[0]?.id;
}
export function tickCompanies(g:Game,dt:number){
 const up=commandersState(g)?.roster.filter(c=>c.status==='serving'&&c.kind==='army')??[];tickCommanders(g,dt);for(const c of up)if((c.status as string)==='fallen')leaderFalls(g,c);
 const t=(clocks.get(g)??0)+dt;if(t<1){clocks.set(g,t);return;}clocks.set(g,0);
 const by=new Map(g.state.units.map(u=>[u.id,u]));headCompanies(g,by);const s=commandersState(g);if(!s?.roster.length)return;
 succeed(g,by);countDeeds(g,by);tickPacked(g,by);for(const c of s.roster)if(c.team!==0&&c.kind==='army'&&c.status==='serving')judgePowers(g,c);
 for(const c of s.roster)if(c.team!==0&&c.kind==='army'&&c.status==='serving'&&c.promotionPoints>0){const pick=rulerChoice(g,c);if(!pick||!promoteCommander(g,c.id,pick).accepted)c.promotionPoints=0;}
 commandersChanged(g);
}
