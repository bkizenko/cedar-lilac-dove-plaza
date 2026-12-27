/** A home struck again and again is given up: the town packs up and moves to safer ground, further from those who come and higher if it can. A town that is large, or has fought them off, stays.
 *  The same for every people. The player's own does it only when the realm runs itself; otherwise they say what they want, and the hall's "Move town" does it. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {whileLanding} from './autoScope';
import {yearSecondsOf} from './calendarPacing';
import {buildingCost} from './construction';
import {isRivalTeam} from './factions';
import {raidPush,type RaidMemory} from './raidMemory';
import {isDependent} from './settlement';
import {leaveOwnCamp} from './ownCamp';
import {lifeEvent} from './communities';
import {offerOf} from './strategy/land';
import {beginTownMove,townMove,townMoveIssue} from './townMove';
import {registerStateSanitizer,registerTickHook} from './extensions';

export const SAFE_TOWN={every:30,/** how unsafe home must feel */push:.5,/** more people than this do not get up and go */people:60,least:4,/** years before they would move again */years:3,/** metres further from the raiders, or higher up, that make it worth while */further:70,higher:5,nearest:130,farthest:450,/** metres from anybody else's hall */clear:120} as const;
const R=SAFE_TOWN;type P={x:number;z:number};type S=Game['state']&{raidMemory?:RaidMemory;movedAt?:Record<string,number>};
const st=(g:Game)=>g.state as S,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Where those who struck come from, as far as anybody can tell. */
function dangers(g:Game,team:number):P[]{return(st(g).raidMemory?.[team]??[]).filter(s=>s.n>.5).flatMap(s=>s.by===3?g.state.buildings.filter(b=>b.team===3&&b.hp>0).map(b=>({x:b.x,z:b.z})):g.tribe(s.by)?.alive?[g.campOf(s.by)]:[]).filter(Boolean);}
/** Ground worth going to, best first. */
export function saferGround(g:Game,team:number,home:P):P[]{
 const foes=dangers(g,team),far=(p:P)=>foes.length?Math.min(...foes.map(f=>dist(f,p))):0,was=far(home),y=g.height(home.x,home.z);
 const halls=g.state.buildings.filter(b=>b.hp>0&&b.type==='townhall'),knows=team===0?(x:number,z:number)=>g.exploredAt(x,z):()=>true,picks:(P&{d:number;h:number})[]=[];
 const lead=g.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u));if(!lead)return[];
 for(let r=R.nearest;r<=R.farthest;r+=40)for(let k=0;k<16;k++){const a=(k+r/80)/16*6.283,x=home.x+Math.cos(a)*r,z=home.z+Math.sin(a)*r;if(!g.withinWorld(x,z,24)||!knows(x,z)||!g.walkable(x,z)||g.height(x,z)<g.waterAt(x,z)+.6)continue;
  const d=far({x,z})-was,h=g.height(x,z)-y;if(foes.length&&!(d>=R.further||h>=R.higher&&d>=0)||halls.some(b=>dist(b,{x,z})<(b.team===team?R.nearest-10:R.clear)))continue;picks.push({x,z,d,h});}
 const metal=g.tribe(team).age>=2?'iron':'copper',worth=(c:{d:number;h:number}&P)=>Math.min(10,c.d/40)+Math.max(-3,Math.min(6,c.h/3))-dist(c,home)/60;
 return picks.sort((a,b)=>worth(b)-worth(a)).slice(0,24).filter(c=>g.workBoard.connected(g,lead.x,lead.z,c.x,c.z)).map(c=>({c,o:offerOf(g,team,c,home,metal,knows)})).filter(({o})=>o.land+o.wild>=4&&(o.water||g.state.survivalVersion!==1)).map(({c,o})=>({x:c.x,z:c.z,v:worth(c)+Math.min(14,o.land+o.wild)})).sort((a,b)=>b.v-a.v);
}
/** 'asked': the player's people want to go, and wait for a word. */
export function reviewSafety(g:Game,team:number):'moved'|'asked'|null{
 const now=g.state.time,year=yearSecondsOf(g.state),last=st(g).movedAt?.[team];if(raidPush(g,team)<R.push||last!==undefined&&now-last<R.years*year||townMove(g,team))return null;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(halls.length!==1||g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b!==halls[0]&&b.hp>0))return null;
 const hall=halls[0],n=g.popNow(team);if(n>R.people||n<R.least||townMoveIssue(g,hall.id,team))return null;
 // not while they are at the door
 if(g.state.units.some(u=>u.hp>0&&g.isFoe(team,u.team)&&!u.prisoner&&dist(u,hall)<50&&(u.order==='attack'||u.order==='attackmove')))return null;
 const spots=saferGround(g,team,hall);if(!spots.length)return null;
 if(team===0&&!(g.state.fullAutonomy&&g.state.autoWorkEnabled)){(st(g).movedAt??={})[0]=now-(R.years-1)*year;lifeEvent(g,0,'Raid upon raid: people ask to move the town to safer ground',hall.x,hall.z);g.banner('Raid upon raid: people ask to move the town',6);return'asked';}
 const lead=g.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u));if(!lead)return null;
 const t=g.tribe(team),lay=():Building|null=>{for(const p of spots.slice(0,3)){const at=g.findDryFoundation('townhall',p.x,p.z,40,(x,z)=>g.placementValid('townhall',x,z,team)&&g.workBoard.connected(g,lead.x,lead.z,x,z));if(!at)continue;
  // The posts of the old hall go with them: the new one costs them its raising, not its timber.
  const cost=buildingCost('townhall',g,team),wood=t.wood,stone=t.stone,seen=new Set(g.state.buildings.map(b=>b.id));t.wood=Math.max(wood,cost.wood||0);t.stone=Math.max(stone,cost.stone||0);const ok=g.placeBuilding('townhall',at.x,at.z,team,undefined,undefined,false,0,undefined,true),b=g.state.buildings.find(b=>!seen.has(b.id));t.wood=wood;t.stone=stone;if(ok&&b&&!b.plannedCost)return b;if(b)g.state.buildings=g.state.buildings.filter(o=>o!==b);}return null;};
 const site=team===0?lay():whileLanding(g,lay);if(!site)return null;
 const r=beginTownMove(g,hall.id,site,team,true);if(!r.accepted){site.hp=0;return null;}
 (st(g).movedAt??={})[team]=now;lifeEvent(g,team,team===0?'Raid upon raid: the town packs up for safer ground':`${t.name} pack up: the raids drive them to safer ground`,hall.x,hall.z);if(team===0)g.banner('Raid upon raid: the town packs up for safer ground',6);return'moved';
}
const clock=new WeakMap<object,number>();
registerTickHook('safeTown',g=>{const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=R.every)return;clock.set(g.state,g.state.time+R.every);
 // families once sent to camp in the hills (an earlier version) come home
 for(const u of g.state.units as (Unit&{hillFled?:1})[])if(u.hillFled){if(u.camper!==undefined)leaveOwnCamp(g,u.camper);delete u.hillFled;}
 if(!st(g).raidMemory||g.fieldOnly)return;for(const t of g.state.tribes)if(t.alive&&(isRivalTeam(t.id)||t.id===0))reviewSafety(g,t.id);});
registerStateSanitizer('movedAt',(s:object)=>{const h=s as {movedAt?:unknown};if(h.movedAt===undefined)return;const m=h.movedAt as Record<string,unknown>|null;if(!m||typeof m!=='object'||Array.isArray(m)){delete h.movedAt;return;}for(const k of Object.keys(m))if(!/^\d+$/.test(k)||!Number.isFinite(m[k]))delete m[k];});
