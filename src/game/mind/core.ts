/** Society mind, pure core (principles 1, 6, 7). One goal-driven mind for EVERY society: the player's Auto work, rival tribes, daughter halls,
 * arrivals. Its top aim is to be the foremost people in its KNOWN world. Four steps, all pure functions of measured facts:
 *  1. STANDING  own prestige components against each known society's observed components -> rank and the widest gap.
 *  2. GOALS     a fixed ladder (survive, secure, grow, produce, advance, reach, dominate), each with a measured 0..1 satisfaction, an urgency
 *               curve and a seeded temperament weight; lower goals gate higher ones (a hungry people builds no wonders).
 *  3. PROJECTS  each goal proposes concrete works with a measured target and progress; a short agenda is committed with hysteresis
 *               (the hold / switch-margin idea of societyDecisions.DECISION_RULES).
 *  4. EXPLAIN   mindReport: the aim, the committed projects with progress, and one-line reasons.
 * No Game import, no Math.random, no clock: the runtime (mind/runtime.ts) measures `MindFacts` from what the society itself owns or has
 * observed and carries the agenda out through the commands the game already has. Nothing here creates goods, people or knowledge. */
import {clamp01,hash32,makeRng} from '../rulerCore';
import {PRESTIGE_COMPONENTS,PRESTIGE_SCORE_RULES,type PrestigeComponent,type PrestigeView} from '../prestigeScore';

export const GOALS=['survive','secure','grow','produce','advance','reach','dominate'] as const;
export type Goal=typeof GOALS[number];
export const GOAL_NAMES:Record<Goal,string>={survive:'Survive',secure:'Secure the town',grow:'Grow the people',produce:'Produce more',advance:'Advance the craft',reach:'Reach outward',dominate:'Stand above rivals'};
export const MIND_RULES={version:1,reviewSeconds:20,agendaSize:3,minHoldSeconds:120,switchMargin:.14,incumbentBonus:.08,jitter:.03,
 /** a lower goal under `floor` shuts the goals above it; at `clear` it stops holding them back */
 gates:{survive:{floor:.35,clear:.7},secure:{floor:.1,clear:.6},grow:{floor:.15,clear:.5},produce:{floor:.15,clear:.5}} as Partial<Record<Goal,{floor:number;clear:number}>>,
 /** food reserve (share of a game year) that counts as fed */fedYearShare:.5,/** armed share of adults that counts as guarded */guardShare:.2,
 /** how much being behind the leader on a linked component sharpens a goal */standingPull:.6} as const;

/** Fixed per (seed, society), 0.2..0.8 each: no society is a pure anything, and two societies in one world differ. */
export type Temperament={boldness:number;caution:number;industry:number;curiosity:number;pride:number};
export function mindTemperament(seed:number,team:number):Temperament{
 const a=makeRng(hash32('temperament',seed,team)),boldness=.2+.6*a(),caution=.2+.6*a(); // the same two draws as strategicDirector.temperament
 const b=makeRng(hash32('mind-temperament',seed,team));
 return{boldness,caution,industry:.2+.6*b(),curiosity:.2+.6*b(),pride:.2+.6*b()};
}
export function goalWeights(t:Temperament):Record<Goal,number>{
 // the ladder: at an equal unmet share a lower goal presses harder than a higher one; temperament shifts each by up to a quarter either way
 const m=(x:number)=>.75+.5*(x-.2)/.6;
 return{survive:1.6,secure:1.2*m(t.caution),grow:1*m(t.industry),produce:1*m(t.industry),advance:.8*m(t.curiosity),reach:.6*m(t.pride),dominate:.5*m(t.boldness)};
}
/** One-word character from the strongest trait, for the report. */
export function temperamentName(t:Temperament):string{
 const rows:[string,number][]=[['bold',t.boldness],['careful',t.caution],['industrious',t.industry],['curious',t.curiosity],['proud',t.pride]];
 return rows.sort((x,y)=>y[1]-x[1])[0][0];
}

/* ---------- 1. standing ---------- */
export type Rival={id:number;name?:string;view:PrestigeView};
export type Gap={component:PrestigeComponent;own:number;theirs:number;gap:number;leader:number};
export type Standing={rank:number;of:number;known:number;leader:number|null;ownTotal:number;gaps:Gap[];/** per component, 0..1: how far behind the best known society this one is, as a share of the component's cap */behind:Partial<Record<PrestigeComponent,number>>};
/** Rank among the societies this one knows, on the components it can actually compare (observed on their side). A society known only by name
 * counts as known but cannot be ranked against. */
export function standing(own:PrestigeView,rivals:readonly Rival[]):Standing{
 const ownPts=(c:PrestigeComponent)=>own.components.find(r=>r.component===c)?.points??0;
 const gaps:Gap[]=[],behind:Standing['behind']={};let ahead=0,ranked=0,leader:number|null=null,leadBy=0;
 for(const r of rivals){
  let mine=0,theirs=0,shared=0;
  for(const row of r.view.components){if(row.points===null||!row.available)continue;shared++;const o=ownPts(row.component);mine+=o;theirs+=row.points;
   const g=row.points-o,cap=PRESTIGE_SCORE_RULES.components[row.component].cap;
   if(g>0){behind[row.component]=Math.max(behind[row.component]??0,clamp01(g/cap));
    const old=gaps.find(x=>x.component===row.component);if(!old)gaps.push({component:row.component,own:o,theirs:row.points,gap:g,leader:r.id});else if(g>old.gap){old.gap=g;old.theirs=row.points;old.leader=r.id;}}
  }
  if(!shared)continue;ranked++;
  if(theirs>mine){ahead++;if(theirs-mine>leadBy){leadBy=theirs-mine;leader=r.id;}}
 }
 gaps.sort((a,b)=>b.gap-a.gap||PRESTIGE_COMPONENTS.indexOf(a.component)-PRESTIGE_COMPONENTS.indexOf(b.component));
 return{rank:1+ahead,of:1+ranked,known:rivals.length,leader,ownTotal:own.total??own.knownSubtotal,gaps,behind};
}

/* ---------- 2. goals ---------- */
/** Everything the goal ladder reads. Every number is the society's own (stores, people, buildings) or something it has observed. */
export type MindFacts={
 time:number;yearSeconds:number;pop:number;adults:number;
 /** seconds of ready food at the present eating rate */foodSeconds:number;/** 0..1: a lit place to warm up and fuel for it */warmth:number;beds:number;
 /** 0..1 closed share of the planned wall ring (0 when none is planned) */ringClosed:number;armed:number;towers:number;/** 0..1 measured danger: open wars, hosts on the march, wealth seen by others */threat:number;
 /** plots of field laid / plots the people need for a year's eating (hands permitting) */fieldArea:number;fieldNeed:number;/** distinct kinds of finished workplace */workplaces:number;age:number;
 /** own prestige, component points / cap */own:Partial<Record<PrestigeComponent,number>>;halls:number;subjects:number;
};
export type GoalState={goal:Goal;satisfaction:number;gate:number;urgency:number;why:string};
const pct=(x:number)=>`${Math.round(clamp01(x)*100)}%`;
/** Measured satisfaction per goal, with the single weakest cause named (principle 7: one named cause at a time). */
export function satisfaction(f:MindFacts):Record<Goal,{value:number;why:string}>{
 const R=MIND_RULES,own=(c:PrestigeComponent)=>clamp01(f.own[c]??0);
 const fed=clamp01(f.foodSeconds/Math.max(1,f.yearSeconds*R.fedYearShare)),housed=f.pop>0?clamp01(f.beds/f.pop):1,warm=clamp01(f.warmth);
 const worst=([['food',fed],['warmth',warm],['shelter',housed]] as [string,number][]).sort((a,b)=>a[1]-b[1])[0];
 const guard=clamp01(f.armed/Math.max(2,f.adults*R.guardShare)),secure=.5*clamp01(f.ringClosed)+.35*guard+.15*clamp01(f.towers);
 const spare=f.beds-f.pop,room=clamp01(spare/Math.max(3,f.pop*.15)),grow=.5*room+.5*own('healthyPopulation');
 const fields=f.fieldNeed>0?clamp01(f.fieldArea/f.fieldNeed):1,shops=clamp01(f.workplaces/(4+2*f.age)),produce=.6*fields+.4*shops;
 const advance=.6*own('demonstratedPractices')+.4*clamp01(f.age/5);
 const reach=.4*own('usefulTrade')+.35*own('civicWorks')+.25*clamp01((f.halls-1)/3);
 const dominate=.6*own('defendedWarAims')+.4*clamp01(f.subjects/2);
 return{
  survive:{value:worst[1],why:worst[0]==='food'?`food for ${Math.round(f.foodSeconds)} s, ${pct(fed)} of a safe reserve`:worst[0]==='warmth'?`warmth at ${pct(warm)}: a hearth and fuel are short`:`${f.beds} beds for ${f.pop} people`},
  secure:{value:secure,why:f.ringClosed<1?`the town wall is ${pct(f.ringClosed)} closed`:guard<1?`${f.armed} armed of ${f.adults} adults`:'walled and guarded'},
  grow:{value:grow,why:spare<=0?`no spare bed: ${f.beds} beds for ${f.pop} people`:`${f.pop} people, ${spare} spare beds`},
  produce:{value:produce,why:fields<1?`fields cover ${pct(fields)} of a year's eating (${fmt(f.fieldArea)} of ${fmt(f.fieldNeed)} plots)`:`${f.workplaces} kinds of workplace`},
  advance:{value:advance,why:`age ${f.age}, methods in use at ${pct(own('demonstratedPractices'))} of renown`},
  reach:{value:reach,why:`${f.halls} hall${f.halls===1?'':'s'}, trade at ${pct(own('usefulTrade'))}, works at ${pct(own('civicWorks'))}`},
  dominate:{value:dominate,why:f.subjects?`${f.subjects} people under terms`:'no rival yields to us'},
 };
}
const fmt=(n:number)=>String(Math.round(n*10)/10);
/** Prestige components each goal can raise: being behind the leader there sharpens the goal. */
export const GOAL_COMPONENTS:Record<Goal,readonly PrestigeComponent[]>={survive:['foodSecurity'],secure:[],grow:['healthyPopulation'],produce:['usableArea','resourcesAndChokepoints'],advance:['demonstratedPractices'],reach:['usefulTrade','civicWorks'],dominate:['defendedWarAims']};
/** Urgency = temperament weight x unmet share (convex for survival) x gate from every lower goal x pull of the standing gap, plus danger for `secure`. */
export function goalStates(f:MindFacts,t:Temperament,s:Standing):GoalState[]{
 const sat=satisfaction(f),w=goalWeights(t),R=MIND_RULES,out:GoalState[]=[];let gate=1,held='';
 for(const goal of GOALS){
  const v=clamp01(sat[goal].value),unmet=1-v,curve=goal==='survive'?Math.sqrt(unmet):unmet;
  const pull=1+R.standingPull*Math.max(0,...GOAL_COMPONENTS[goal].map(c=>s.behind[c]??0));
  const danger=goal==='secure'?1+f.threat:1;
  out.push({goal,satisfaction:v,gate,urgency:w[goal]*curve*gate*pull*danger,why:gate<=0&&held?`waits: ${held}`:sat[goal].why});
  const g=R.gates[goal];
  if(g){const open=clamp01((v-g.floor)/(g.clear-g.floor));if(open<gate){gate=open;if(open<1)held=`${GOAL_NAMES[goal].toLowerCase()} first (${sat[goal].why})`;}}
 }
 return out;
}

/* ---------- 3. projects and the committed agenda ---------- */
export type Cost={wood?:number;stone?:number;food?:number;seeds?:number};
/** A concrete work with a measurable target. `progress` is 0..1 of `target` `unit`s done; `gain` is the expected rise in its goal's satisfaction. */
export type Project={id:string;goal:Goal;title:string;progress:number;target:number;unit:string;cost:Cost;gain:number;feasible:boolean;blocked?:string;reason:string;/** a multi-step work already under way (a wall with sections standing): it is finished before it can be displaced */begun?:boolean;/** carried out by the mind itself (slice 1: wall ring, field blocks) or by the planner that already owns it */acts:boolean};
export type Commitment={id:string;goal:Goal;since:number;score:number};
export type Scored=Project&{score:number};
export function scoreProjects(projects:readonly Project[],goals:readonly GoalState[],seed:number,team:number,time:number):Scored[]{
 const R=MIND_RULES,epoch=Math.floor(time/R.reviewSeconds),u=new Map(goals.map(g=>[g.goal,g.urgency]));
 return projects.map(p=>{
  const noise=(makeRng(hash32('mind',seed,team,epoch,p.id))()-.5)*R.jitter;
  const spend=(p.cost.wood||0)+(p.cost.stone||0)*1.5+(p.cost.food||0)*.5+(p.cost.seeds||0);
  // gain per unit of urgency; a costlier work scores a little lower, a work already under way a little higher (finish what is begun)
  return{...p,score:p.feasible&&p.progress<1&&(u.get(p.goal)??0)>0?Math.max(0,(u.get(p.goal)??0)*(.4+.6*clamp01(p.gain))*(1+.25*p.progress)/(1+spend/400)+noise):0};
 });
}
export type AgendaChange={kind:'start'|'keep'|'finish'|'drop'|'switch';id:string;why:string};
/** Keep a short committed agenda. A commitment is held for `minHoldSeconds`, finishes when its progress reaches 1, is dropped when it is no
 * longer feasible, and is otherwise displaced only by a project that beats it by `switchMargin` after an `incumbentBonus` in its favour. */
export function reviewAgenda(prior:readonly Commitment[],scored:readonly Scored[],time:number):{agenda:Commitment[];changes:AgendaChange[]}{
 const R=MIND_RULES,by=new Map(scored.map(p=>[p.id,p])),changes:AgendaChange[]=[],agenda:Commitment[]=[];
 for(const c of prior){
  const p=by.get(c.id);
  if(!p){changes.push({kind:'drop',id:c.id,why:'no longer proposed'});continue;}
  if(p.progress>=1){changes.push({kind:'finish',id:c.id,why:`${p.title}: done`});continue;}
  if(!p.feasible||p.score<=0){changes.push({kind:'drop',id:c.id,why:p.blocked||'lower needs come first'});continue;}
  agenda.push({...c,score:p.score});
 }
 // a begun multi-step work stays committed until it is done, blocked or shut by a lower goal (its score falls to 0)
 for(const p of scored)if(p.begun&&p.feasible&&p.progress<1&&p.score>0&&!agenda.some(c=>c.id===p.id)){agenda.push({id:p.id,goal:p.goal,since:time,score:p.score});changes.push({kind:'start',id:p.id,why:`${p.title}: begun, so it is finished`});}
 const begun=new Set(scored.filter(p=>p.begun).map(p=>p.id));
 while(agenda.length>R.agendaSize){const drop=agenda.filter(c=>!begun.has(c.id)).sort((a,b)=>a.score-b.score)[0];if(!drop)break;agenda.splice(agenda.indexOf(drop),1);changes.push({kind:'switch',id:drop.id,why:'set aside for a work already begun'});}
 const open=scored.filter(p=>p.feasible&&p.progress<1&&p.score>0&&!agenda.some(c=>c.id===p.id)).sort((a,b)=>b.score-a.score||(a.id<b.id?-1:1));
 for(const p of open){
  if(agenda.length<R.agendaSize){agenda.push({id:p.id,goal:p.goal,since:time,score:p.score});changes.push({kind:'start',id:p.id,why:p.reason});continue;}
  const weakest=agenda.filter(c=>time-c.since>=R.minHoldSeconds&&!begun.has(c.id)).sort((a,b)=>a.score-b.score)[0];
  if(!weakest||p.score<=weakest.score+R.incumbentBonus+R.switchMargin)break;
  agenda.splice(agenda.indexOf(weakest),1,{id:p.id,goal:p.goal,since:time,score:p.score});
  changes.push({kind:'switch',id:p.id,why:`${p.title} now matters more than ${by.get(weakest.id)?.title??weakest.id}`});
 }
 agenda.sort((a,b)=>b.score-a.score||(a.id<b.id?-1:1));
 for(const c of agenda)if(!changes.some(x=>x.id===c.id))changes.push({kind:'keep',id:c.id,why:'committed work held'});
 return{agenda,changes};
}

/* ---------- 4. explain ---------- */
export type MindReport={team:number;/** the work in hand and why now, in one line (ahead.ts) */now?:string;temperament:string;aim:string;standing:string;goals:{goal:Goal;name:string;satisfaction:number;urgency:number;why:string}[];
 projects:{id:string;title:string;progress:number;progressText:string;reason:string;acts:boolean}[];waiting:{title:string;blocked:string}[]};
export function standingLine(s:Standing,nameOf:(id:number)=>string):string{
 if(!s.known)return 'No other people is known yet: explore to learn where we stand';
 if(s.of<=1)return `${s.known} other people${s.known===1?' is':'s are'} known by name only; nothing seen of their town to measure against`;
 const g=s.gaps[0],place=s.rank===1?'Foremost':ordinal(s.rank);
 return `${place} of ${s.of} peoples we can measure`+(g?`${s.rank===1?', though':';'} behind ${nameOf(g.leader)} in ${COMPONENT_NAMES[g.component]}`:'');
}
export const COMPONENT_NAMES:Record<PrestigeComponent,string>={usableArea:'land',resourcesAndChokepoints:'resources',healthyPopulation:'people',foodSecurity:'food reserve',demonstratedPractices:'methods',usefulTrade:'trade',defendedWarAims:'war aims',civicWorks:'civic works'};
const ordinal=(n:number)=>n===2?'Second':n===3?'Third':`${n}th`;
export function progressText(p:Pick<Project,'progress'|'target'|'unit'>):string{
 const done=Math.round(clamp01(p.progress)*p.target*10)/10;
 return p.unit==='%'?`${Math.round(clamp01(p.progress)*100)}%`:`${done} of ${Math.round(p.target*10)/10} ${p.unit}`;
}
export function buildReport(team:number,t:Temperament,s:Standing,goals:readonly GoalState[],scored:readonly Scored[],agenda:readonly Commitment[],nameOf:(id:number)=>string):MindReport{
 const by=new Map(scored.map(p=>[p.id,p])),top=agenda.map(c=>by.get(c.id)).filter((p):p is Scored=>!!p);
 const lead=[...goals].sort((a,b)=>b.urgency-a.urgency)[0],aimGoal=top[0]?.goal??lead?.goal??'survive';
 return{team,temperament:temperamentName(t),aim:`${GOAL_NAMES[aimGoal]}: ${goals.find(g=>g.goal===aimGoal)?.why??''}`,standing:standingLine(s,nameOf),
  goals:goals.map(g=>({goal:g.goal,name:GOAL_NAMES[g.goal],satisfaction:g.satisfaction,urgency:g.urgency,why:g.why})),
  projects:top.map(p=>({id:p.id,title:p.title,progress:clamp01(p.progress),progressText:progressText(p),reason:p.reason,acts:p.acts})),
  waiting:scored.filter(p=>!p.feasible&&p.blocked&&p.progress<1).slice(0,3).map(p=>({title:p.title,blocked:p.blocked!}))};
}
