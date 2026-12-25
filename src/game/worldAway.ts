import type {Game} from './sim';
import {FRAME_SIMULATION_RULES} from './frameSimulation';
import {TEMPORARY,WorldFeed,WorldMirror,type WorldAct,type WorldChange,type WorldPoses} from './worldFeed';
import {encodeGame,openGame} from './persistence';
import {touchRoutes} from './routeWear';
import {tickPrestigeEvidence} from './prestigeGame';
/** The world runs in a worker, on a processor core of its own; the page keeps its Game as a copy that is told what changed and never steps. Everything on the page goes on reading and writing that Game as before: what the
 * player does shows at once, is found by comparing, and is done in the real world a moment later. If the worker fails, the page's copy is a whole world and simply runs on here. */
export const AWAY_RULES=Object.freeze({/** real time between two looks at everything that is not a place */changesMs:320,/** places on their way that the page has not taken yet; more are not sent */ahead:2,/** the most the world may owe */oweSteps:2,/** the worker keeps its own time; without word from the page for so long it stands still */silenceMs:1500});
/** What the page keeps for itself: what is picked, and the building in the hand. */
export const PAGE_KEEPS=['units.selected','wildlife.selected','selBld','placing','placeIssue'] as const;
export type AwayContext={started:boolean;awaitingStart:boolean;testMode:boolean;revealMap:boolean;fieldOnly:boolean;/** a save opens paused; the living world goes on as it was */paused:boolean};
export type ToWorld={t:'open';/** exactly what a save file holds */save:string;context:AwayContext}|{t:'time';seconds:number;taken:number}|{t:'act';n:number;act:WorldAct}|{t:'whole';n:number}|{/** what happened on the page while the world opened over here */t:'catch';change:WorldChange;poses:WorldPoses;paused:boolean};
export type Heard={sfx:[string,({x:number;z:number})?,unknown?][];deliveries:unknown[]};
export type FromWorld={t:'open'}|{t:'poses';n:number;time:number;poses:WorldPoses;stepMs:number;steps:number}|{t:'changes';acted:number;names:[number,number][];change:WorldChange;heard:Heard;findMs:number;/** the ground people walk on, as often as it was laid anew */ground:number}|{t:'whole';n:number}|{t:'failed';message:string};
type Port<Out>={post(m:Out,transfer?:Transferable[]):void};
const CONTEXT=['started','awaitingStart','testMode','revealMap','fieldOnly'] as const;

/** In the worker. */
export class AwayWorld{
 game:Game|null=null;private feed:WorldFeed|null=null;private hands:WorldMirror|null=null;private owed=0;private acted=0;private names:[number,number][]=[];private sent=0;private taken=0;private lookedAt=-1e9;private running=false;private steps=0;private stepMs=0;
 private heard:Heard={sfx:[],deliveries:[]};private port:Port<FromWorld>;private now:()=>number;private later:(f:()=>void)=>void;private wait:(f:()=>void,ms:number)=>void;private word=-1e9;private clock=0;private waiting=false;
 constructor(port:Port<FromWorld>,later:(f:()=>void)=>void,now=()=>performance.now(),wait:(f:()=>void,ms:number)=>void=()=>{}){this.port=port;this.later=later;this.now=now;this.wait=wait;}
 /** Time passes here also while the page is busy with a slow picture. */
 private pass(){const at=this.now(),gone=(at-this.clock)/1000;this.clock=at;if(this.game&&!this.game.state.paused&&at-this.word<AWAY_RULES.silenceMs)this.owed=Math.min(this.owed+Math.max(0,gone),AWAY_RULES.oweSteps*FRAME_SIMULATION_RULES.stepSeconds);}
 receive(m:ToWorld){try{this.take(m);}catch(error){this.fail(error);}}
 private fail(error:unknown){this.game=null;this.port.post({t:'failed',message:error instanceof Error?error.stack??error.message:String(error)});}
 private take(m:ToWorld){
  if(m.t==='open'){
   const g=openGame(JSON.parse(m.save));for(const k of CONTEXT)g[k]=m.context[k];g.state.paused=m.context.paused;if(g.testMode)g.updateVision();
   g.onSfx=(name,at,detail)=>{if(this.heard.sfx.length<200)this.heard.sfx.push([name,at,detail]);};g.onProductionDelivery=d=>{if(this.heard.deliveries.length<200)this.heard.deliveries.push(d);};
   this.game=g;this.feed=new WorldFeed(g,PAGE_KEEPS);this.hands=new WorldMirror(g);this.port.post({t:'open'});return;
  }
  const g=this.game;if(!g)return;
  if(m.t==='catch'){this.hands!.apply(m.change);this.hands!.place(m.poses);g.state.paused=m.paused;g.rebuildWalk();touchRoutes(g);this.look(true);this.places();return;}
  if(m.t==='time'){this.taken=m.taken;this.pass();this.word=m.seconds>0?this.now():-1e9;this.go();return;}
  if(m.t==='act'){
   this.hands!.refresh();const built=g.state.buildings.length,walls=buildingMark(g);this.names.push(...this.hands!.act(m.act));this.acted=m.n;
   if(g.state.buildings.length!==built||buildingMark(g)!==walls)g.rebuildWalk();this.look(false);return;
  }
  if(m.t==='whole'){this.look(true);this.places();this.port.post({t:'whole',n:m.n});}
 }
 private go(){if(this.running)return;this.running=true;const run=()=>{try{
   this.pass();const g=this.game;if(!g||g.state.paused||this.owed+1e-9<FRAME_SIMULATION_RULES.stepSeconds){this.running=false;
    if(g&&!g.state.paused&&!this.waiting&&this.now()-this.word<AWAY_RULES.silenceMs){this.waiting=true;this.wait(()=>{this.waiting=false;this.go();},Math.max(1,(FRAME_SIMULATION_RULES.stepSeconds-this.owed)*1000));}
    if(g&&this.now()-this.lookedAt>=AWAY_RULES.changesMs)this.look(false);return;}
   this.owed-=FRAME_SIMULATION_RULES.stepSeconds;const from=this.now();g.step(FRAME_SIMULATION_RULES.stepSeconds);const ms=this.now()-from;this.stepMs=this.stepMs?this.stepMs+(ms-this.stepMs)*.1:ms;this.steps++;
   if(this.sent-this.taken<AWAY_RULES.ahead)this.places();if(this.now()-this.lookedAt>=AWAY_RULES.changesMs)this.look(false);this.later(run); // the player's acts come in between two steps
  }catch(error){this.running=false;this.fail(error);}};this.later(run);}
 private places(){const p=this.feed!.poses(),g=this.game!;this.port.post({t:'poses',n:++this.sent,time:g.state.time,poses:p,stepMs:this.stepMs,steps:this.steps},[p.people.buffer,p.peopleAt.buffer,p.peopleHas.buffer,p.animals.buffer,p.animalsAt.buffer,p.animalsHas.buffer] as Transferable[]);}
 private look(full:boolean){this.lookedAt=this.now();const from=this.now(),change=this.feed!.changes(full),heard=this.heard;this.heard={sfx:[],deliveries:[]};this.port.post({t:'changes',acted:this.acted,names:this.names,change,heard,findMs:this.now()-from,ground:this.game!.navigationRevision()});this.names=[];}
}
/** Has the ground plan changed? */
const buildingMark=(g:Game)=>{let n=0;for(const b of g.state.buildings)n=(n*31+b.id*7+Math.round(b.x*4)*13+Math.round(b.z*4)*17+(b.build>=1?3:0)+(b.hp>0?5:0))%2147483647;return n;};

/** On the page. */
export class WorldAway{
 readonly game:Game;ready=false;/** The worker is still opening the world, which goes on here until then. */opening=true;failed:string|null=null;/** the pace and the cost over there */stepMs=0;steps=0;findMs=0;
 private feed:WorldFeed;private mirror:WorldMirror;private acts=0;private open:{n:number;keys:Set<string>}[]=[];private touched=false;private taken=0;private temporary=TEMPORARY;private wholes=new Map<number,()=>void>();private asks=0;private ground=-1;
 private post:(m:ToWorld)=>void;private on:{steps?:()=>void;changed?:(what:Set<string>)=>void;heard?:(h:Heard)=>void;failed?:(message:string)=>void};
 constructor(game:Game,post:(m:ToWorld)=>void,on:WorldAway['on']={}){
  this.game=game;this.post=post;this.on=on;this.feed=new WorldFeed(game,PAGE_KEEPS);this.mirror=new WorldMirror(game);
  post({t:'open',save:JSON.stringify(encodeGame(game)),context:{...Object.fromEntries(CONTEXT.map(k=>[k,game[k]])),paused:game.state.paused} as AwayContext});
  this.feed.changes(true);
 }
 /** The world is open over there: it learns what happened here meanwhile, and from now on it runs there. */
 private handOver(){
  const game=this.game;game.finishStep();this.opening=false;this.touched=false;this.post({t:'catch',change:this.feed.changes(true),poses:this.feed.poses(),paused:game.state.paused});Object.defineProperty(game,'id',{value:()=>this.temporary++,configurable:true,writable:true});
 }
 /** Once a picture. */
 beat(seconds:number){if(!this.ready)return;this.send();this.post({t:'time',seconds,taken:this.taken});}
 /** The player did something, or may have: compare before the next picture. */
 touch(){this.touched=true;}
 private send(){
  if(!this.touched||!this.ready)return;this.touched=false;this.mirror.refresh();const keys=new Set<string>(),act=this.feed.act(keys);if(!act)return;const n=++this.acts;this.open.push({n,keys});this.lastAct=[...keys].slice(0,60);this.post({t:'act',n,act});
 }
 receive(m:FromWorld){
  if(this.failed)return;
  if(m.t==='failed'){this.end(m.message);return;}if(m.t==='open'){this.handOver();return;}
  if(m.t==='poses'){if(!this.ready)return;this.taken=m.n;this.stepMs=m.stepMs;this.steps=m.steps;this.mirror.place(m.poses);this.game.state.time=m.time;tickPrestigeEvidence(this.game);/* measured a little at a time and not part of the state */this.on.steps?.();return;}
  if(m.t==='whole'){this.wholes.get(m.n)?.();this.wholes.delete(m.n);return;}
  // What the player has done meanwhile goes out first, or the news would wipe it away.
  this.send();this.open=this.open.filter(o=>o.n>m.acted);const skip=new Set<string>();for(const o of this.open)for(const k of o.keys)skip.add(k);
  this.mirror.refresh();this.mirror.rename(m.names);this.feed.rename(m.names);const what=this.mirror.apply(m.change,skip);this.feed.absorb(m.change,skip);this.findMs=m.findMs;this.ready=true;this.tidy();
  // What the page works out for itself from the world: where one can walk, and the worn paths.
  if(m.ground!==this.ground||this.game.state.walkDirty){this.ground=m.ground;this.game.rebuildWalk();}if(what.has('routeWear'))touchRoutes(this.game);this.on.changed?.(what);if(m.heard.sfx.length||m.heard.deliveries.length)this.on.heard?.(m.heard);
 }
 /** What is picked must still be there. */
 private tidy(){const g=this.game,s=g.state;if(s.selBld&&(s.selBld.hp<=0||!s.buildings.includes(s.selBld)))s.selBld=null;}
 /** Everything, to the last number: before saving, and before the world comes back to the page. */
 settle():Promise<void>{if(!this.ready||this.failed)return this.opening||this.failed?Promise.resolve():new Promise(done=>setTimeout(()=>void this.settle().then(done),30));this.touch();this.send();const n=++this.asks;return new Promise(done=>{this.wholes.set(n,done);this.post({t:'whole',n});});}
 private end(message:string){this.failed=message;this.release();this.on.failed?.(message);}
 /** Places and paths the player's last acts touched; for the diagnosis. */
 lastAct:string[]=[];
 /** The page's Game is an ordinary one again. */
 release(){this.ready=false;delete (this.game as unknown as {id?:unknown}).id;if(this.temporary>TEMPORARY)this.nameTheRest();for(const done of this.wholes.values())done();this.wholes.clear();}
 /** Things made in the last moment, which the world has not named: they get their numbers here. */
 private nameTheRest(){const names=new Map<number,number>(),seen=new Set<object>(),of=(n:number)=>{let r=names.get(n);if(r===undefined)names.set(n,r=this.game.id());return r;};
  const walk=(v:object)=>{if(seen.has(v)||ArrayBuffer.isView(v))return;seen.add(v);const o=v as Record<string,unknown>;for(const k in o){const x=o[k];if(typeof x==='number'){if(x>=TEMPORARY&&Number.isInteger(x))o[k]=of(x);}else if(typeof x==='object'&&x!==null)walk(x);}};walk(this.game.state);}
}
