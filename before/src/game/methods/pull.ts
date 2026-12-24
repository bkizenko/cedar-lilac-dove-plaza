/**
 * Why anyone here would bother with a method. One rule for every people:
 *  LACK   something we want is made this way, or is one step nearer (walked back through the real recipes, so a wish for a
 *         bronze axe reaches the ore and the forge);
 *  HAVE   the stuff for it lies in our stores or our ground;
 *  SEE    people we deal with already do it;
 *  HARM   we are at war or have taken damage; HUNGER   the larder is low and it feeds us;
 *  ASKED  the player has told the village to work on it.
 * Read only. The strongest reason is kept in words for the history.
 */
import type {Game} from '../sim';
import type {MethodDef} from './schema';
import {METHOD_CHILDREN,methodDef} from './defs';
import {methodRecord,methodWorking,methodInWorld,stageWorks} from './state';
import {methodRecipes,troubleOf} from './insight';
import {contactsOf} from './minds';
import {incentiveValues} from './incentives';
import {PRODUCTION_RECIPES,type ProductionRecipe} from '../production';
import {wantsOf} from '../strategy/making';
import {reserveSeconds} from '../settlement';
import {societyRelation} from '../societyRelations';
import {matchesWorkplace} from '../workplaceTypes';
import {holdsLode,LODE_ITEM,type LodeKind} from '../ladder/ladderA';
import {holdsTinLode} from '../bronze';

export const PULL={base:.35,lack:1.2,have:.4,see:.8,harm:.6,hunger:.7,asked:2.5,/** its own trouble is here (writing, cut woods, pumps) */trouble:.9,/** kept of a wish at each step back through the recipes */step:.85,/** kept of a wish for what a method leads to */lead:.7,/** worth of goods that counts as a full wish */full:30,/** nothing to try it with */bare:.3,/** ore this near is at hand; this far it is a journey */oreNear:170,oreFar:450,/** arms and walls while nobody threatens */calm:.4} as const;
export type Pull={value:number;why:string};
type Wish=Map<string,{score:number;good:string}>;
const METAL:Record<string,string>={copper:'copperMetal',iron:'ironMetal'},WORDS:Record<string,string>={copperMetal:'copper',ironMetal:'iron',ironOre:'iron ore',copperOre:'copper ore'};
export const goodWords=(k:string)=>WORDS[k]??k.replace(/([A-Z])/g,' $1').toLowerCase().trim();
const lackWords=(k:string)=>/(Axe|Pick|Hook|Net|Spear)$/.test(k)?'we wanted better tools':/(Coat|Clothes)$/.test(k)?'people needed warm clothes':`we were short of ${goodWords(k)}`;
/** What we lack, and by the recipe book what that needs in turn. */
export function wishesOf(g:Game,team:number):Wish{
 const out:Wish=new Map(),put=(k:string,score:number,good:string,deep:number)=>{
  const had=out.get(k);if(score<.02||had&&had.score>=score)return;out.set(k,{score,good});if(deep<=0)return;
  for(const q of Object.values(PRODUCTION_RECIPES)){if(!(q.outputs as Record<string,number>)[k])continue;for(const i of Object.keys(q.inputs))put(i,score*PULL.step,good,deep-1);if(q.copper)put('copperMetal',score*PULL.step,good,deep-1);}
 };
 for(const w of wantsOf(g,team)){const k=METAL[w.good]??w.good;put(k,Math.min(1,w.worth*Math.min(w.units,10)/PULL.full),k,6);}
 return out;
}
/** The goods a method puts within reach. */
const goods=new Map<string,string[]>();
export function methodGoods(d:MethodDef):string[]{
 const had=goods.get(d.id);if(had)return had;const out=new Set<string>(d.scarce??[]);
 const add=(r:string)=>{for(const k of Object.keys(PRODUCTION_RECIPES[r as ProductionRecipe]?.outputs??{}))out.add(k);};
 for(const r of methodRecipes(d))add(r);
 if(d.effect.kind==='openBuilding')for(const t of d.effect.types)for(const[r,q]of Object.entries(PRODUCTION_RECIPES))if(matchesWorkplace(t,q.workplace))add(r);
 if(d.effect.kind==='openGate')for(const x of d.effect.gates){if(x==='mine:copper'){out.add('copperOre');out.add('copperMetal');}else if(x==='mine:iron'){out.add('ironOre');out.add('ironBloom');out.add('ironMetal');}else if(x==='coinage')out.add('coins');else if(x.startsWith('press:'))out.add(x.slice(6));}
 for(const k of [...out])if(METAL[k])out.add(METAL[k]);
 const a=[...out];goods.set(d.id,a);return a;
}
const LODE_OF=new Map<string,LodeKind>(Object.entries(LODE_ITEM).map(([k,v])=>[v,k as LodeKind]));
export function lodeHeld(g:Game,team:number,item:string):boolean{const k=LODE_OF.get(item);return !!k&&k!=='gold'&&(k==='tin'?holdsTinLode(g,team):holdsLode(g,team,k as Parameters<typeof holdsLode>[2]));}
export function held(g:Game,team:number,k:string):number{const t=g.tribe(team),i=(t.items??{}) as Record<string,number>;return k==='ironMetal'?t.iron||0:k==='copperMetal'?t.copper||0:i[k]||0;}
function atHand(g:Game,team:number,k:string):number{
 if(held(g,team,k)>0||lodeHeld(g,team,k))return 1;
 if(k==='copperOre'||k==='ironOre'){const h=g.campOf(team);let best=Infinity;for(const n of k==='copperOre'?g.state.copper:g.state.iron)if(n.amount>0&&(team!==0||g.exploredAt(n.x,n.z)))best=Math.min(best,Math.hypot(n.x-h.x,n.z-h.z));return best<PULL.oreNear?1:best<PULL.oreFar?.5:0;}
 return 0;
}
function stuffOf(d:MethodDef):string[]{
 const s=new Set<string>(d.needs.items??[]);if('recipe'in d.trial)for(const k of Object.keys(PRODUCTION_RECIPES[d.trial.recipe]?.inputs??{}))s.add(k);
 if(d.effect.kind==='openGate'){if(d.effect.gates.includes('mine:copper'))s.add('copperOre');if(d.effect.gates.includes('mine:iron'))s.add('ironOre');}return [...s];
}
export type PullContext={wishes:Wish;hunger:number;war:string|null};
export function pullContext(g:Game,team:number):PullContext{
 const foe=g.state.tribes.find(t=>t.id!==team&&t.id!==3&&t.alive&&societyRelation(g,team,t.id).hostile);
 return{wishes:wishesOf(g,team),hunger:Math.max(0,1-reserveSeconds(g,team)/500),war:foe?foe.name:null};
}
export function pullOf(g:Game,team:number,d:MethodDef,c:PullContext):Pull{
 const parts:{v:number;why:string}[]=[],inc=incentiveValues(g,team,d);
 // lack: ours, or what it leads on to
 let lack=0,good='',lead='';const seen=new Set<string>();
 const walk=(x:MethodDef,k:number,deep:number)=>{if(seen.has(x.id))return;seen.add(x.id);for(const o of methodGoods(x)){const w=c.wishes.get(o);if(w&&w.score*k>lack){lack=w.score*k;good=w.good;lead=x.id===d.id?'':x.name.toLowerCase();}}
  if(deep>0)for(const y of METHOD_CHILDREN.get(x.id)??[])if(methodInWorld(g,y.id)&&!methodWorking(g,team,y.id))walk(y,k*PULL.lead,deep-1);};
 walk(d,1,3);
 if(lack>0)parts.push({v:lack*PULL.lack,why:`${lackWords(good)}${lead?` and it leads to ${lead}`:''}`});
 const stuff=stuffOf(d),got=stuff.map(k=>({k,n:atHand(g,team,k)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).map(x=>x.k),share=stuff.reduce((n,k)=>n+atHand(g,team,k),0)/Math.max(1,stuff.length);
 if(got.length)parts.push({v:PULL.have*share,why:`there was ${goodWords(got[0])} at hand`});
 let see=0,from=-1,best=0;for(const x of contactsOf(g,team)){const m=methodRecord(g,x.team,d.id);if(!m||!stageWorks(m.stage))continue;see+=x.weight;if(x.weight>best){best=x.weight;from=x.team;}}
 if(from>=0)parts.push({v:PULL.see*Math.min(1,see),why:`${g.tribe(from).name} already did it`});
 {const why=troubleOf(g,team,d);if(why)parts.push({v:PULL.trouble,why});}
 const armed=d.family==='arms'||d.family==='fort';
 if(armed&&c.war)parts.push({v:PULL.harm,why:`we were at war with ${c.war}`});
 if(inc.loss)parts.push({v:PULL.harm*inc.loss,why:'our buildings had been damaged'});
 if(c.hunger>0&&(d.family==='field'||d.family==='food'||d.family==='herd'))parts.push({v:PULL.hunger*c.hunger,why:'food was low'});
 if(inc.patronage)parts.push({v:inc.patronage,why:'a prize was offered'});
 if(inc.problem)parts.push({v:PULL.asked*inc.problem,why:'the village set out to learn it'});
 parts.sort((a,b)=>b.v-a.v);
 let value=PULL.base+parts.reduce((n,p)=>n+p.v,0);if(stuff.length&&!got.length)value*=PULL.bare;if(armed&&!c.war&&!inc.loss&&!inc.problem)value*=PULL.calm;
 return{value,why:parts[0]?.why??'someone had time to try'};
}
export const isAsked=(g:Game,team:number,id:string)=>team===0&&!!g.state.methods?.problems.includes(id)&&!!methodDef(id);
