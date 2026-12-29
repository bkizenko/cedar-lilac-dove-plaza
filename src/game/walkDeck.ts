/** ON BOARD, IN PERSON. The player walks the deck of a ship while she sails, takes the helm and steers, gives the word to the guns, throws the grapnels, goes below, comes aboard and steps ashore.
 *  Only the eye and the wish are here: the ship moves, shoots and boards by the rules every ship has (boats.ts, sea/war.ts, navalFleet.ts). */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import type {RoomPlan} from './roomPlan';
import {belowOf,belowPlan} from './ships/below';
import {boatCrew,canRowRiverboat,commandRiverboat,type Riverboat} from './boats';
import {boatClass} from './boatClasses';
import {deckRise,helmOf} from './ships/decks';
import {elbow,deckWalk,nearestPlank,planks} from './ships/stations';
import {inHand} from './sea/helm';
import {armsOf,crews,foes,giveFire,takenInHand} from './sea/war';
import {beginBoarding,boardingIssue} from './navalFleet';
import {ensureNaval} from './navalPorts';
import {planTemplate} from './ships/sections';
import {OUTLINE_DECK_MASTS} from './ships/deckWalk';
import {FIRST_PERSON_RULES} from './firstPerson';
export type Deck={id:number;/** place on the deck: out to the side, and toward the bow */side:number;along:number;facing:number;helm:boolean;/** where the bow is to point, and whether she is to make way */head:number;way:boolean;told:number};
export type DeckSeen={what:'helm'|'letgo'|'below'|'ashore'|'grapnel';word:string}|null;
const LAND=8;
export const shipOf=(g:Game,u:Unit):Riverboat|undefined=>u.boat?.phase==='aboard'?g.state.boats?.find(b=>b.id===u.boat!.id&&b.hp>0):undefined;
const half=(b:Riverboat,along=0)=>{const c=boatClass(b),l=c.length*.39,t=Math.min(1,Math.abs(along)/(c.length*.5));/* she narrows to both ends */return{w:Math.max(.15,c.beam*.33*Math.sqrt(1-t*t)),l};};
export function stepOn(g:Game,u:Unit):Deck|null{const b=shipOf(g,u);if(!b)return null;const h=half(b),dx=u.x-b.x,dz=u.z-b.z,s=Math.sin(b.facing),c=Math.cos(b.facing),clamp=(n:number,m:number)=>Math.max(-m,Math.min(m,n));
 const along=u.id===b.captain?helmOf(b).along:clamp(dx*s+dz*c,h.l),side=u.id===b.captain?helmOf(b).side:clamp(dx*c-dz*s,h.w),q=nearestPlank(b,along,side);
 return{id:b.id,side:q?.side??side,along:q?.along??along,facing:b.facing,helm:false,head:b.facing,way:false,told:-9};}
/** Where the feet are in the world. */
export function deckPlace(b:Riverboat,d:Deck){const p=d.helm?undefined:planks(b,d.along,d.side),high=deckRise(b,d.along),rise=d.helm?helmOf(b).rise:p==null?p===null?nearestPlank(b,d.along,d.side)?.rise??high:high:Math.abs(p-high)<.3?high:p,s=Math.sin(b.facing),c=Math.cos(b.facing);return{x:b.x+c*d.side+s*d.along,y:b.y+rise,z:b.z-s*d.side+c*d.along};}
/** Is there anything below the deck to go down into? A canoe has none. */
export const hasBelow=(b:Riverboat)=>!!belowOf(b);
function walkOutline(b:Riverboat,d:Deck,da:number,ds:number){
 const plan=planTemplate(b.planId??''),masts=plan?.art?OUTLINE_DECK_MASTS[plan.art]:undefined,scale=plan?.scale??1;
 const steps=masts?Math.max(1,Math.ceil(Math.hypot(da,ds)/.11)):1;
 const move=(alongStep:number,sideStep:number)=>{
  const {l}=half(b,d.along),along=Math.max(-l,Math.min(l,d.along+alongStep));
  const {w}=half(b,along),side=Math.max(-w,Math.min(w,d.side+sideStep));
  if(masts?.some(mast=>{
   const z=mast.along*scale,after=Math.hypot(along-z,side);
   // A crew position can already overlap a mast. Allow steps out of it.
   return after<mast.radius*scale+FIRST_PERSON_RULES.radius&&after<=Math.hypot(d.along-z,d.side);
  }))return false;
  d.along=along;d.side=side;return true;
 };
 for(let i=0;i<steps;i++){
  const a=da/steps,s=ds/steps;
  if(!move(a,s)&&!move(0,s))move(a,0);
 }
}
/** One picture's worth of walking or steering. Returns how far the bow has turned, so that the eye turns with her. */
export function deckStep(g:Game,u:Unit,b:Riverboat,d:Deck,yaw:number,forward:number,strafe:number,run:boolean,t:number):number{
 elbow.boat=d.helm?-1:b.id;elbow.along=d.along;elbow.side=d.side;const turned=b.facing-d.facing;d.facing=b.facing;
 if(d.helm){
  if(b.captain!==u.id){d.helm=false;return turned;}
  const at=helmOf(b);d.side=at.side;d.along=at.along;let hand=inHand.get(b);if(!hand)inHand.set(b,hand={way:0,rudder:0});if(u.order==='move'){u.order='hold';g.invalidateRoute(u);}
  // W and S move the telegraph, and it stays where it is put; A and D hold the rudder over
  if(forward)hand.way=Math.max(-.25,Math.min(1,hand.way+forward*t*.7));if(!forward&&Math.abs(hand.way)<.08)hand.way=0;hand.rudder=Math.max(-1,Math.min(1,strafe));d.way=hand.way!==0;d.head=b.facing;
  return turned;
 }
 const len=Math.hypot(forward,strafe);if(len>0){const pace=(run?3.4:2)*t/len,wx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)*pace,wz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)*pace,s=Math.sin(b.facing),c=Math.cos(b.facing);
  if(nearestPlank(b,0,0)){const n=deckWalk(b,d,wx*s+wz*c,wx*c-wz*s);d.along=n.along;d.side=n.side;}
  else walkOutline(b,d,wx*s+wz*c,wx*c-wz*s);}
 return turned;
}
function commandQuiet(g:Game,b:Riverboat,x:number,z:number){const say=g.banner;g.banner=()=>{};try{return commandRiverboat(g,b.id,x,z,true);}finally{g.banner=say;}}
/** The nearest dry ground, if one can step or wade to it. */
function shore(g:Game,p:{x:number;z:number}){for(let r=1;r<=LAND;r+=.8)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.2)return{x,z};}return null;}
function prey(g:Game,b:Riverboat){const c=crews(g);return (g.state.boats??[]).filter(o=>o.hp>0&&foes(g,b.team,o.team)&&c.has(o.id)&&Math.hypot(o.x-b.x,o.z-b.z)<30).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)).find(o=>!boardingIssue(g,b.id,o.id,b.team));}
/** What E would do here. */
export function deckSeen(g:Game,u:Unit,b:Riverboat,d:Deck):DeckSeen{
 if(prey(g,b)&&(d.helm||Math.abs(d.side)>boatClass(b).beam*.2||!hasBelow(b)))return{what:'grapnel',word:'Throw the grapnels'};if(d.helm)return{what:'letgo',word:'Let go of the helm'};
 const at=helmOf(b);if(Math.abs(d.along-at.along)<1.5&&Math.abs(d.side-at.side)<1.5&&canRowRiverboat(g,u))return{what:'helm',word:'Take the helm'};
 // at the rail one steps ashore; anywhere else on deck there is a hatch near
 const rail=Math.abs(d.side)>boatClass(b).beam*.24||!hasBelow(b);if(rail&&shore(g,deckPlace(b,d)))return{what:'ashore',word:'Step ashore'};
 return hasBelow(b)?{what:'below',word:'Go below'}:null;
}
export function takeHelm(g:Game,u:Unit,b:Riverboat,d:Deck){const old=g.state.units.find(o=>o.id===b.captain);if(old&&old!==u){old.order='hold';g.invalidateRoute(old);}g.interruptMission(u);b.captain=u.id;delete b.war;delete b.exploration;u.x=b.x;u.z=b.z;u.y=b.y;u.facing=b.facing;u.order='hold';d.helm=true;d.head=b.facing;d.way=false;takenInHand.add(b);}
/** The helm goes to somebody else aboard, and the ship to her own wits again. */
/** What the telegraph stands at: 1 full ahead, 0 stop, below nought astern. */
export const helmWay=(b:Riverboat)=>inHand.get(b)?.way??0;
export function letGo(g:Game,u:Unit,b:Riverboat|undefined,d:Deck){d.helm=false;if(!b)return;inHand.delete(b);takenInHand.delete(b);if(b.captain!==u.id)return;const next=boatCrew(g,b.id).find(o=>o!==u&&o.boat?.phase==='aboard'&&o.team===b.team&&canRowRiverboat(g,o));u.order='hold';g.invalidateRoute(u);if(next){b.captain=next.id;next.x=b.x;next.z=b.z;next.y=b.y;next.facing=b.facing;next.order='hold';g.invalidateRoute(next);}}
export function grapple(g:Game,b:Riverboat):boolean{const o=prey(g,b);if(!o)return false;ensureNaval(g);return beginBoarding(g,b.id,o.id,b.team).accepted;}
export const fire=(g:Game,b:Riverboat)=>armsOf(b)?giveFire(g,b):false;
export const canFire=(b:Riverboat)=>!!armsOf(b);
export function goAshore(g:Game,u:Unit,b:Riverboat,d:Deck):boolean{const p=shore(g,deckPlace(b,d));if(!p)return false;letGo(g,u,b,d);if(b.captain===u.id)delete b.captain;u.boat=undefined;u.haulage=undefined;u.x=p.x;u.z=p.z;u.y=g.travelHeight(p.x,p.z);u.order='hold';u.node=null;g.invalidateRoute(u);return true;}
/** One of our ships within a step or a wade, with a place free. */
export function shipBeside(g:Game,u:Unit):Riverboat|undefined{if(u.boat||u.carry>0&&false)return undefined;let best:Riverboat|undefined,low=LAND;for(const b of g.state.boats??[]){if(b.hp<=0||b.team!==u.team)continue;const k=Math.hypot(b.x-u.x,b.z-u.z)-boatClass(b).beam*.5;if(k<low&&boatCrew(g,b.id).length<b.capacity){low=k;best=b;}}return best;}
export function goAboard(g:Game,u:Unit,b:Riverboat){g.interruptMission(u);u.boat={id:b.id,phase:'aboard'};u.haulage='canoe';u.order='hold';u.node=null;u.target=null;u.vx=u.vz=0;u.x=b.x;u.z=b.z;u.y=b.y;if(b.captain===undefined&&canRowRiverboat(g,u))b.captain=u.id;g.invalidateRoute(u);}
/** Below: each class of ship is another place (ships/below.ts). */
export const holdPlan=(g:Game,b:Riverboat):RoomPlan=>belowPlan(g,b)!;
/** The room below wants a house to belong to. */
export const asHouse=(b:Riverboat)=>({id:-b.id,team:b.team,type:'warehouse',x:b.x,z:b.z,w:6,d:6,hp:b.hp} as unknown as Building);
