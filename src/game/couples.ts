/** Women and men, marriage and children. Owner, 2026-12-24: "Can only reproduce with men and women."
 *
 *  Until now nobody was a woman or a man: a child came to a village by the clock, and any two grown people nearby were written down as its parents.
 *  Now a child is born to a woman and a man who are married, both alive, of an age for it, and who can meet. The same for every people, colony and band.
 *  - Founders, settlers and newcomers come mixed: whoever arrives is of the sex their people has fewer of (spawnUnit), so no band is lost by the fall of the dice.
 *    A child is a girl or a boy by chance.
 *  - People marry by themselves: near in age, of one town if they can, never parent, child, brother or sister, and not first cousins while anybody else is there.
 *    The widowed marry again. Peoples who meet at a season camp marry between them (foragers/meetings.ts), and there whom the other people lacks is asked first.
 *  - A band with only women or only men has no children and dies out unless it finds partners: at a camp, or among newcomers.
 *  How often children come is still decided by food, beds and the number of children (sim.attemptBirth); this file decides whether anybody can bear one, and who. */
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {LIFE_YEAR_SECONDS} from './calendarPacing';
import {registerTickHook,registerStateSanitizer} from './extensions';
export const COUPLE_RULES={woman:[16,45] as readonly number[],man:[16,65] as readonly number[],/** years apart a match may be, and how much a year counts against it */apart:18,/** seconds between looks for a match, for each people */every:12,/** seconds a mother rests between children */rest:200,/** when one of the two is away, they meet only if this near; at home, this near or of one town */near:60,town:150,/** matches made in one look */matches:3} as const;
const R=COUPLE_RULES;
const coin=(id:number)=>{let h=Math.imul(id^0x5bd1e995,0x45d9f3b)>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)%2===0;};
/** Woman or man. Somebody from an older save who was never asked has an answer that never changes. */
export const sexOf=(u:Pick<Unit,'id'|'sex'>):'f'|'m'=>u.sex??(coin(u.id)?'f':'m');
export const childSex=(id:number):'f'|'m'=>coin(id)?'f':'m';
/** Years of life; somebody born here counts from childhood (as in skills.ts). */
export const yearsOf=(u:Pick<Unit,'ageT'|'parents'>)=>u.ageT/LIFE_YEAR_SECONDS+(u.parents?14:0);
const grown=(g:Game,u:Unit)=>u.maturesAt===undefined||u.maturesAt<=g.state.time;
const person=(u:Unit)=>u.hp>0&&!u.prisoner&&u.team!==3;
/** Whom a people has fewer of among the grown: what the next arrival is. */
export function scarcerSex(units:readonly Unit[],team:number,id:number):'f'|'m'{let f=0,m=0;for(const u of units)if(u.team===team&&u.hp>0&&u.maturesAt===undefined){if(sexOf(u)==='f')f++;else m++;}return f===m?childSex(id):f<m?'f':'m';}
const fertile=(g:Game,u:Unit)=>{if(!person(u)||!grown(g,u))return false;const y=yearsOf(u),[a,b]=sexOf(u)==='f'?R.woman:R.man;return y>=a&&y<=b;};
/** 2: parent, child, brother, sister. 1: first cousins. 0: no near kin. */
export function kinship(a:Unit,b:Unit,byId:ReadonlyMap<number,Unit>):0|1|2{
 const p=a.parents??[],q=b.parents??[];if(p.includes(b.id)||q.includes(a.id)||p.some(x=>q.includes(x)))return 2;
 const up=(l:readonly number[])=>l.flatMap(x=>byId.get(x)?.parents??[]),g1=up(p),g2=up(q);return g1.some(x=>g2.includes(x)||q.includes(x))||g2.some(x=>p.includes(x))?1:0;
}
const away=(u:Unit)=>!!(u.expedition||u.scout||u.visit||u.envoy||u.foundingJourney||u.tributeJourney||u.trade||u.boat||u.societyMissionId||u.seasonCampId!==undefined);
/** Do these two live side by side, or are both of them on the same journey? */
export const canMeet=(a:Unit,b:Unit)=>{const d=Math.hypot(a.x-b.x,a.z-b.z);return d<=R.near||!away(a)&&!away(b)&&(d<=R.town||a.homeHall!==undefined&&a.homeHall===b.homeHall);};
/** A party that is to live elsewhere: husbands and wives go together, and there is a woman and a man in it whenever the people has both. Same order otherwise. */
export function goTogether(list:readonly Unit[],n:number=list.length):Unit[]{
 const out:Unit[]=[],left=[...list],take=(u:Unit|undefined)=>{if(u&&out.length<n){out.push(u);left.splice(left.indexOf(u),1);}};
 while(out.length<n&&left.length){const u=left[0];take(u);const mate=u.mate===undefined?undefined:left.find(m=>m.id===u.mate&&m.mate===u.id);if(mate)take(mate);else if(out.length===n-1&&out.every(o=>sexOf(o)===sexOf(out[0])))take(left.find(o=>sexOf(o)!==sexOf(out[0])));}
 return out;
}

export function mateOf(u:Unit,byId:ReadonlyMap<number,Unit>):Unit|undefined{const m=u.mate===undefined?undefined:byId.get(u.mate);return m&&m.hp>0&&m.mate===u.id?m:undefined;}
const index=(g:Game)=>new Map(g.state.units.map(u=>[u.id,u]));
/** Unmarried and widowed people of one people pair off. */
export function makeMatches(g:Game,team:number,most:number=R.matches):number{
 const byId=index(g),free=g.state.units.filter(u=>u.team===team&&fertile(g,u)&&u.type!=='leader'&&!mateOf(u,byId)),women=free.filter(u=>sexOf(u)==='f'),men=free.filter(u=>sexOf(u)==='m');if(!women.length||!men.length)return 0;let made=0;
 for(const kin of [0,1] as const){ // cousins only when there is nobody else
  if(kin===1&&made)break;
  for(const w of women.sort((a,b)=>b.ageT-a.ageT)){
   if(made>=most)return made;if(mateOf(w,byId))continue;let best:Unit|undefined,low=Infinity;
   for(const m of men){if(mateOf(m,byId)||kinship(w,m,byId)>kin||!canMeet(w,m))continue;const years=Math.abs(yearsOf(w)-yearsOf(m)),d=Math.hypot(w.x-m.x,w.z-m.z),town=w.homeHall!==undefined&&m.homeHall!==undefined&&w.homeHall!==m.homeHall;
    const q=years/R.apart+(town?1.5:0)+Math.min(2,d/200)+(m.id%7)*.01;if(q<low){low=q;best=m;}}
   if(best){w.mate=best.id;best.mate=w.id;made++;}
  }}
 return made;
}
/** Husband and wife whom a move has put in two towns: he follows her as soon as he is free. */
export function reunite(g:Game,team:number):void{
 const byId=index(g);for(const w of g.state.units){if(w.team!==team||w.hp<=0||sexOf(w)!=='f'||w.homeHall===undefined||away(w))continue;const m=mateOf(w,byId);
  if(!m||m.team!==team||m.homeHall===undefined||m.homeHall===w.homeHall||away(m)||m.selected||m.jobLock||m.militia||m.type!=='worker'||m.carry>0||!['idle','gather'].includes(m.order)||m.productionProjectId||m.buildOrder||m.husbandryWork||m.tamingWork)continue;
  const h=g.state.buildings.find(b=>b.id===w.homeHall&&b.hp>0);if(!h||!g.workBoard.connected(g,m.x,m.z,h.x,h.z))continue;m.homeHall=h.id;m.node=null;m.target=null;m.order='move';m.tx=h.x+4;m.tz=h.z+4;m.workReason='Moving to live with his wife';g.invalidateRoute(m);return;}
}
/** Married couples of this people who can have a child now: she neither with child nor just past a birth, he alive and near. */
export function couplesReady(g:Game,team:number):{mother:Unit;father:Unit}[]{
 const byId=index(g),young=new Set<number>();for(const u of g.state.units)if(u.hp>0&&u.parents&&u.ageT<R.rest)for(const p of u.parents)young.add(p);
 const out:{mother:Unit;father:Unit}[]=[];for(const w of g.state.units){if(w.team!==team||sexOf(w)!=='f'||!fertile(g,w)||young.has(w.id)||(w.sickUntil??0)>g.state.time)continue;const m=mateOf(w,byId);if(m&&m.team===team&&fertile(g,m)&&canMeet(w,m))out.push({mother:w,father:m});}
 return out;
}
/** Who bears the next child: a woman already with child first, then the couple with fewest children. */
export function nextParents(g:Game,team:number,at?:(u:Unit)=>boolean):{mother:Unit;father:Unit}|null{
 let l=couplesReady(g,team);if(!l.length&&makeMatches(g,team))l=couplesReady(g,team);if(at)l=l.filter(c=>at(c.mother)||at(c.father));if(!l.length)return null;
 const kids=new Map<number,number>();for(const u of g.state.units)if(u.hp>0)for(const p of u.parents??[])kids.set(p,(kids.get(p)??0)+1);
 return l.sort((a,b)=>Number(b.mother.pregnantUntil!==undefined)-Number(a.mother.pregnantUntil!==undefined)||(kids.get(a.mother.id)??0)-(kids.get(b.mother.id)??0)||a.mother.id-b.mother.id)[0];
}
/** The sex a people has nobody of who could have children, while the other is there: without a newcomer it dies out. */
export function lacksSex(g:Game,team:number):'f'|'m'|undefined{let f=0,m=0;for(const u of g.state.units)if(u.team===team&&fertile(g,u)){if(sexOf(u)==='f')f++;else m++;}return f&&!m?'m':m&&!f?'f':undefined;}
/** Why this people has no children, in a few words; nothing when some couple could. */
export function noCouple(g:Game,team:number):string|undefined{
 if(couplesReady(g,team).length)return;const f=g.state.units.filter(u=>u.team===team&&fertile(g,u)),w=f.filter(u=>sexOf(u)==='f').length,m=f.length-w;
 return !w&&!m?'Nobody here is of an age to have children.':!w?'No woman here can have children. Newcomers, or a match at a season camp, can change that.':!m?'No man here can father children. Newcomers, or a match at a season camp, can change that.':g.state.units.some(u=>u.team===team&&u.mate!==undefined&&fertile(g,u))?'Every couple has a small child or is apart.':'Nobody here is married yet.';
}
/** For a person's card. */
export function familyLine(g:Game,u:Unit):string{
 const byId=index(g),m=mateOf(u,byId),kids=g.state.units.filter(c=>c.hp>0&&c.parents?.includes(u.id)).length,y=Math.floor(yearsOf(u));
 return [grown(g,u)?(sexOf(u)==='f'?'Woman':'Man'):sexOf(u)==='f'?'Girl':'Boy',grown(g,u)?String(y):'',m?`married to ${m.name??'Resident '+m.id}`:u.mate!==undefined?'widowed':'',kids?`${kids} ${kids===1?'child':'children'}`:''].filter(Boolean).join(' · ');
}
const next=new WeakMap<object,number>();
registerTickHook('couples:match',g=>{const t=g.state.time,due=next.get(g.state);if(due!==undefined&&t<due&&due-t<=R.every)return;next.set(g.state,t+R.every);const i=Math.floor(t/R.every),peoples=g.state.tribes.filter(p=>p.alive&&p.id!==3);for(const p of peoples)if((i+p.id)%2===0){makeMatches(g,p.id);if(i%5===0)reunite(g,p.id);}});
/** Older saves: half of each people are women, those written down as parents of a child are its mother and father, and stay together. */
export function settleSexes(s:Pick<GameState,'units'>):void{
 const units=s.units;if(!Array.isArray(units))return;const byId=new Map(units.map(u=>[u.id,u]));
 for(const u of units){if(u.sex!==undefined&&u.sex!=='f'&&u.sex!=='m')delete u.sex;if(u.mate!==undefined&&(!Number.isSafeInteger(u.mate)||u.mate===u.id||u.mate<1))delete u.mate;}
 if(units.every(u=>u.sex))return;
 for(const c of units){const [a,b]=(c.parents??[]).map(p=>byId.get(p));if(!a||!b)continue;if(a.sex&&a.sex===b.sex)continue;if(!a.sex)a.sex=b.sex==='f'?'m':'f';if(!b.sex)b.sex=a.sex==='f'?'m':'f';if(a.team===b.team&&a.mate===undefined&&b.mate===undefined){a.mate=b.id;b.mate=a.id;}}
 for(const u of [...units].sort((a,b)=>a.id-b.id))if(!u.sex)u.sex=u.maturesAt!==undefined?childSex(u.id):scarcerSex(units.filter(x=>x.sex),u.team,u.id);
}
registerStateSanitizer('couples:sexes',settleSexes);
