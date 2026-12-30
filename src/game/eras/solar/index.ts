/** The Solar Age as linked troubles. Daylight costs nothing and burns nothing, but it wants land, chips and a way to keep the day for the night. Then the limit is the world itself.
 *  Leaving: a ship takes real people, food, tanks and panels out of the stores and off the map. Where they land it is the first day again (colony.ts), and help comes too late.
 *  Holding on: until its loops close a town there needs home. Home can feed it, ask metal of it, or both. The day it needs nothing, it asks to go, and nobody can stop it.
 * Sources and what is a guess: docs/eras/solar.md. All amounts are game units. */
import type {Game} from '../../sim';
import {registerTickHook} from '../../extensions';
import {registerCardNote,registerFame} from '../hooks';
import {registerChoices,type Choice} from '../choices';
import {TRIALS} from './trials';
import {KINDS,solarSystem,whereIs,worldOf} from './system';
import {futureState,pay,peoples,stock} from '../future';
import {liftOff} from '../strikes';
import {daylightNow,running} from '../grid';
import {troublesOf,sailForStars,starShipOf,starsIssue,starsProgress,stepIssue,answerFreedom,coloniesOf,people,runsOut,settle,settleIssue,supply,supplyIssue,worldsPrestige,COLONY,type World} from './colony';

registerFame('solar:kin',(g,team)=>{const points=worldsPrestige(g,team);return points?{id:'later:worlds',points}:null;});
/** A small rocket with eyes. */
export const SATELLITE={rocket:1,motorFuel:4,microchip:2} as const;
const mapIssue=(g:Game)=>!running(g,0,'spaceport').length?'The spaceport has no current':stock(g,0,'rocket')<1||stock(g,0,'motorFuel')<4||stock(g,0,'microchip')<2?'Needs a rocket, 4 motor fuel and 2 chips':null;
const pct=(n:number)=>Math.round(n*100);
registerCardNote('solar:port',(g,b)=>{
 if(b.type!=='spaceport')return null;const out=coloniesOf(g,b.team).slice(0,4).map(c=>{const r=runsOut(c);return `${c.name} on ${worldOf(g.state.seed,c.world).name}: ${people(c)} people, air ${pct(c.loops.air)}%, water ${pct(c.loops.water)}%, soil ${pct(c.loops.soil)}% kept going round${c.free==='kin'?', free and kin':c.free==='broke'?', free of us':r.what&&r.looks<40?`, short of ${r.what} soon`:''}${troublesOf(c).length?`, fighting ${troublesOf(c).map(t=>TRIALS[t].name.toLowerCase()).join(', ')}`:''}`;});
 for(const v of (g.state.future?.voyages??[]).filter(v=>v.team===b.team).slice(0,3))out.push(`${v.home?'A load comes home':v.people?`${v.people} people fly to ${worldOf(g.state.seed,v.world).name}`:`Supplies fly to ${worldOf(g.state.seed,v.world).name}`}: ${Math.max(0,Math.round(v.arrives-g.state.time))}s`);return out.join(' · ')||null;
});
registerCardNote('solar:sun',(g,b)=>b.type==='solarField'?(daylightNow(g)<=0?'Night: no current':null):b.type==='batteryHouse'?`${Math.floor(stock(g,b.team,'battery'))} batteries, ${Math.round(g.state.future?.charge[b.team]??0)} kept`:null);
registerChoices('world',{
 list:(g,b)=>{if(b.type!=='spaceport')return [];const out:Choice[]=[];for(const W of solarSystem(g.state.seed))if(!stepIssue(g,0,W)&&!coloniesOf(g,0).some(c=>c.world===W.id&&!c.free))out.push({answer:`go-${W.id}`,label:`Send people to ${whereIs(W)}: ${KINDS[W.kind].what}`,blocked:settleIssue(g,0,W.id)});
  for(const W of solarSystem(g.state.seed))if(!stepIssue(g,0,W)&&!W.afloat&&g.state.future?.mapped?.[W.id]===undefined)out.push({answer:`map-${W.id}`,label:`Satellite round ${W.name}: see all its ground`,blocked:mapIssue(g)});
  if(!starShipOf(g,0)&&starsProgress(g,0).worlds>=2)out.push({answer:'stars',label:'Send a town to another star',blocked:starsIssue(g,0)});
  for(const c of coloniesOf(g,0).slice(0,8)){if(c.free==='asked'){out.push({answer:`yes-${c.id}`,label:`Let ${c.name} go and stay kin`},{answer:`no-${c.id}`,label:`Refuse ${c.name}`});continue;}if(c.free)continue;
   out.push({answer:`help-${c.id}`,label:`Send supplies to ${c.name}`,blocked:supplyIssue(g,0,c)},c.asked?{answer:`ease-${c.id}`,label:`Ask nothing of ${c.name}`}:{answer:`ask-${c.id}`,label:`Ask metal of ${c.name}`});}return out;},
 run:(g,_b,a)=>{const[what,id]=a.split('-');if(what==='stars')return sailForStars(g,0)?{ok:true,reason:'They are on their way to another star'}:{ok:false,reason:starsIssue(g,0)??'They could not leave'};if(what==='map'){const why=mapIssue(g);if(why)return{ok:false,reason:why};if(!pay(g,0,SATELLITE))return{ok:false,reason:'It could not be paid for'};(futureState(g.state).mapped??={})[id]=g.state.time;liftOff(g,running(g,0,'spaceport')[0],.7);return{ok:true,reason:`A satellite goes round ${worldOf(g.state.seed,id).name}. All its ground is known`};}if(what==='go')return settle(g,0,id as World)?{ok:true,reason:`They are on their way to ${worldOf(g.state.seed,id).name}`}:{ok:false,reason:settleIssue(g,0,id as World)??'They could not leave'};
  const c=coloniesOf(g,0).find(c=>c.id===Number(id));if(!c)return{ok:false,reason:'Nobody is there any more'};
  if(what==='help')return supply(g,0,c)?{ok:true,reason:'Supplies are flying'}:{ok:false,reason:supplyIssue(g,0,c)??'They could not leave'};
  if(what==='ask'||what==='ease'){c.asked=what==='ask'?1:0;return{ok:true,reason:what==='ask'?`${c.name} will send metal. They will not thank us`:`${c.name} keeps what it digs`};}
  return answerFreedom(g,c,what==='yes')?{ok:true,reason:what==='yes'?`${c.name} is free and stays kin`:`${c.name} goes its own way`}:{ok:false,reason:'That is settled'};}});
/** Rivals, and the player's Auto for supplies only: send people when a ship is ready and the wide world is known; help those who run short. */
const at=new WeakMap<Game,number>();
export function planWorlds(g:Game,team:number):boolean{
 for(const c of coloniesOf(g,team))if(!c.free){const r=runsOut(c);if((r.looks<30||c.parts<4)&&supply(g,team,c))return true;}
 if(team===0)return false;if(sailForStars(g,team))return true;const next=solarSystem(g.state.seed).find(w=>!settleIssue(g,team,w.id));return next?!!settle(g,team,next.id):false;
}
/** A ship that stands ready with nobody told stands there for good: Auto never sends people off the world, that is the player's own word. */
const told=new WeakMap<Game['state'],number>();
export function tellShip(g:Game):boolean{
 const ships=Math.floor(stock(g,0,'starship')),ready=ships>0&&solarSystem(g.state.seed).some(w=>!settleIssue(g,0,w.id));if(!ready){if(!ships)told.delete(g.state);return false;}
 if(g.state.time<(told.get(g.state)??-Infinity)+COLONY.shipOut*20&&told.has(g.state))return false;told.set(g.state,g.state.time);
 g.banner('The colony ship is ready. Click the spaceport and choose a world',9);return true;
}
registerTickHook('solar:worlds',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,n=at.get(g)??0;if(now<n&&n-now<=COLONY.shipOut)return;at.set(g,now+COLONY.shipOut);
 tellShip(g);
 for(const t of peoples(g))if(t.age>=9&&(t.id!==0||g.state.autoWorkEnabled===true)&&running(g,t.id,'spaceport').length)planWorlds(g,t.id);
});
