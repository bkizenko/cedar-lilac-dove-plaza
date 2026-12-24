/** Where a people could go for food this season: a river with the run in it, a herd, a stand that is ripe. Every people reads the same land by the same rule,
 *  and only the land it knows. What is taken is gone for everyone: runs, plants and herds are single stocks. */
import type {Game} from '../sim';
import type {ResourceNode} from '../types';
import type {CampKind,FishRun,KeptGround,SeasonCamp} from './state';
import {yearOf} from './state';
import {calendar,reserveSeconds} from '../settlement';
import {riverDistance} from '../ecology';
import {yearSecondsOf} from '../calendarPacing';
import {faunaStatus} from '../population';
import {faunaSpec} from '../fauna';
import {CARCASS_MEAT} from '../hunting';
import {rivalKnows} from '../rivalDevelopment';
import {societyRelation} from '../societyRelations';

export const GROUNDS={/** nobody camps this near a dangerous beast */beasts:38,/** nearer than this is a day's work from home */near:46,/** as far as a camp goes */far:230,/** size of one ground */spread:26,/** least food worth walking for */least:24,herd:3,/** as near another people's home as this, the ground is theirs */theirs:85,
 /** years of coming back before others call a place theirs, and years away before it is anybody's */own:3,lost:2,/** trust that makes a guest */guest:.35,run:{/** a stretch of fresh water */water:20,/** one stretch in this many has a run */oneIn:2,/** run against the fish that live there all year */size:1.6,/** a run never dies out altogether */least:.12}} as const;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);

const riverNodes=new WeakMap<object,Map<number,boolean>>();
function hasRun(g:Game,n:ResourceNode){let m=riverNodes.get(g.world);if(!m)riverNodes.set(g.world,m=new Map());let v=m.get(n.id);if(v===undefined)m.set(n.id,v=(Math.imul(n.id^g.state.seed,0x45d9f3b)>>>0)%GROUNDS.run.oneIn===0&&riverDistance(g,n.x,n.z)<GROUNDS.run.water);return v;}
/** Fish of the autumn run still to come past here. What got upstream last year decides how many come back. */
export function runAt(g:Game,n:ResourceNode):FishRun|null{
 const s=g.state.foragers;if(!s||n.kind!=='fish'||calendar(g).phase!==2||!hasRun(g,n))return null;const year=yearOf(g.state),old=s.runs[n.id];if(old?.year===year)return old;
 let strength=1;if(old){const passed=old.size>0?old.left/old.size:1;strength=Math.max(GROUNDS.run.least,Math.min(1,old.strength*(.35+passed)));/* years left alone */strength=Math.min(1,strength+.3*(year-old.year-1));}
 const size=(n.maxAmt||8)*GROUNDS.run.size*strength;return s.runs[n.id]={year,strength,size,left:size};
}
/** The run people expect at the end of summer, so that they can be at the river when it comes. */
const LATE_SUMMER=.42;
export function expectedRun(g:Game,n:ResourceNode){if(calendar(g).phase===2)return runAt(g,n)?.left??0;if(calendar(g).phase!==1||(g.state.time%yearSecondsOf(g.state))/yearSecondsOf(g.state)<LATE_SUMMER||!hasRun(g,n))return 0;
 const old=g.state.foragers?.runs[n.id];return (n.maxAmt||8)*GROUNDS.run.size*(old?Math.max(GROUNDS.run.least,Math.min(1,old.strength*(.35+(old.size>0?old.left/old.size:1)))):1);}
export function takeRun(g:Game,n:ResourceNode,want:number){const r=runAt(g,n);if(!r)return 0;const got=Math.min(Math.max(0,want),r.left);r.left-=got;return got;}

/** A bear, a rhinoceros, lions: beasts that go for people who come near. */
export const fierce=(species:string)=>faunaSpec(species)?.temper==='aggressive';
/** The nearest of them, if it is close enough to matter here. */
export function beastNear(g:Game,p:P,metres:number){let best:Game['state']['wildlife'][number]|undefined,bd=metres;for(const c of g.state.wildlife)if(c.hp>0&&(fierce(c.species)||c.species==='boar'&&!!c.huntDefense&&c.huntDefense.expiresAt>g.state.time)){const d=dist(c,p);if(d<bd){bd=d;best=c;}}return best;}
export type Ground={kind:CampKind;x:number;z:number;food:number;distance:number;species?:string;herd?:number[];/** peoples already camped there */with:number[];/** another people whose ground this is */owner?:number};
const knows=(g:Game,team:number,p:P)=>team===0?g.exploredAt(p.x,p.z):rivalKnows(g,team,p.x,p.z);
/** Food of the ground a camp may take without emptying it. */
export const fishThere=(g:Game,n:ResourceNode)=>(runAt(g,n)?.left??0)+Math.max(0,n.amount-(n.maxAmt||8)*.4);
export const plantsThere=(n:ResourceNode)=>Math.max(0,n.amount-1);
export function nodesOf(g:Game,c:{kind:CampKind;x:number;z:number}){return (c.kind==='run'?g.state.fish:g.state.forage).filter(n=>dist(n,c)<=GROUNDS.spread);}
const foeCamp=(g:Game,team:number,p:P)=>g.state.foragers!.camps.some(c=>c.team!==team&&g.isFoe(team,c.team)&&dist(c,p)<GROUNDS.spread*2);
/** Who has kept this food ground for years, if anybody still does. */
export function keeperOf(g:Game,p:P,kind?:CampKind):number|undefined{const y=yearOf(g.state);return g.state.foragers?.kept?.find(k=>(!kind||k.kind===kind)&&k.years>=GROUNDS.own&&y-k.last<=GROUNDS.lost&&g.tribe(k.team)?.alive&&dist(k,p)<GROUNDS.spread*1.3)?.team;}
/** A camp has worked here this year. */
export function rememberGround(g:Game,c:SeasonCamp):KeptGround|undefined{
 const f=g.state.foragers;if(!f||c.kind==='drive')return undefined;const y=yearOf(g.state),kept=f.kept??=[],near=(k:KeptGround)=>k.kind===c.kind&&dist(k,c)<GROUNDS.spread;let k=kept.find(k=>k.team===c.team&&near(k));
 if(k&&k.last===y)return k;if(k&&y-k.last>GROUNDS.lost)k.years=0;if(!k)kept.push(k={team:c.team,kind:c.kind,x:c.x,z:c.z,years:0,last:y});k.years++;k.last=y;if(kept.length>256)kept.splice(0,kept.length-256);return k;
}
/** Another people's own ground: nobody goes there unasked. Friends are welcome. */
export function ownerOf(g:Game,team:number,p:P):number|undefined{for(const t of g.state.tribes)if(t.id!==team&&t.id!==3&&t.alive&&dist(g.campOf(t.id),p)<GROUNDS.theirs&&dist(g.campOf(team),p)>dist(g.campOf(t.id),p))return t.id;return undefined;}
/** The best grounds for this people now, best first. */
export function groundsFor(g:Game,team:number,limit=3):Ground[]{
 const s=g.state.foragers;if(!s)return [];const home=g.campOf(team),phase=calendar(g).phase,out:Ground[]=[];
 const reach=(p:P)=>{const d=dist(p,home);return d>=GROUNDS.near&&d<=GROUNDS.far&&knows(g,team,p);};
 const clusters=(kind:CampKind,nodes:ResourceNode[],worth:(n:ResourceNode)=>number)=>{
  const here=nodes.filter(n=>reach(n)).map(n=>({n,v:worth(n)})).filter(q=>q.v>0);
  for(const {n} of here){let food=0;for(const q of here)if(dist(q.n,n)<=GROUNDS.spread)food+=q.v;if(food>=GROUNDS.least)out.push({kind,x:n.x,z:n.z,food,distance:dist(n,home),with:[]});}
 };
 if(phase<3)clusters('stand',g.state.forage,n=>plantsThere(n));
 if(phase===1||phase===2){const left=phase===2?(1-(g.state.time%yearSecondsOf(g.state))/yearSecondsOf(g.state)-.25)*yearSecondsOf(g.state):1e9;clusters('run',g.state.fish,n=>dist(n,home)/2+25<left&&expectedRun(g,n)>0?expectedRun(g,n)+Math.max(0,n.amount-(n.maxAmt||8)*.4):0);}
 const seen=new Set<number>(),game=g.state.wildlife.filter(c=>c.hp>0&&c.species!=='bird'&&c.species!=='wolf');
 for(const c of game){if(seen.has(c.id)||!reach(c)||fierce(c.species)||c.species==='boar'/* a hurt boar turns on its hunters: work for a few, not for a drive */)continue;
  const herd=game.filter(o=>o.species===c.species&&!seen.has(o.id)&&dist(o,c)<=GROUNDS.spread);if(herd.length<GROUNDS.herd)continue;for(const o of herd)seen.add(o.id);
  // a herd that is few in the land is left to grow
  if(g.state.fauna&&!['thriving','unknown'].includes(faunaStatus(g,c.species)))continue;
  const x=herd.reduce((a,o)=>a+o.x,0)/herd.length,z=herd.reduce((a,o)=>a+o.z,0)/herd.length;
  out.push({kind:'drive',x,z,food:herd.length*CARCASS_MEAT[c.species]*.4,distance:dist({x,z},home),species:c.species,herd:herd.map(o=>o.id),with:[]});}
 for(const q of out)for(const c of s.camps)if(c.team!==team&&dist(c,q)<GROUNDS.spread*2&&!q.with.includes(c.team))q.with.push(c.team);
 const value=(q:Ground)=>Math.min(q.food,240)/(q.distance+90)*(q.with.some(t=>societyRelation(g,team,t).trust>=.2)?1.6:1);
 out.sort((a,b)=>value(b)-value(a));
 const best:Ground[]=[];for(const q of out){if(best.length>=limit)break;if(best.some(b=>dist(b,q)<GROUNDS.spread*1.5&&b.kind===q.kind)||s.camps.some(c=>c.team===team&&dist(c,q)<GROUNDS.spread*1.5)||foeCamp(g,team,q))continue;
  const door=ownerOf(g,team,q),k=door??keeperOf(g,q,q.kind);
  // somebody else's: a friend may come as a guest, the hungry come anyway, and a player is told whose it is
  if(k!==undefined&&k!==team&&societyRelation(g,k,team).trust<(door===undefined?GROUNDS.guest:.5)){if(door!==undefined&&team!==0||team!==0&&reserveSeconds(g,team)>90)continue;q.owner=k;}
  if(beastNear(g,q,GROUNDS.beasts)||!campSpot(g,q,home))continue;best.push(q);}
 return best;
}
/** Dry, open ground beside the food where a fire and racks can stand, reachable on foot from home. */
export function campSpot(g:Game,p:P,home:P):P|null{
 for(const r of [6,10,15,20])for(let i=0;i<12;i++){const a=i*Math.PI/6,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(g.withinWorld(x,z,8)&&g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.3&&g.workBoard.connected(g,home.x,home.z,x,z))return{x,z};}
 return null;
}
export type {SeasonCamp};
