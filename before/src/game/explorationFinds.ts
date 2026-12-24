/** Field notes record sightings only. A player who follows one still needs a worker,
 * a route, and a real stock of the original resource at the destination. */
import type {Game} from './sim';
import type {Unit,ResourceNode} from './types';
import {personName} from './people';
import {unitSightRadius} from './sightRadii';
import {EXPLORATION_RULES} from './explorationParties';
import {explorationLoad,explorationOrderIssue} from './explorationOrders';
import {fishingBank} from './fishing';
import {connectedForUnit} from './waterTravel';
import {gathererOccupants,onGuardDuty} from './guardDuty';
import {hasTaskCommitment} from './workCommitments';
import {peekWorkRuntime} from './workRuntime';
import {reserveSeconds} from './settlement';
import {survivalStatus} from './survivalNeeds';
import {resolveGate} from './extensions';
import {methodForGate} from './methods/legacy';
import {methodNextStep} from './methods/path';
import {methodDef} from './methods/defs';
import {readCounter} from './methods/insight';

const actions={stones:'Search stones',forage:'Gather seeds',copper:'Collect copper',iron:'Send miner',gold:'Mine gold',fish:'Send fisher'} as const;
export type ExplorationFind={
  id:string;time:number;x:number;z:number;title:string;text:string;
  kind:keyof typeof actions;scout:string;site:number;
  /** A request holds no stock or worker. Old field notes have none. */
  queuedAt?:number;
};
type Kind=ExplorationFind['kind'];
export const findAction=(kind:Kind)=>actions[kind];
export const FIELD_NOTES={limit:48,spacing:90,interval:15} as const;
const key=(seed:number,kind:Kind,site:number)=>'find-'+seed+'-'+kind+'-'+site;
const short=(s:unknown,max:number)=>typeof s==='string'&&s.length<=max;
const valid=(g:Game,f:ExplorationFind)=>f&&Object.hasOwn(actions,f.kind)&&Number.isSafeInteger(f.site)&&f.site>=0&&
  f.id===key(g.state.seed,f.kind,f.site)&&Number.isFinite(f.x)&&Number.isFinite(f.z)&&
  Number.isFinite(f.time)&&f.time>=0&&f.time<=g.state.time&&short(f.title,64)&&short(f.scout,52)&&short(f.text,240);
export function explorationFinds(g:Game):readonly ExplorationFind[]{
  const rows=g.state.explorationFinds;
  return Array.isArray(rows)?rows.slice(-FIELD_NOTES.limit).filter(f=>valid(g,f)):[];
}

type Witness={x:number;z:number;radius:number;person:Unit;party?:NonNullable<Game['state']['explorationParties']>[number]};
type Spot={x:number;z:number};
const distance=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
function observers(g:Game){
  const witnesses:Witness[]=[];
  for(const u of g.state.units){
    if(u.team!==0||u.hp<=0||u.prisoner||!(u.order==='explore'||u.scout||u.expedition&&!u.expedition.returning))continue;
    witnesses.push({x:u.x,z:u.z,person:u,radius:unitSightRadius(u)});
  }
  for(const party of g.state.explorationParties??[]){
    const person=party.members.find(u=>u.team===0&&u.hp>0&&!u.prisoner);
    if(party.phase!=='out'||!person)continue;
    const radius=party.mode==='sea'?EXPLORATION_RULES.seaRevealRadius:EXPLORATION_RULES.revealRadius;
    witnesses.push({x:party.x,z:party.z,person,party,radius});
  }
  return witnesses;
}
/** Called on the game's 1 s discovery clock. No scouts = no resource scan.
 * Prefer landmark caches and unfamiliar crops. Cluster repeated sightings by kind. */
export function recordExplorationFind(g:Game){
  // At most one attempt per discovery tick, even after the scout has returned.
  if(Array.isArray(g.state.explorationFinds)&&g.state.explorationFinds.some(f=>f?.queuedAt!==undefined)){
    const pending=explorationFinds(g).filter(f=>isFindQueued(g,f));
    const f=pending.length?pending[Math.floor(g.state.time)%pending.length]:undefined;
    if(f){
      const result=sendToSite(g,f,[]);
      if(!result.queued){
        delete f.queuedAt;
        g.banner(result.ok?result.reason:f.title+' · '+result.reason,5);
      }
    }
  }
  const witnesses=observers(g);
  if(!witnesses.length)return;
  const history=explorationFinds(g),now=g.state.time;
  if(history.length&&now-history[history.length-1].time<FIELD_NOTES.interval)return;
  const home=g.campOf(0);
  let best:ExplorationFind|undefined,source:Witness|undefined,score=-Infinity;
  function consider(kind:Kind,site:number,spot:Spot,value:number,title:string,detail:string){
    const witness=witnesses.find(w=>Math.abs(w.x-spot.x)<=w.radius&&distance(w,spot)<=w.radius);
    if(!witness||!g.exploredAt(spot.x,spot.z)||(!witness.party&&!g.visibleAt(spot.x,spot.z)))return;
    const meters=distance(home,spot);
    if(meters<18)return;
    if(history.some(h=>h.kind===kind&&(h.site===site||(kind!=='stones'&&h.title===title&&distance(h,spot)<FIELD_NOTES.spacing))))return;
    const rank=value+(history.some(h=>h.kind===kind&&h.title===title)?0:20);
    if(rank<=score)return;
    score=rank;source=witness;
    const scout=personName(witness.person).slice(0,52);
    best={id:key(g.state.seed,kind,site),kind,site,time:now,x:spot.x,z:spot.z,title,scout,
      text:scout+' · '+Math.round(meters)+' m from camp. '+detail};
  }
  g.world.megaliths.forEach((spot,i)=>{
    if(!g.looted.has(i))consider('stones',i,spot,100,'Standing stones','A worker can search the stones and carry a find home.');
  });
  for(const n of g.state.forage){
    if(!n.cropCandidate||n.amount<1||n.planted)continue;
    const known=g.tribe(0).cultivated?.includes(n.cropCandidate);
    consider('forage',n.id,n,known?10:65,'Wild '+n.cropCandidate,known?'Gather this patch to replenish seed stores.':'Bring samples home for a cultivation trial in Knowledge.');
  }
  for(const kind of ['copper','iron','fish','gold'] as const){
    for(const n of kind==='gold'?(g.state.lodes??[]).filter(n=>n.kind==='gold'):g.state[kind]){
      if(n.amount<1)continue;
      const title=kind==='fish'?'Fishing ground':kind==='iron'?'Dark iron seam':kind==='gold'?'Native gold deposit':'Copper outcrop';
      const hint=kind==='fish'?'Fish from a reachable bank.':kind==='iron'?'':kind==='gold'?'Mine nuggets to trade after hauling them to stores.':'Bring ore home for a tool trial.';
      consider(kind,n.id,n,kind==='fish'?25:kind==='gold'?80:45,title,Math.floor(n.amount)+' seen.'+(hint?' '+hint:''));
    }
  }
  if(!best)return;
  // New observations may replace old sightings but never silently discard a requested trip.
  const kept=history.slice();
  if(kept.length===FIELD_NOTES.limit){
    const oldest=kept.findIndex(f=>!isFindQueued(g,f));
    if(oldest<0)return;
    kept.splice(oldest,1);
  }
  g.state.explorationFinds=[...kept,best];
  if(source?.party){
    const journal=source.party.journal;
    journal.push(best.title+' · '+best.text);
    if(journal.length>EXPLORATION_RULES.journalLimit)journal.shift();
  }
}

const refuse=(reason:string)=>({ok:false,reason,queued:false});
const waitForWorker=()=>({ok:true,queued:true,reason:'Queued. The next available worker will go automatically.'});
export function isFindQueued(g:Game,f:ExplorationFind){
  return typeof f.queuedAt==='number'&&f.queuedAt>=f.time&&f.queuedAt<=g.state.time;
}
/** A field-note click has no selection. A command targeting a named worker stays strict. */
export function visitFind(g:Game,id:string,selectedUnitIds:readonly number[]=g.selectedUnits().map(u=>u.id)){
  const f=explorationFinds(g).find(h=>h.id===id);
  if(!f)return refuse('That site is no longer on the chart.');
  if(isFindQueued(g,f))return waitForWorker();
  const result=sendToSite(g,f,selectedUnitIds);
  if(result.queued)f.queuedAt=g.state.time;
  return result;
}

// A surface copper sample is legal before smelting. Only staffing a quarry checks
// mine:copper. Iron, unlike native copper, is gated even for a direct gather.
function ironIssue(g:Game){
  const gate=resolveGate(g,0,'mine:iron');
  if(gate===undefined)return g.tribe(0).age<2?'Reach the Iron Age before mining this seam.':null;
  if(!gate)return null;
  const id=methodForGate('mine:iron'),step=id&&methodNextStep(g,0,id);
  if(!step)return gate;
  const lead=step.id===id?'Mining iron requires Iron bloomery':('Iron bloomery needs '+step.name.toLowerCase()+' first');
  if(!step.issue)return lead+'. Start the '+step.name.toLowerCase()+' trial in Ages → Learning through practice.';
  if(/insight|practice/i.test(step.issue)){
    // Show the next concrete practice shortfall, using the same counters as the trial.
    const labels:Record<string,string>={'practice:fireClay':'Fire clay','practice:makeCharcoal':'Make charcoal','practice:smeltCopper':'Smelt copper'};
    for(const e of methodDef(step.id)?.evidence??[]){
      const done=readCounter(g,0,e.counter);
      if(done<e.amount&&labels[e.counter])return lead+'. '+labels[e.counter]+' ('+done+'/'+e.amount+' batches), then check Ages.';
    }
    return lead+'. '+(step.id===id?'Smelt copper':'Make charcoal')+' to gain practice, then check Ages.';
  }
  return lead+'. '+step.issue+'.';
}

type Site={node?:ResourceNode};
function readSite(g:Game,f:ExplorationFind):Site|string{
  if(!valid(g,f)||!g.exploredAt(f.x,f.z))return 'That site is no longer on the chart.';
  const same=(p:Spot)=>p.x===f.x&&p.z===f.z;
  let node:ResourceNode|undefined;
  if(f.kind==='stones'){
    const m=g.world.megaliths[f.site];
    if(!m||!same(m))return 'The stones are no longer here.';
    if(g.looted.has(f.site))return 'These stones have already been searched.';
  }else{
    node=(f.kind==='gold'?g.state.lodes??[]:g.state[f.kind]).find(n=>n.id===f.site&&n.kind===f.kind&&same(n));
    if(!node||!Number.isFinite(node.amount)||node.amount<1)return 'No harvest remains at this site.';
    if(node.kind==='forage'&&(!node.cropCandidate||node.planted))return 'This is no longer a wild seed patch.';
    if(node.kind==='iron'){
      const issue=ironIssue(g);
      if(issue)return issue;
    }
    if(gathererOccupants(g,node)>=2)return 'Both gathering places are occupied.';
  }
  const sent=g.state.units.find(u=>u.hp>0&&u.team===0&&!onGuardDuty(g,u)&&(node?
    u.node===node&&(u.order==='gather'||u.order==='return'):
    u.order==='move'&&u.tx===f.x&&u.tz===f.z));
  return sent?personName(sent)+' is already on this task.':{node};
}

/** A quick admission check for the news feed. No worker search or pathfinding. */
export function findSiteIssue(g:Game,f:ExplorationFind){
  if(isFindQueued(g,f))return 'Waiting for a worker.';
  const site=readSite(g,f);
  return typeof site==='string'?site:null;
}

/** Revalidate every attempt before changing an order. Preserve explicit orders,
 * paid jobs, journeys, designated food workers and all loads. */
function planVisit(g:Game,f:ExplorationFind,selectedUnitIds:readonly number[]){
  const site=readSite(g,f);
  if(typeof site==='string')return refuse(site);
  const {node}=site;
  const selected=new Set(selectedUnitIds);
  const available=(u:Unit)=>{
    if(u.jobLock||u.target||u.foodRole||u.huntOnly||u.constructionQueue?.sites.length||u.packPastureOrder||
       u.tradeReservation||u.tradeCargoPending||u.housingCargo||u.repatriating||u.demobilizing||u.enslavedFrom!==undefined||
       onGuardDuty(g,u)||explorationLoad(u)||explorationOrderIssue(g,u)||u.scoutProvisions||Object.values(u.seedSamples??{}).some(n=>(n??0)>0))return false;
    const owner=peekWorkRuntime(g)?.activeJob(u.id);
    return !owner||owner.kind==='gather:wood';
  };
  const reachable=(u:Unit)=>node?.kind==='fish'?!!fishingBank(g,u,node):connectedForUnit(g,u,f.x,f.z);
  const nearest=(pool:Unit[])=>pool.sort((a,b)=>distance(a,f)-distance(b,f)||a.id-b.id).find(reachable);
  const idle=g.idleWorkers().filter(u=>(!selected.size||selected.has(u.id))&&!u.node&&available(u));
  let worker=nearest(idle);
  if(!worker&&!selected.size){
    // Only ordinary, unlocked resource gathering is interruptible. The standard
    // gather/move command releases tree reservations and resets the previous job.
    const spare=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&u.order==='gather'&&
      u.node&&'kind' in u.node&&['tree','stone','copper','iron','fish','forage'].includes(u.node.kind)&&
      !u.militia&&!u.resting&&!u.recalled&&!u.buildOrder&&u.drill==null&&!u.scout&&!u.expedition&&
      !u.envoy&&!u.trade&&!u.foundingJourney&&!hasTaskCommitment(u)&&available(u));
    const foodLow=spare.length>0&&reserveSeconds(g,0)<180;
    const fuelLow=g.state.survivalVersion===1&&spare.some(u=>u.job==='wood')&&survivalStatus(g).fuelSeconds<180;
    const pool=spare.filter(u=>!(foodLow&&u.job==='food'||fuelLow&&u.job==='wood'));
    worker=nearest(pool);
    if(!worker&&!idle.length&&!pool.length)return waitForWorker();
  }
  if(!worker)return refuse(selected.size&&!idle.length?'That worker has another commitment. Use the field note for automatic assignment.':
    node?.kind==='fish'?'No fishing bank within reach. Try another shore.':'No route to this site. Look for a crossing.');
  return {worker,node};
}

/** Only compute route and staffing for an open note. The command owner repeats the
 * check before committing, including on a retry after loading an old village. */
export function previewFind(g:Game,f:ExplorationFind){
  const look=valid(g,f)&&g.exploredAt(f.x,f.z);
  if(!look)return {look:false,action:null,reason:'That site is no longer on the chart.'};
  if(isFindQueued(g,f))return {look,action:null,reason:'Queued. The next available worker will go automatically.'};
  const plan=planVisit(g,f,[]);
  if('worker' in plan)return {look,action:findAction(f.kind),reason:null};
  if(plan.queued)return {look,action:'Queue task',reason:'Everyone is busy. A worker will go when available.'};
  return {look,action:null,reason:plan.reason};
}

function sendToSite(g:Game,f:ExplorationFind,selectedUnitIds:readonly number[]){
  const plan=planVisit(g,f,selectedUnitIds);
  if(!('worker' in plan))return plan;
  const {worker,node}=plan;
  const prior=g.selectedUnits(),boat=g.selectedBoat,wasSelected=worker.selected;
  try{
    for(const u of prior)u.selected=false;
    worker.selected=true;g.selectedBoat=null;
    if(node)g.issueGather(node);
    else g.issueMove(f.x,f.z);
  }finally{
    worker.selected=wasSelected;
    for(const u of prior)u.selected=true;
    g.selectedBoat=boat;
  }
  if(node?worker.node!==node:worker.order!=='move')return refuse('This worker cannot take the order yet.');
  return {ok:true,queued:false,reason:personName(worker)+' is heading to the '+f.title.toLowerCase()+'.'};
}

/** Direct inspection orders use the same saved queue as discovery notes. */
export function mineInspectedNode(g:Game,kind:'copper'|'iron'|'gold',id:number){
 const node=(kind==='gold'?g.state.lodes??[]:g.state[kind]).find(n=>n.kind===kind&&n.id===id&&n.amount>0&&g.exploredAt(n.x,n.z));
 if(!node)return refuse('Choose an explored ore deposit with material remaining.');
 const existing=explorationFinds(g).find(f=>f.kind===kind&&f.site===id);
 if(existing)return visitFind(g,existing.id,[]);
 const f:ExplorationFind={id:key(g.state.seed,kind,id),kind,site:id,time:g.state.time,x:node.x,z:node.z,title:kind==='copper'?'Copper deposit':kind==='gold'?'Native gold deposit':'Iron seam',scout:'Village survey',text:'Mine and haul this deposit.'};
 const history=[...explorationFinds(g)];if(history.length>=FIELD_NOTES.limit){const oldest=history.findIndex(h=>h.queuedAt===undefined);if(oldest<0)return refuse('Too many queued sites. Let workers finish earlier orders first.');history.splice(oldest,1);}g.state.explorationFinds=[...history,f];
 return visitFind(g,f.id,[]);
}
