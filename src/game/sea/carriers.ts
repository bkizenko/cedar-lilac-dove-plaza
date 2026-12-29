/** Aircraft carriers. A flat deck, a few planes, light guns. The planes are those of the airfields (air/): they start from the deck, look for ships and people of the enemy, and come home to the deck wherever it has sailed.
 *  In a village they are real planes and real fuel from the stores. A carrier that is sunk leaves its planes without a home. */
import type {Game} from '../sim';
import type {Riverboat} from '../boats';
import {AIRCRAFT,type AirKind} from '../air/rules';
import {craftOf,flying,hurtCraft,type Craft} from '../air/state';
import {DECK_RUN,launchCraft} from '../air/work';
export const CARRIER={/** planes on deck, how many are up at once, seconds between two starts */planes:6,up:4,every:4,/** an enemy ship this near sends them up */sees:230,/** ships shoot at planes this near, and take so much from them each second */flak:46,bite:5} as const;
const R=CARRIER,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const isCarrier=(b:{planId?:string})=>b.planId==='carrier';
type Deck={left:number;next:number};const decks=new WeakMap<Riverboat,Deck>();
/** Seconds of ground a plane needs before the next may start. */
const deckOf=(b:Riverboat):Deck=>{let d=decks.get(b);if(!d)decks.set(b,d={left:R.planes,next:0});return d;};
const homed=(g:Game,b:Riverboat)=>craftOf(g,b.team).filter(c=>c.ship===b.id);
const goods=(g:Game,team:number)=>(g.tribe(team)?.items??{}) as Record<string,number>;
/** Called with every step of the war at sea. `manned`: ships with a crew. */
export function tickCarriers(g:Game,manned:readonly Riverboat[],dt:number,sees:(b:Riverboat,o:Riverboat)=>boolean){
 const now=g.state.time;
 for(const b of manned){
  if(!isCarrier(b))continue;const foe=manned.filter(o=>o.team!==b.team&&o.hp>0&&sees(b,o)&&dist(o,b)<R.sees).sort((p,q)=>dist(p,b)-dist(q,b))[0],mine=homed(g,b),d=deckOf(b);
  for(const c of mine){c.home={x:b.x,z:b.z};if(!foe&&!c.mark){c.station={x:b.x,z:b.z};}else if(foe&&!c.mark?.given)c.station={x:foe.x,z:foe.z};
   // home for more shot, or because there is nobody left to fight: from astern, one after the other
   if(!c.deck&&flying(c)&&(c.homeward||!foe&&!c.mark&&now-(c.upAt??now)>25)&&!mine.some(o=>o.deck&&o.deck.phase!=='run'))c.deck={ship:b.id,phase:'astern',at:0,v:0,since:now};
   if(c.deck?.phase==='stow'&&now-c.deck.since>DECK_RUN.stow)land(g,b,c);}
  if(!foe||mine.length>=R.up||now<d.next||mine.some(c=>c.deck))continue;const age=g.tribe(b.team)?.age??0,bombs=mine.filter(c=>AIRCRAFT[c.kind].bombs).length<=mine.filter(c=>AIRCRAFT[c.kind].guns).length,kind:AirKind=age>=9?'jet':age>=8?bombs?'biplaneBomber':'fighter':bombs?'biplaneBomber':'biplane';
  if(g.fieldOnly){if(d.left<=0)continue;}else{const it=goods(g,b.team);if((it.aeroplane??0)<1||(it.motorFuel??0)<1)continue;it.aeroplane--;it.motorFuel--;}
  const c=launchCraft(g,kind,b.team,{x:b.x,z:b.z},b.facing,{x:b.x,z:b.z});if(!c)continue;d.left--;d.next=now+R.every;c.ship=b.id;c.upAt=now;c.free=true;c.speed=0;c.deck={ship:b.id,phase:'run',at:DECK_RUN.from,v:0,since:now};c.x=b.x+Math.sin(b.facing)*DECK_RUN.from;c.z=b.z+Math.cos(b.facing)*DECK_RUN.from;c.y=b.y+DECK_RUN.top;c.station={x:foe.x,z:foe.z};g.onSfx('engine',b);
 }
 // a deck nobody mans any more: who has landed there is below, and does not stand on it for ever
 if(g.state.air)g.state.air.list=g.state.air.list.filter(c=>!(c.deck?.phase==='stow'&&now-c.deck.since>R.every*3));
 // no deck to come home to: an airfield of theirs, or the sea
 for(const c of craftOf(g)){if(c.ship===undefined||g.state.boats?.some(b=>b.id===c.ship&&b.hp>0))continue;delete c.ship;const f=g.state.buildings.find(b=>b.team===c.team&&b.type==='airfield'&&b.hp>0&&g.finished(b));if(f){c.home={x:f.x,z:f.z};c.station={x:f.x,z:f.z};}else c.adrift=now+45;}
 for(const c of craftOf(g))if(c.adrift!==undefined&&now>=c.adrift)hurtCraft(g,c,1e6);
 // guns of the ships look up as well
 for(const b of manned){if((g.tribe(b.team)?.age??0)<7&&!g.fieldOnly||!/destroyer|battleship|carrier|Frigate|Cruiser/.test(b.planId??''))continue;const c=craftOf(g).filter(c=>flying(c)&&g.isFoe(b.team,c.team)&&dist(c,b)<R.flak).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(c)hurtCraft(g,c,R.bite*dt*(b.planId==='beamFrigate'?3:b.planId==='destroyer'?1.6:1));}
}
function land(g:Game,b:Riverboat,c:Craft){if(!g.state.air)return;g.state.air.list=g.state.air.list.filter(o=>o!==c);deckOf(b).left++;if(!g.fieldOnly){const t=g.tribe(b.team),it=(t.items??={}) as Record<string,number>;it.aeroplane=(it.aeroplane??0)+1;}}
