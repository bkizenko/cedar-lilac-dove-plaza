/** Bigger and taller: one door for every people and every building. It finds the side where a building can grow, says in a few words what stands in the
 *  way and where, and once asked it sees the work through: trees on the new ground are felled first, goods that are short are fetched, then the building
 *  work starts through the ordinary extension, wing or floor jobs. Nothing is refused for goods that can still be brought. */
import type {Game} from './sim';
import type {Building,ResourceNode,Unit} from './types';
import {BUILDINGS} from './constants';
import {expandablePlot,expansionBalance,expansionCost,maximumPlotAxisMultiple,reservedPlot,validPlot} from './plots';
import {extensionPosts,grainExpansionPracticeIssue,planExpansion} from './plotExpansion';
import {MASONRY_RULES,faceOnSite,facingKnown,facingOnSite} from './masonry';
import {TALL,floorWhy} from './tallBuildings';
import {ERA_UPGRADE_RULES,eraQuote,homeStoreys,eraUpgradeIssue,fabricUpgradeLimit,supportsEraUpgrade} from './buildingFabric';
import {houseWallLimits} from './homeFloors';
import {extensionFootprint,type ExtensionSide} from './extensionFootprints';
import {beginEraUpgrade} from './housing';
import {enlargementSpanIssue,queueRaise,raiseBlocked,raiseQuote,storeysOf,STRUCTURE_RULES} from './forces/buildings';
import {assignPlacedConstruction,freeConstructionHands} from './construction';
import {upgradeWorth} from './buildingWorth';
import {yearScaleOf} from './calendarPacing';
import {isDependent} from './settlement';
import {availableToPlanner} from './workCommitments';
export type GrowKind='wider'|'deeper'|'taller';
export const GROW_KINDS:readonly GrowKind[]=['wider','deeper','taller'];
export const GROW_RULES=Object.freeze({reviewSeconds:2,/** hands sent for what is missing */hands:2,/** how far they go for it */fetchMetres:160,/** a wish nobody can fulfil is dropped, with the reason */patience:900});
const R=GROW_RULES;
export type GrowRect={x:number;z:number;w:number;d:number};
export type GrowWish={v:1;kind:GrowKind;at:number};
export type GrowOption={kind:GrowKind;/** null: it can be done, or will be once goods and ground are ready */why:string|null;/** what stands in the way, for the ground */blockers:GrowRect[];/** the ground it would take */to:GrowRect|null;
 clear:ResourceNode[];cost:{wood:number;stone:number;seeds?:number};gain:string;run:(()=>boolean)|null};
type Wishing=Building&{growWish?:GrowWish};type Hand=Unit&{fetchFor?:number};
const over=(a:GrowRect,b:GrowRect,m:number)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+m-1e-6&&Math.abs(a.z-b.z)<(a.d+b.d)/2+m-1e-6;
const a=(name:string)=>/^[aeiou]/i.test(name)?`An ${name}`:`A ${name}`;
function nodesIn(g:Game,b:Building,to:GrowRect){const r=Math.max(to.w,to.d)*.38+1.1,near=(n:ResourceNode)=>n.amount>0&&(Math.abs(n.x-to.x)<to.w/2+.6&&Math.abs(n.z-to.z)<to.d/2+.6||Math.hypot(n.x-to.x,n.z-to.z)<r);return b.type==='farm'?[]:[...g.state.trees.filter(near),...g.state.stones.filter(near),...g.state.forage.filter(near)];}
/** Ask a placement question as if these trees and stones were already gone. */
function without<T>(nodes:ResourceNode[],ask:()=>T):T{const had=nodes.map(n=>n.amount);for(const n of nodes)n.amount=0;try{return ask();}finally{nodes.forEach((n,i)=>{n.amount=had[i];});}}
/** The buildings that stand on or hard against the ground asked for, and a short name for the first. */
function inTheWay(g:Game,b:Building,to:GrowRect){
 const list=g.state.buildings.filter(o=>o.id!==b.id&&o.hp>0&&over(to,reservedPlot(o),expandablePlot(b.type)?.25:.5));
 return{rects:list.map(o=>{const r=reservedPlot(o);return{x:r.x,z:r.z,w:r.w,d:r.d};}),name:list.length?(list[0].type==='farm'?'field':BUILDINGS[list[0].type].name.toLowerCase()):null};
}
const plain=(issue:string)=>/water|shore|flood|dry/i.test(issue)?'Water is in the way':/steep|slope|cliff|terrace|rock/i.test(issue)?'The ground is too steep':/walkway|approach/i.test(issue)?'People need room to walk past':/explore/i.test(issue)?'Explore the ground first':/another community|land/i.test(issue)?'That is another people\'s land':/roof would be too wide/i.test(issue)?'Your builders cannot roof that width yet':/map edge/i.test(issue)?'The map ends here':issue;
function outward(g:Game,b:Building,kind:'wider'|'deeper',team:number):GrowOption{
 const axis=kind==='wider'?'w':'d',base=BUILDINGS[b.type],none=(why:string):GrowOption=>({kind,why,blockers:[],to:null,clear:[],cost:{wood:0,stone:0},gain:'',run:null});
 const plot=expandablePlot(b.type);if(!plot&&!supportsEraUpgrade(b.type))return none('This kind of building keeps its size');
 if(b.shape)return none('Paint this field larger instead');
 const tries:{to:GrowRect;issue:()=>string|null;run:()=>boolean;cost:GrowOption['cost']}[]=[];
 if(plot){
  const most=base[axis]*maximumPlotAxisMultiple(b.type);if(b[axis]>=most-1e-6)return none('As big as it gets');
  const practice=grainExpansionPracticeIssue(g,b);if(practice)return none(practice);
  for(const step of b.type==='warehouse'||b.type==='pen'?[base[axis],base[axis]/2]:[base[axis]]){
   const size={w:b.w,d:b.d};size[axis]=Math.min(most,b[axis]+step);if(size[axis]<=b[axis]+1e-6||!validPlot(b.type,size))continue;const grown=size[axis]-b[axis];
   for(const side of b.type==='farm'?[0]:[0,1,-1]){const to={x:b.x+(axis==='w'?side*grown/2:0),z:b.z+(axis==='d'?side*grown/2:0),...size},c=expansionCost(b,size);
    tries.push({to,cost:{wood:(c.wood??0)+(b.type==='farm'?0:extensionPosts(g,b,size)),stone:c.stone??0,...(c.seeds?{seeds:c.seeds}:{})},issue:()=>g.placementIssue(b.type,to.x,to.z,team,size,b.id)??enlargementSpanIssue(g,b,size),run:()=>planExpansion(g,b,axis,team,to)});}
  }
 }else{
  if((b.fabric?.upgrades.length??0)>=fabricUpgradeLimit(b.type)||b[axis]+base[axis]>base[axis]*3+1e-6)return none('As big as it gets');
  const q=ERA_UPGRADE_RULES.extend;
  for(const side of (kind==='wider'?['east','west']:['south','north']) as ExtensionSide[])
   tries.push({to:extensionFootprint(b,side,base[axis]).full,cost:{wood:q.wood,stone:q.stone},issue:()=>eraUpgradeIssue(g,b.id,'extend',side,team),run:()=>beginEraUpgrade(g,b.id,'extend',side,team).accepted});
 }
 // the first free side; else the side with the least in the way, trees last because they can be felled
 let best:{t:(typeof tries)[number];clear:ResourceNode[]}|null=null,worst:{t:(typeof tries)[number];issue:string;way:ReturnType<typeof inTheWay>}|null=null;
 for(const t of tries){const clear=nodesIn(g,b,t.to),issue=without(clear,t.issue);
  if(!issue){if(!best||clear.length<best.clear.length)best={t,clear};if(!clear.length)break;}
  else{const way=inTheWay(g,b,t.to);if(!worst||way.rects.length<worst.way.rects.length)worst={t,issue,way};}}
 const gain=upgradeWorth(b,'extend',yearScaleOf(g.state));
 if(best)return{kind,why:null,blockers:[],to:best.t.to,clear:best.clear,cost:best.t.cost,gain:plot?'':gain,run:best.t.run};
 if(!worst)return none('As big as it gets');
 return{kind,why:worst.way.name?`${a(worst.way.name)} is in the way`:plain(worst.issue),blockers:worst.way.rects.length?worst.way.rects:[worst.t.to],to:worst.t.to,clear:[],cost:worst.t.cost,gain:'',run:null};
}
/** Every refusal says what to do about it. */
function sayUp(issue:string,b:Building):string{
 if(/^Face this house in stone|^Timber frame walls|^Wattle and thatch walls/.test(issue))return b.type==='hut'?'A hut bears no more. Build a house for more floors':'Timber walls bear no more floors. From the Iron Age they can be faced in stone and go higher';
 if(/newer building techniques|newer local building techniques/.test(issue))return b.type==='hut'?'It has its loft already. A house can go higher':'Our builders cannot go higher yet. The next age teaches it';
 if(/upgrade limit|Two paid fabric/.test(issue))return 'It has been rebuilt as often as its walls allow';
 if(/must remain dry/.test(issue))return 'The ground under it is too wet for more weight';
 return issue;
}
/** Timber walls have reached their height: the same button faces them in stone and goes on up. Nobody has to know first that blocks and lime are wanted. */
function stoneFirst(g:Game,b:Building,team:number):GrowOption|null{
 if(b.faced||!g.state.forces||!MASONRY_RULES.faceable.includes(b.type)||!facingKnown(g,team))return null;
 const full=b.type==='house'?homeStoreys(b)>=houseWallLimits.timberFrame:/walls stand at most/.test(raiseBlocked(g,b.id,team)??'');if(!full)return null;
 b.faced=true;const o=upward(g,b,team);delete b.faced;if(o.why!==null)return o;const q=facingOnSite(g,team);
 return{...o,cost:{wood:o.cost.wood+q.wood,stone:o.cost.stone+q.stone},gain:[o.gain,'walls faced in stone first'].filter(Boolean).join(', '),run:()=>faceOnSite(g,team,b)&&growOption(g,b,'taller',team).run?.()===true};
}
function upward(g:Game,b:Building,team:number):GrowOption{
 {const first=stoneFirst(g,b,team);if(first)return first;}
 const none=(why:string):GrowOption=>({kind:'taller',why,blockers:[],to:null,clear:[],cost:{wood:0,stone:0},gain:'',run:null}),scale=yearScaleOf(g.state);
 if(b.type==='hut'&&g.tribe(team).age<1)return none('Reeds and thatch bear no floor. From the Bronze Age a hut can be rebuilt with a loft');
 if(b.type==='hut'||b.type==='house'&&homeStoreys(b)<TALL.houseFloors){const issue=eraUpgradeIssue(g,b.id,'rebuild',undefined,team),q=eraQuote(b,'rebuild',g.tribe(team).age);
  return issue?none(sayUp(issue,b)):{kind:'taller',why:null,blockers:[],to:null,clear:[],cost:{wood:q.wood,stone:q.stone},gain:[upgradeWorth(b,'rebuild',scale),b.type==='hut'?'':floorWhy(homeStoreys(b)+1)].filter(Boolean).join(', '),run:()=>beginEraUpgrade(g,b.id,'rebuild',undefined,team).accepted};}
 if(!(STRUCTURE_RULES.raiseTypes as readonly string[]).includes(b.type))return none('This kind of building stays low');
 const issue=raiseBlocked(g,b.id,team);if(issue)return none(sayUp(issue,b));const q=raiseQuote(b);if(!q)return none('These walls bear no more');
 return{kind:'taller',why:null,blockers:[],to:null,clear:[],cost:{wood:q.materials.wood??0,stone:q.materials.stone??0},gain:[upgradeWorth(b,'raise',scale),floorWhy(storeysOf(b)+1)].filter(Boolean).join(', '),run:()=>queueRaise(g,b.id,undefined,team).accepted};
}
export function growOption(g:Game,b:Building,kind:GrowKind,team=b.team):GrowOption{
 if(b.team!==team||b.hp<=0||!g.finished(b))return{kind,why:'Finish the building first',blockers:[],to:null,clear:[],cost:{wood:0,stone:0},gain:'',run:null};
 // a wall being mended is no reason to refuse: the mending is finished first and the work goes on from there
 if(b.repair&&!b.frameJob&&!b.expansion&&!b.renovation){const mend=b.repair;b.repair=undefined;try{return{...growOption(g,b,kind,team),run:null};}finally{b.repair=mend;}}
 if(b.expansion||b.renovation||b.repair||b.frameJob)return{kind,why:'Finish the work on it first',blockers:[],to:null,clear:[],cost:{wood:0,stone:0},gain:'',run:null};
 return kind==='taller'?upward(g,b,team):outward(g,b,kind,team);
}
/** Kinds of growth this building can ever have; the card shows only these. */
export const growKinds=(g:Game,b:Building):GrowKind[]=>GROW_KINDS.filter(k=>k==='taller'?b.type==='house'||b.type==='hut'||!!g.state.forces&&(STRUCTURE_RULES.raiseTypes as readonly string[]).includes(b.type):expandablePlot(b.type)&&!b.shape||supportsEraUpgrade(b.type));
/** What the stores lack for it now. */
export function growShort(g:Game,o:Pick<GrowOption,'cost'>,team:number){const t=g.tribe(team);return(['wood','stone'] as const).map(k=>({kind:k,amount:Math.max(0,Math.ceil(o.cost[k]-(t[k]||0)))})).filter(n=>n.amount>0);}
/** Ask for a bigger or taller building. Accepted whenever it can be done with work: goods and trees do not refuse it. */
export function orderGrowth(g:Game,id:number,kind:GrowKind,team=0):{accepted:boolean;reason:string;blockers:GrowRect[]}{
 const b=g.state.buildings.find(b=>b.id===id&&b.team===team) as Wishing|undefined;if(!b||!GROW_KINDS.includes(kind))return{accepted:false,reason:'Choose one of your buildings',blockers:[]};
 const o=growOption(g,b,kind,team);if(o.why!==null)return{accepted:false,reason:o.why,blockers:o.blockers};
 if(o.cost.seeds){const ok=o.run!();return{accepted:ok,reason:ok?'Field extended':'Not enough seeds',blockers:[]};}
 if(b.repair){b.growWish={v:1,kind,at:g.state.time};return{accepted:true,reason:growStatus(g,b),blockers:[]};}
 let short=growShort(g,o,team);if(short.length&&!o.clear.length&&borrow(g,b,short))short=[];
 if(!o.clear.length&&!short.length&&o.run!()){delete b.growWish;return{accepted:true,reason:`${kind==='taller'?'One floor higher':'Bigger'}: people go to build it`,blockers:[]};}
 if(b.growWish?.kind!==kind)b.growWish={v:1,kind,at:g.state.time};push(g,b); // asked again it does not begin to wait anew
 return{accepted:true,reason:growStatus(g,b),blockers:[]};
}
const gaveUp=new WeakMap<Building,number>();
/** Auto does not ask again soon for what could not be done; the player may. */
export const lately=(g:Game,b:Building)=>{const at=gaveUp.get(b);return at!==undefined&&g.state.time>=at&&g.state.time-at<R.patience*3;};
export const growthWished=(b:Building)=>!!(b as Wishing).growWish;
export function dropGrowth(g:Game,b:Building){delete (b as Wishing).growWish;release(g,b.id);}
/** One short line on what a wish is waiting for. */
export function growStatus(g:Game,b:Building):string{
 const w=(b as Wishing).growWish;if(!w)return'';if(b.repair&&!b.frameJob)return'It is being mended first. Then people go on with it';const o=growOption(g,b,w.kind,b.team);if(o.why!==null)return o.why;
 if(o.clear.length)return`Clearing the ground: ${o.clear.length} left`;
 const s=growShort(g,o,b.team);return s.length?`Fetching ${s.map(n=>`${n.amount} ${n.kind==='wood'?'logs':'stone'}`).join(' and ')}`:'Starting';
}
/** Goods set aside for another building that nobody has begun go to the one asked for last; that site waits and is supplied again. Only when it is enough. */
function borrow(g:Game,b:Building,short:{kind:'wood'|'stone';amount:number}[]){
 const from=g.state.buildings.filter(o=>o.id!==b.id&&o.team===b.team&&o.hp>0&&o.expansion&&!o.expansion.paid&&o.expansion.reserved),t=g.tribe(b.team);
 if(!short.every(n=>from.reduce((v,o)=>v+o.expansion!.reserved![n.kind],0)>=n.amount))return false;
 for(const n of short){let need=n.amount;for(const o of from){const held=o.expansion!.reserved!,k=Math.min(need,held[n.kind]);held[n.kind]-=k;t[n.kind]+=k;need-=k;}}
 return true;
}
const hands=(g:Game,id:number)=>g.state.units.filter(u=>(u as Hand).fetchFor===id) as Hand[];
function release(g:Game,id:number){for(const u of hands(g,id)){delete u.fetchFor;u.jobLock=false;u.job=null;if(u.order==='gather'&&!u.carry){u.order='idle';u.node=null;}}}
/** `n` hands on this errand; those whose errand is done take the next one first. */
function send(g:Game,b:Building,errands:{node:ResourceNode;n:number}[]){
 const jobOf=(node:ResourceNode)=>node.kind==='stone'?'stone' as const:node.kind==='tree'?'wood' as const:'food' as const,put=(u:Hand,node:ResourceNode)=>{u.fetchFor=b.id;u.jobLock=true;u.job=jobOf(node);u.order='gather';u.node=node;u.target=null;g.invalidateRoute(u);};
 const all=hands(g,b.id).filter(u=>u.hp>0),used=new Set<Hand>();
 for(const e of errands){let have=0;for(const u of all)if(!used.has(u)&&u.job===jobOf(e.node)&&have<e.n){used.add(u);have++;if(u.order==='idle'||u.order==='hold'||u.order==='gather'&&!u.carry&&!(u.node&&'amount' in u.node&&u.node.amount>0))put(u,e.node);}
  for(const u of all)if(!used.has(u)&&!u.carry&&have<e.n){used.add(u);have++;put(u,e.node);}
  if(have<e.n)for(const u of newHands(g,b,e.node).slice(0,e.n-have)){used.add(u);put(u,e.node);}}
}
function newHands(g:Game,b:Building,node:ResourceNode){
 const free=(b.team===0?freeConstructionHands(g):g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner&&['idle','gather'].includes(u.order)&&availableToPlanner(u))) as Hand[];
 return free.filter(u=>u.fetchFor===undefined&&!u.carry&&(u.job!=='food'||u.order==='idle'||u.order==='hold')&&g.workBoard.connected(g,u.x,u.z,node.x,node.z)).sort((p,q)=>Math.hypot(p.x-node.x,p.z-node.z)-Math.hypot(q.x-node.x,q.z-node.z)||p.id-q.id);
}
function fetch(g:Game,b:Building,short:{kind:'wood'|'stone';amount:number}[]){
 // enough in hand is enough: no need to fill the whole load for six stones
 for(const n of short){const loaded=hands(g,b.id).filter(u=>u.job===n.kind&&u.carry>0);if(loaded.reduce((v,u)=>v+u.carry,0)>=n.amount)for(const u of loaded)if(u.order==='gather'){u.order='return';u.node=null;}}
 const list=short.map(n=>source(g,b,n.kind)).filter(n=>!!n) as ResourceNode[];if(list.length)send(g,b,list.map(node=>({node,n:list.length>1?1:R.hands})));}
/** Nearest standing timber or stone they know of. */
function source(g:Game,b:Building,kind:'wood'|'stone'){let best:ResourceNode|null=null,d:number=R.fetchMetres;for(const n of kind==='wood'?g.state.trees:g.state.stones){if(n.amount<=0)continue;const e=Math.hypot(n.x-b.x,n.z-b.z);if(e<d&&(b.team!==0||g.exploredAt(n.x,n.z))){d=e;best=n;}}return best;}
function push(g:Game,b:Wishing){
 const w=b.growWish!;if(b.expansion||b.renovation||b.repair||b.frameJob)return;
 const o=growOption(g,b,w.kind,b.team);
 if(o.why!==null||g.state.time-w.at>R.patience){gaveUp.set(b,g.state.time);dropGrowth(g,b);if(b.team===0)g.banner(o.why??`The ${BUILDINGS[b.type].name.toLowerCase()} could not be made bigger: goods never came`,5);return;}
 if(o.clear.length){send(g,b,o.clear.slice(0,R.hands).map(node=>({node,n:1})));return;}
 let short=growShort(g,o,b.team);if(short.length&&borrow(g,b,short))short=[];
 if(!short.length){release(g,b.id);delete b.growWish;if(!o.run!())b.growWish=w;else if(b.team===0)g.banner(`${BUILDINGS[b.type].name}: goods are ready, building begins`,3);return;}
 fetch(g,b,short);
}
/** Goods still wanted for an extension that has begun: people bring them even with Auto off. */
function feed(g:Game,b:Building){const due=expansionBalance(b),kinds=(['wood','stone'] as const).map(kind=>({kind,amount:Math.ceil((due[kind]??0)-g.tribe(b.team)[kind])})).filter(n=>n.amount>0);if(!kinds.length){if(hands(g,b.id).length)release(g,b.id);return;}fetch(g,b,kinds);}
const due=new WeakMap<Game['state'],number>();
export function tickGrowth(g:Game){
 const at=due.get(g.state)??0;if(at>g.state.time&&at<=g.state.time+R.reviewSeconds)return;due.set(g.state,g.state.time+R.reviewSeconds);
 for(const b of g.state.buildings as Wishing[]){if(b.hp<=0)continue;if(b.growWish)push(g,b);else if(b.team===0&&b.expansion&&!b.expansion.paid&&!b.planPaused&&b.type!=='farm')feed(g,b);
  if(b.team===0&&b.expansion&&!b.planPaused&&!g.state.units.some(u=>u.hp>0&&u.team===0&&(u.buildOrder===b.id||u.order==='build'&&u.node===b||u.constructionQueue?.sites.includes(b.id)))){const e=expansionBalance(b);if(b.expansion.paid||!e.wood&&!e.stone)assignPlacedConstruction(g,b);} // an extension everyone has left, as in older games with Auto off
 }
 for(const u of g.state.units as Hand[])if(u.fetchFor!==undefined){const b=g.state.buildings.find(b=>b.id===u.fetchFor) as Wishing|undefined;if(!b||b.hp<=0||!b.growWish&&!(b.expansion&&!b.expansion.paid)){delete u.fetchFor;u.jobLock=false;u.job=null;if(u.order==='gather'&&!u.carry){u.order='idle';u.node=null;}}}
}
/** Saves: a wish that makes no sense is forgotten, nothing else is touched. */
export function sanitizeGrowth(s:Game['state']){
 for(const b of s.buildings as Wishing[]){const w=b?.growWish as GrowWish|undefined;if(w!==undefined&&!(w&&w.v===1&&GROW_KINDS.includes(w.kind)&&Number.isFinite(w.at)))delete b.growWish;}
 for(const u of s.units as Hand[])if(u?.fetchFor!==undefined&&!Number.isSafeInteger(u.fetchFor))delete u.fetchFor;
}
