/** Pursuits, runtime. Turns what a society knows into options, commits to one, and carries it out with real hands through the game's own orders: gatherers, bridges, scouts,
 * trade offers, envoys, hosts. Everything about others comes from what our own people have seen. No goods, sight or knowledge are created here. */
import type {Game} from '../sim';
import type {ResourceNode,Unit} from '../types';
import {isRivalTeam} from '../factions';
import {isStoneCamp} from '../stoneStages';
import {isDependent,reserveSeconds} from '../settlement';
import {availableToPlanner} from '../workCommitments';
import {knownSettlementSite} from '../barter';
import {rivalKnowsFn} from '../rivalDevelopment';
import {findCrossing} from '../crossings';
import {BUILDINGS} from '../constants';
import {societyRelation,nudgeSocietyRelation} from '../societyRelations';
import {agreementsOf,remember} from '../societyRuntime';
import {dominations} from '../domination';
import {activeCampaign,assessInvasion} from '../rivalInvasion';
import {beginRivalVisit} from '../rivalTrade';
import {observedPartnerStock,proposeTradeOffer,tradeSurplus,TRADE_GOODS,TRADE_SELECTABLE_KINDS,tradeKindsFor,type GoodKind} from '../tradeNeeds';
import {dispatchTeamScout} from '../scouting';
import {yearSecondsOf} from '../calendarPacing';
import {clamp01,hash32,makeRng} from '../rulerCore';
import {winOdds,type Self} from './regard';
import type {Leader,StrategyFacts} from './core';
import {beliefAbout} from './neighbours';
import {PURSUIT_RULES as R,WAY_WORDS,chooseWay,scoreWays,wantsOf,type Good,type Option,type Scored,type Want,type Way} from './pursuit';
import {DEEDS_MAX,type Pursuit,type StrategyTeam} from './state';

export const GROUND_METRES=110,DIG_RANGE=420,POST_METRES=150,LODE_METRES=45;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const nodesOf=(g:Game,good:Good):ResourceNode[]=>good==='copper'?g.state.copper:good==='iron'?g.state.iron:g.state.stones;
const nameOf=(g:Game,t:number)=>g.tribe(t)?.name??'another people';
const others=(g:Game,team:number)=>g.state.tribes.filter(t=>t&&t.id!==team&&t.id!==3&&t.alive);
export function tell(g:Game,team:number,t:StrategyTeam,text:string,other?:number){(t.deeds??=[]).push({t:g.state.time,text});if(t.deeds.length>DEEDS_MAX)t.deeds.shift();remember(g,team,'plan',text,other);}
/** Friends and subjects let us dig on their ground. */
export function mayDigThere(g:Game,team:number,holder:number){
 return agreementsOf(g,team).some(a=>a.kind==='pact'&&a.status==='standing'&&(a.a===holder||a.b===holder))||dominations(g).some(d=>d.phase==='active'&&d.overlord===team&&d.subject===holder);
}
export type Lode={x:number;z:number;amount:number;away:number;reach:boolean;holder?:number;leave:boolean};
/** Every deposit our people have seen, with whose ground it lies on as far as we know, nearest first. */
export function knownLodes(g:Game,team:number,good:Good,walker:Unit):Lode[]{
 const knows=rivalKnowsFn(g,team),halls=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['townhall','cornerstone'].includes(b.type)),home=g.campOf(team);
 const theirs=others(g,team).map(t=>({id:t.id,site:knownSettlementSite(g,t.id,team)})).filter((x):x is {id:number;site:NonNullable<typeof x.site>}=>!!x.site);
 const out:Lode[]=[];
 for(const n of nodesOf(g,good)){
  if(n.amount<=0)continue;const away=Math.min(dist(n,home),...halls.map(h=>dist(h,n)));
  if(away>DIG_RANGE||!knows(n.x,n.z))continue;
  const near=theirs.map(t=>({id:t.id,d:dist(t.site,n)})).filter(t=>t.d<GROUND_METRES&&t.d<away).sort((a,b)=>a.d-b.d)[0];
  out.push({x:n.x,z:n.z,amount:n.amount,away,reach:g.workBoard.connected(g,walker.x,walker.z,n.x,n.z),...(near?{holder:near.id}:{}),leave:!!near&&mayDigThere(g,team,near.id)});
 }
 return out.sort((a,b)=>a.away-b.away);
}
/** Likeliest unseen ground: metal lies in hills, and a skyline can be read from afar. What lies there cannot. */
export function likelyGround(g:Game,team:number,good:Good,home:P):P|undefined{
 const N=32,cell=g.world.size/N,half=g.world.size/2,known=new Set(g.state.rivalKnowledge?.find(m=>m.team===team)?.cells??[]);let best:P|undefined,low=Infinity;
 for(let i=0;i<N*N;i++){if(known.has(i))continue;
  const x=(i%N+.5)*cell-half,z=(Math.floor(i/N)+.5)*cell-half,d=Math.hypot(x-home.x,z-home.z);if(d>560)continue;
  const h=g.height(x,z);if(h<=g.waterAt(x,z)+.3)continue;
  const score=d-(good==='stone'?0:4*Math.min(35,Math.max(0,h-6)));if(score<low){low=score;best={x,z};}}
 return best;
}
const held=(g:Game,team:number,good:Good)=>{const t=g.tribe(team);return (t[good]||0)+(good==='copper'?Math.floor((t.items?.copperOre||0)/3):0);};
type Scene={g:Game;team:number;l:Leader;f:StrategyFacts;t:StrategyTeam;self:Self;home:P;walker:Unit;adults:Unit[];year:number};
/** All eight ways, priced from what is believed. A way that cannot be tried stays in the list with the reason. */
export function optionsFor(c:Scene,good:Good):Option[]{
 const {g,team,home,self}=c,lodes=knownLodes(g,team,good,c.walker),open=lodes.find(l=>l.reach&&(l.holder===undefined||l.leave)),cut=lodes.find(l=>!l.reach&&l.holder===undefined),taken=lodes.filter(l=>l.holder!==undefined&&!l.leave);
 const out:Option[]=[],none=(way:Way,blocked:string,why=''):Option=>({way,odds:0,years:0,effort:0,why,blocked});
 out.push(open?{way:'dig',odds:clamp01(.95-open.away/1100),years:.15+open.away/700,effort:.12+open.away/1200,site:{x:open.x,z:open.z},why:`${Math.round(open.away)} m off${open.holder!==undefined?`, by leave of ${nameOf(g,open.holder)}`:''}`}:none('dig','no open ground with it is known'));
 const span=!open&&cut?findCrossing(g,cut,home,team):null;
 out.push(open?none('bridge','it can be reached on foot'):!cut?none('bridge','none is known beyond the water'):!span?none('bridge','no crossing narrow enough is known'):{way:'bridge',odds:.75,years:.5,effort:.3,site:{x:cut.x,z:cut.z},why:`${Math.round(cut.away)} m off, across the water`});
 const ground=likelyGround(g,team,good,home);
 out.push(open?none('search','we already know where it lies'):!ground?none('search','no unseen country is left in reach'):{way:'search',odds:taken.length||cut?.4:.55,years:.55,effort:.12,site:ground,why:'the hills have not been searched'});
 const poach=taken.find(l=>l.reach);
 if(poach){const b=beliefAbout(g,team,poach.holder!,c.f,c.t.regard?.[poach.holder!]);
  out.push({way:'poach',target:poach.holder,site:{x:poach.x,z:poach.z},odds:clamp01(.8-.35*winOdds(b?.strength??3,self.power,.2)),years:.2+poach.away/700,effort:.15+poach.away/1200,resent:.7,trust:Math.max(0,b?.trust??0),allied:!!b?.allied,why:`it lies by ${nameOf(g,poach.holder!)}, ${Math.round(poach.away)} m off`});}
 else out.push(none('poach','none lies on another people\'s ground that we know of'));
 let traded=false,courted=false,war=false;
 const spare=tradeKindsFor(g,TRADE_SELECTABLE_KINDS).some(k=>k!==good&&tradeSurplus(g,team,k)>=TRADE_GOODS[k].lot);
 for(const o of others(g,team)){
  const b=beliefAbout(g,team,o.id,c.f,c.t.regard?.[o.id]);if(!b||!knownSettlementSite(g,o.id,team))continue;
  const seen=observedPartnerStock(g,team,o.id)?.stock[good as GoodKind],holds=taken.find(l=>l.holder===o.id),bond={trust:Math.max(0,b.trust),allied:b.allied};
  if(!b.hostile&&spare){traded=true;out.push({way:'trade',target:o.id,...bond,odds:clamp01((seen!==undefined?(seen>=TRADE_GOODS[good as GoodKind].lot?.75:.06):holds?.35:.15)*(1-.35*b.distance)*(.7+.3*clamp01(b.trust+.5))),years:.35+.4*b.distance,effort:.1,why:seen!==undefined&&seen>=1?`our people saw ${Math.round(seen)} in their stores`:holds?'they sit on it, if they dig it':'they may have some'});}
  if(!b.hostile&&holds&&!b.allied){courted=true;out.push({way:'court',target:o.id,...bond,odds:clamp01(.3+.6*b.trust-.4*b.grievance),years:1.3,effort:.12,site:{x:holds.x,z:holds.z},why:'friends would let us dig'});}
  if(holds||seen!==undefined&&seen>=8){war=true;const odds=winOdds(self.power*1.15,b.strength,b.distance);out.push({way:'take',target:o.id,...bond,odds,years:.7+(odds<.5?1:0),effort:.35+.4*b.distance,resent:1,...(holds?{site:{x:holds.x,z:holds.z}}:{}),why:odds>.6?'they could not stop us':odds>.4?'it could go either way':'they are strong'});}
 }
 if(!traded)out.push(none('trade',spare?'nobody on good terms is known':'we have nothing to spare for it'));if(!courted)out.push(none('court','no friendly people holds any'));if(!war)out.push(none('take','nobody we know of has any'));
 out.push({way:'forgo',odds:1,years:0,effort:0,why:'there are other roads'});
 return out;
}
const who=(g:Game,o:{target?:number})=>o.target===undefined?'':nameOf(g,o.target);
const say=(g:Game,good:Good,o:{way:Way;target?:number})=>WAY_WORDS[o.way](good,who(g,o));
function commit(c:Scene,w:Want,pick:Scored,rows:readonly Scored[],old:Pursuit|undefined,because:string){
 const {g,team,t}=c,now=g.state.time,stock=held(g,team,w.good);
 const rest=rows.filter(r=>r!==pick&&!r.blocked&&r.way!=='forgo').slice(0,2).map(r=>say(g,w.good,r));
 tell(g,team,t,`${because}${old?.good===w.good?'':`wants ${w.good} for ${w.use}; `}chose to ${say(g,w.good,pick)} (${pick.why})${rest.length?`, rather than ${rest.join(' or ')}`:''}`,pick.target);
 if(pick.way==='forgo'){(t.without??={})[w.good]=now+R.forgoYears*c.year;delete t.pursuit;return;}
 t.pursuit={good:w.good,amount:w.amount,use:w.use,since:old?.good===w.good?old.since:now,way:pick.way,...(pick.target!==undefined?{target:pick.target}:{}),...(pick.site?{site:pick.site}:{}),wayAt:now,got:old?.good===w.good?old.got:0,stock,base:0,mark:0,markAt:now,by:now+R.patience[pick.way]*c.year,blocker:''};
 t.pursuit.base=t.pursuit.mark=evidence(c,t.pursuit);
}
const judge=(t:StrategyTeam,way:Way,v:number,ability:number)=>{const m=t.wayLessons??={},was=m[way]??0;m[way]=Math.round((was+.4*(.5+.5*ability)*(v-was))*100)/100;};
/** Sign that the way chosen is getting somewhere: a rising number, whatever the way. */
function evidence(c:Scene,p:Pursuit):number{
 const {g,team}=c;
 if(p.way==='court')return Math.floor(societyRelation(g,team,p.target!).trust*20);
 if(p.way==='take'){const w=activeCampaign(g,team);return w&&w.target===p.target?1+['scouting','demand','declared','marching','siege'].indexOf(w.phase):0;}
 if(p.way==='search')return knownLodes(g,team,p.good,c.walker).length;
 if(p.way==='bridge')return g.state.buildings.some(b=>b.team===team&&b.type==='bridge'&&b.hp>0&&!g.finished(b))?1:0;
 return Math.floor(p.got);
}
/** Has the way done its part, so that the next gap can be faced? */
function opened(c:Scene,p:Pursuit,options:readonly Option[]):string|null{
 const can=(w:Way)=>options.some(o=>o.way===w&&!o.blocked),{g}=c;
 if(p.way==='search'&&p.mark>p.base){if(can('dig')||can('poach')||can('bridge'))return `found ${p.good}${can('dig')?'':can('poach')?`, but on ${who(g,options.find(o=>o.way==='poach')!)} ground`:' beyond the water'}; `;}
 if(p.way==='bridge'&&can('dig'))return `the way to the ${p.good} is open; `;
 if(p.way==='court'&&can('dig'))return `${who(g,p)} gave leave to dig; `;
 if(p.way==='take'&&p.target!==undefined&&(!g.tribe(p.target)?.alive||mayDigThere(g,c.team,p.target)||!options.some(o=>!o.blocked&&o.target===p.target)))return `${who(g,p)} can no longer keep the ${p.good} from us; `;
 return null;
}
const SPENT='the ground there is worked out';
const free=(g:Game,u:Unit)=>availableToPlanner(u)&&!u.studyCrop&&!u.copperStudy&&!u.weaponWork&&!u.farmToolWork&&!u.haulageWork&&!(u.itemCargo&&Object.values(u.itemCargo).some(n=>(n||0)>0));
function dig(c:Scene,p:Pursuit):string{
 const {g,team}=c,site=p.site;if(!site)return 'the place is forgotten';
 const nodes=nodesOf(g,p.good).filter(n=>n.amount>0&&dist(n,site)<LODE_METRES);if(!nodes.length)return SPENT;
 const hauling=(u:Unit)=>u.job===p.good&&['gather','return'].includes(u.order),crew=c.adults.filter(hauling),want=Math.min(4,Math.max(1,Math.floor(c.adults.length/5)));
 // a far lode is worked from a post beside it, not by walking half a day with every load
 const drops=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['townhall','cornerstone','warehouse'].includes(b.type)),near=Math.min(...drops.map(b=>dist(b,site)));
 if(near>POST_METRES&&p.way==='dig'&&g.tribe(team).wood>=BUILDINGS.cornerstone.wood+16&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='cornerstone'&&!g.finished(b))){
  const spot=g.findDryFoundation('cornerstone',site.x,site.z,18,(x,z)=>g.placementValid('cornerstone',x,z,team));if(spot&&g.placeBuilding('cornerstone',spot.x,spot.z,team))tell(g,team,c.t,`raises a post beside the ${p.good}`);
 }
 if(c.f.foodSeconds<240)return crew.length?'':'no one can be spared from the food';
 if(crew.length>=want)return '';
 const hands=c.adults.filter(u=>!hauling(u)&&u.type==='worker'&&free(g,u)&&(c.f.foodSeconds>420||u.job!=='food')).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||dist(a,site)-dist(b,site));
 let sent=0,cut=0;
 for(const u of hands){if(crew.length+sent>=want||sent>=2)break;const n=nodes.filter(n=>g.workBoard.connected(g,u.x,u.z,n.x,n.z)).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(!n){cut++;continue;}
  g.interruptMission(u);u.node=n;u.job=p.good;u.jobLock=false;u.order='gather';u.gatherT=0;u.tx=n.x;u.tz=n.z;u.workReason=p.way==='poach'?`Digging ${p.good} on ${who(g,p)} ground, unasked`:`Sent to dig ${p.good}: it is needed for ${p.use}`;sent++;}
 if(sent)g.workBoard.reset();
 return crew.length+sent?'':cut?'nobody can reach it on foot':'every hand is needed elsewhere';
}
/** Digging on another people's ground is noticed by whoever is near, and resented. */
function trespass(c:Scene,p:Pursuit){
 const {g,team}=c,by=p.target;if(by===undefined||!p.site||mayDigThere(g,team,by))return;
 const thief=g.state.units.find(u=>u.team===team&&u.hp>0&&u.job===p.good&&u.order==='gather'&&dist(u,p.site!)<LODE_METRES);if(!thief)return;
 const witness=g.state.units.find(v=>v.team===by&&v.hp>0&&!v.prisoner&&dist(v,thief)<45);if(!witness)return;
 const first=societyRelation(g,by,team).grievance<.1;
 nudgeSocietyRelation(g,by,team,{grievance:.025,trust:-.03});
 if(first)remember(g,by,'plan',`saw ${nameOf(g,team)} digging ${p.good} on our ground without leave`,team);
 if(first&&by===0)g.banner(`${nameOf(g,team)} are digging ${p.good} near your village without asking.`,7);
}
const REFUSED:Record<string,string>={'no-surplus':'they have none to spare','no-need':'they want nothing we have','low-value':'our goods are worth too little to them','no-land-route':'no road leads there','foe':'they are enemies now','cooldown':'they have just refused','already-trading':'','no-carriers':'nobody was free to carry it','home-short':'too few would be left at home','partner-unknown':'we do not know the way to their hall'};
function bargain(c:Scene,p:Pursuit):string{
 const {g,team}=c,to=p.target!,good=p.good as GoodKind,mine=(g.state.tradeNeeds?.offers??[]).filter(o=>o.from===team&&o.to===to&&o.createdAt>=p.wayAt);
 if(mine.some(o=>['proposed','loading','outbound','returning'].includes(o.phase)))return '';
 const no=mine.filter(o=>o.phase==='declined'&&o.get.kind===good),last=no.at(-1);
 if(no.filter(o=>o.reason==='no-surplus').length>=2)p.by=Math.min(p.by,g.state.time); // told twice that there is none: stop asking
 let why=last?REFUSED[last.reason]??last.reason:'';
 const gives=tradeKindsFor(g,TRADE_SELECTABLE_KINDS).filter(k=>k!==good&&tradeSurplus(g,team,k)>=TRADE_GOODS[k].lot).sort((a,b)=>tradeSurplus(g,team,b)*TRADE_GOODS[b].worth-tradeSurplus(g,team,a)*TRADE_GOODS[a].worth);
 for(const give of gives.slice(0,8)){const r=proposeTradeOffer(g,team,to,give,good,Math.max(TRADE_GOODS[good].lot,p.amount-held(g,team,p.good)));if(r.ok){r.offer.firm=true;return why;}why=REFUSED[r.reason]??why;}
 return why||(gives.length?'they would not deal':'we have nothing to spare for it');
}
function woo(c:Scene,p:Pursuit):string{
 const {g,team}=c,to=p.target!,rel=societyRelation(g,team,to);if(rel.hostile)return 'they count us as enemies';
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.visit))return '';
 if(rel.known&&g.state.time-rel.lastContactSeconds<500)return '';
 const site=knownSettlementSite(g,to,team);if(!site)return 'we do not know the way to their hall';
 const gift=(['wood','stone','food'] as const).find(k=>k!==p.good&&tradeSurplus(g,team,k)>=8);if(!gift)return 'we have no gift to send';
 for(const u of c.adults)if(u.type==='worker'&&!u.militia&&free(g,u)&&beginRivalVisit(g,u,site,gift,8))return '';
 return 'nobody was free to go';
}
function carryOut(c:Scene,p:Pursuit):string{
 const {g,team}=c;
 switch(p.way){
  case 'dig':return dig(c,p);
  case 'poach':{const why=dig(c,p);trespass(c,p);return why;}
  case 'trade':return bargain(c,p);
  case 'court':return woo(c,p);
  case 'search':{const ground=likelyGround(g,team,p.good,c.home);if(!ground)return 'no unseen country is left in reach';p.site=ground;
   if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.scout))return '';return dispatchTeamScout(g,team,300)?'':'nobody could be spared to go';}
  case 'bridge':{if(!p.site)return 'the place is forgotten';if(g.state.buildings.some(b=>b.team===team&&b.type==='bridge'&&b.hp>0&&!g.finished(b)))return '';
   if(!g.canAfford(team,BUILDINGS.bridge))return 'not enough timber for a bridge';const s=findCrossing(g,p.site,c.home,team);return s&&g.placeBuilding('bridge',s.x,s.z,team)?'':'no crossing narrow enough is known';}
  case 'take':{const w=activeCampaign(g,team);if(w)return w.target===p.target?'':'the host is away at another war';const a=assessInvasion(g,team);return a.choice?.target===p.target?'':(a.considered.find(x=>x.target===p.target)?.why??a.blocked??'').toLowerCase();}
  default:return '';
 }
}
/** One review: start, carry on, or change course. */
export function reviewPursuit(g:Game,team:number,l:Leader,f:StrategyFacts,t:StrategyTeam,self:Self){
 if(!isRivalTeam(team)||isStoneCamp(g.state,team)||(t.pursuitAt??0)>g.state.time)return;
 const now=g.state.time,year=yearSecondsOf(g.state);t.pursuitAt=now+R.reviewSeconds;
 const home=g.campOf(team),adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader'&&!u.prisoner&&!isDependent(g,u)),walker=adults.filter(u=>!u.boat).sort((a,b)=>dist(a,home)-dist(b,home))[0];if(!walker||adults.length<4)return;
 const c:Scene={g,team,l,f,t,self,home,walker,adults,year},tribe=g.tribe(team);
 const wants=wantsOf(t.road,{age:f.age,copper:held(g,team,'copper'),iron:held(g,team,'iron'),stone:held(g,team,'stone'),forge:g.hasBld(team,'forge'),tools:!!tribe.copperExperiment}).filter(w=>(t.without?.[w.good]??0)<=now);
 let p=t.pursuit;
 const rng=()=>makeRng(hash32('pursuit',g.state.seed,team,l.id,Math.floor(now))),rank=(w:Want,o=optionsFor(c,w.good))=>scoreWays(w,o,self,t.wayLessons??{},t.tried??[],now,year);
 const choose=(w:Want,because:string,rows=rank(w))=>{const pick=chooseWay(rows,self,rng());if(pick)commit(c,w,pick,rows,t.pursuit,because);};
 if(!p){if(f.foodSeconds<300||!wants.length)return;choose(wants[0],'');p=t.pursuit;if(!p)return;}
 const stock=held(g,team,p.good);if(stock>p.stock)p.got+=stock-p.stock;p.stock=stock;
 if(p.got>=p.amount||stock>=p.amount){judge(t,p.way,1,l.ability);tell(g,team,t,`has the ${p.good} it wanted for ${p.use}, after ${((now-p.since)/year).toFixed(1)} years`,p.target);delete t.pursuit;return;}
 const want:Want=wants.find(w=>w.good===p!.good)??{good:p.good,amount:p.amount,value:.5,use:p.use};
 const mark=evidence(c,p);if(mark>p.mark){p.mark=mark;p.markAt=now;p.by=now+R.patience[p.way]*year;}
 const late=now>=p.by;
 // thinking again is not free: look round at the options twice a year, when the way has done its part, or when it has failed
 if(late||now-p.wayAt>=15&&Math.floor((now-p.wayAt)/(year/12))!==Math.floor((now-p.wayAt-R.reviewSeconds*2)/(year/12))){
  const options=optionsFor(c,p.good),done=opened(c,p,options);
  if(done){judge(t,p.way,.8,l.ability);choose(want,done,rank(want,options));return;}
  if(late){
   const why=p.blocker||'nothing came of it';judge(t,p.way,p.mark>p.base?-.2:-1,l.ability);
   (t.tried??=[]).push({good:p.good,way:p.way,...(p.target!==undefined?{target:p.target}:{}),at:now,why});if(t.tried.length>R.triedMax)t.tried.shift();
   choose(want,`could not ${say(g,p.good,p)}: ${why}; `,rank(want,options));return;
  }
  const rows=rank(want,options),cur=rows.find(r=>r.way===p!.way&&r.target===p!.target);
  if(rows[0]&&!rows[0].blocked&&(rows[0].way!==p.way||rows[0].target!==p.target)&&rows[0].value>(cur&&!cur.blocked?cur.value:-.2)+R.holdBonus&&now-p.wayAt>year*R.patience[p.way]*.4){commit(c,want,rows[0],rows,p,'saw a better way; ');p=t.pursuit;if(!p)return;}
 }
 p.blocker=carryOut(c,p);
 // an emptied place is no failure of the way: look for the next one at once
 if(p.blocker===SPENT){const options=optionsFor(c,p.good);choose(want,`the last ${p.good} there is dug out; `,rank(want,options));}
}
