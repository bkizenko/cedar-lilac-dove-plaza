/** ON BOARD, IN PERSON. The player walks the deck of a ship while she sails, takes the helm and steers, gives the word to the guns, throws the grapnels, goes below, comes aboard and steps ashore.
 *  Only the eye and the wish are here: the ship moves, shoots and boards by the rules every ship has (boats.ts, sea/war.ts, navalFleet.ts). */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import type {RoomPlan,Thing} from './roomPlan';
import {boatCrew,canRowRiverboat,commandRiverboat,type Riverboat} from './boats';
import {boatClass} from './boatClasses';
import {deckRise,helmOf} from './ships/decks';
import {inHand} from './sea/helm';
import {armsOf,crews,foes,giveFire,takenInHand} from './sea/war';
import {beginBoarding,boardingIssue} from './navalFleet';
import {ensureNaval} from './navalPorts';
import {planTemplate} from './ships/sections';
export type Deck={id:number;/** place on the deck: out to the side, and toward the bow */side:number;along:number;facing:number;helm:boolean;/** where the bow is to point, and whether she is to make way */head:number;way:boolean;told:number};
export type DeckSeen={what:'helm'|'letgo'|'below'|'ashore'|'grapnel';word:string}|null;
const LAND=8;
export const shipOf=(g:Game,u:Unit):Riverboat|undefined=>u.boat?.phase==='aboard'?g.state.boats?.find(b=>b.id===u.boat!.id&&b.hp>0):undefined;
const half=(b:Riverboat)=>{const c=boatClass(b);return{w:Math.max(.25,c.beam*.36),l:c.length*.39};};
export function stepOn(g:Game,u:Unit):Deck|null{const b=shipOf(g,u);if(!b)return null;const h=half(b),dx=u.x-b.x,dz=u.z-b.z,s=Math.sin(b.facing),c=Math.cos(b.facing),clamp=(n:number,m:number)=>Math.max(-m,Math.min(m,n));
 return{id:b.id,side:clamp(dx*c-dz*s,h.w),along:u.id===b.captain?helmOf(b).along:clamp(dx*s+dz*c,h.l),facing:b.facing,helm:false,head:b.facing,way:false,told:-9};}
/** Where the feet are in the world. */
export function deckPlace(b:Riverboat,d:Deck){const rise=d.helm?helmOf(b).rise:deckRise(b,d.along),s=Math.sin(b.facing),c=Math.cos(b.facing);return{x:b.x+c*d.side+s*d.along,y:b.y+rise,z:b.z-s*d.side+c*d.along};}
/** Is there a hold or a cabin to go down into? Open boats have none. */
export const hasBelow=(b:Riverboat)=>{const c=boatClass(b);return c.beam>=3.6&&c.length>=11;};
/** One picture's worth of walking or steering. Returns how far the bow has turned, so that the eye turns with her. */
export function deckStep(g:Game,u:Unit,b:Riverboat,d:Deck,yaw:number,forward:number,strafe:number,run:boolean,t:number):number{
 const turned=b.facing-d.facing;d.facing=b.facing;const h=half(b);
 if(d.helm){
  if(b.captain!==u.id){d.helm=false;return turned;}
  const at=helmOf(b);d.side=at.side;d.along=at.along;let hand=inHand.get(b);if(!hand)inHand.set(b,hand={way:0,rudder:0});if(u.order==='move'){u.order='hold';g.invalidateRoute(u);}
  // W and S move the telegraph, and it stays where it is put; A and D hold the rudder over
  if(forward)hand.way=Math.max(-.25,Math.min(1,hand.way+forward*t*.7));if(!forward&&Math.abs(hand.way)<.08)hand.way=0;hand.rudder=Math.max(-1,Math.min(1,strafe));d.way=hand.way!==0;d.head=b.facing;
  return turned;
 }
 const len=Math.hypot(forward,strafe);if(len>0){const pace=(run?3.4:2)*t/len,wx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)*pace,wz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)*pace,s=Math.sin(b.facing),c=Math.cos(b.facing);
  d.side=Math.max(-h.w,Math.min(h.w,d.side+wx*c-wz*s));d.along=Math.max(-h.l,Math.min(h.l,d.along+wx*s+wz*c));}
 return turned;
}
function commandQuiet(g:Game,b:Riverboat,x:number,z:number){const say=g.banner;g.banner=()=>{};try{return commandRiverboat(g,b.id,x,z,true);}finally{g.banner=say;}}
/** The nearest dry ground, if one can step or wade to it. */
function shore(g:Game,p:{x:number;z:number}){for(let r=1;r<=LAND;r+=.8)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.2)return{x,z};}return null;}
function prey(g:Game,b:Riverboat){const c=crews(g);return (g.state.boats??[]).filter(o=>o.hp>0&&foes(g,b.team,o.team)&&c.has(o.id)&&Math.hypot(o.x-b.x,o.z-b.z)<30).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)).find(o=>!boardingIssue(g,b.id,o.id,b.team));}
/** What E would do here. */
export function deckSeen(g:Game,u:Unit,b:Riverboat,d:Deck):DeckSeen{
 if(prey(g,b))return{what:'grapnel',word:'Throw the grapnels'};if(d.helm)return{what:'letgo',word:'Let go of the helm'};
 const at=helmOf(b);if(Math.abs(d.along-at.along)<1.8&&canRowRiverboat(g,u))return{what:'helm',word:'Take the helm'};
 if(hasBelow(b)&&Math.abs(d.along)<1.5&&Math.abs(d.side)<1.6)return{what:'below',word:'Go below'};
 return shore(g,deckPlace(b,d))?{what:'ashore',word:'Step ashore'}:null;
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
/** Below: hammocks for the crew that is not on deck, what she carries, the powder and the galley fire; read from the ship as she is. */
export function holdPlan(g:Game,b:Riverboat):RoomPlan{
 const c=boatClass(b),age=g.tribe(b.team)?.age??0,w=Math.max(3.6,Math.min(6.4,c.beam*.95)),d=Math.max(7,Math.min(17,c.length*.62)),X=w/2,Z=d/2,things:Thing[]=[],put=(k:Thing['k'],x:number,z:number,o:Partial<Thing>={})=>{things.push({k,x,z,...o});};
 const crew=boatCrew(g,b.id),guns=!!armsOf(b),it=(g.tribe(b.team)?.items??{}) as Record<string,number>;
 const rows=Math.min(Math.floor((d-4.2)/2.15),Math.ceil(crew.length/4));for(let i=0;i<rows;i++)for(const s of [-1,1])put('bed',s*(X-.62),-Z+1.3+i*2.15);
 const from=-Z+1.3+rows*2.15;for(const s of [-1,1])for(let i=0,z=from;z<Z-2.2;z+=.95,i++)put(i%3===0?'crate':i%3===1?'sack':'jar',s*(X-.62),z);
 put('table',0,-Z+2.6);if(d>10)put('bench',0,-Z+3.6);put('chest',0,-Z+.5);
 const arms=crew.filter(u=>u.type!=='worker'||u.militia).length;put('rack',-X+.42,Z-1.5,{r:1,n:Math.min(8,arms),word:guns?`${Math.floor(it.gunpowder??0)} powder, ${Math.floor(it.shell??0)} shells`:`Arms for ${arms}`});
 if(age>=8)put('lamp',0,0);else for(const z of [-Z+.4,Z*.45])put('candle',X*.38,z);
 return{kind:'cabin',round:false,w,d,h:2.25,age:Math.max(5,age),name:planTemplate(b.planId??'')?.name??'Ship',things,people:crew.filter((u,i)=>u.id!==b.captain&&i%5===1).slice(0,3).map((u,i)=>({id:u.id,x:i===1?-.75:.75,z:-Z+3.4+i*.5,yaw:i===1?1.2:-1.2,does:'sitTalk' as const}))};
}
/** The room below wants a house to belong to. */
export const asHouse=(b:Riverboat)=>({id:-b.id,team:b.team,type:'warehouse',x:b.x,z:b.z,w:6,d:6,hp:b.hp} as unknown as Building);
