/** How craft fly and fight. One step at a time, the same for every people: they circle, look for a mark, dive or drop, pull away, come round again, go home for more. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {registerTickHook} from '../extensions';
import {eachNear} from '../strike';
import {isLeaving} from '../battleState';
import {ensureGuns,roll,spread} from '../guns/state';
import {frighten} from '../guns/flight';
import {AIRCRAFT,AIR_RULES as R,type AirKind} from './rules';
import {craftOf,ensureAir,flying,hurtCraft,speck,type Craft,type P} from './state';
import {startle} from './below';
import {hidden} from '../guns/atSea';
const G=14,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const foeOnGround=(g:Game,team:number,u:Unit)=>u.hp>0&&!u.prisoner&&!u.shelterId&&g.isFoe(team,u.team)&&(u.militia||u.type!=='worker')&&!isLeaving(u);
const floor=(g:Game,x:number,z:number)=>Math.max(g.height(x,z),g.waterAt(x,z));
/** A new craft over its own ground. */
export function launchCraft(g:Game,kind:AirKind,team:number,at:P,yaw:number,home:P=at):Craft|null{
 const a=ensureAir(g),d=AIRCRAFT[kind];if(a.list.length>=R.mostCraft)return null;const n=a.list.length;
 const c:Craft={id:g.id(),team,kind,x:at.x,z:at.z,y:floor(g,at.x,at.z)+d.high+n%4*1.6,yaw,bank:0,nose:0,speed:kind==='balloon'?0:d.speed,hp:d.hp,phase:'up',station:{x:at.x,z:at.z},home:{x:home.x,z:home.z},rounds:d.guns?.rounds??0,bombs:d.bombs?.n??0};
 a.list.push(c);return c;
}
/** An order for these. A balloon is walked to the place on its rope; the others attack it. */
export function airOrder(g:Game,list:readonly Craft[],o:{craft?:Craft;at?:Unit|Building;ground?:P;/** as they think best */free?:true;/** back over their own ground */stop?:true}){
 for(const c of list){if(!flying(c))continue;delete c.quiet;c.awayUntil=undefined;c.stick=undefined;
  if(o.stop){delete c.free;c.mark=undefined;if(c.kind==='balloon')c.station={x:c.x,z:c.z};else c.station={x:c.home.x,z:c.home.z};continue;}
  if(o.free){c.free=true;c.mark=undefined;continue;}
  const p=o.craft??o.at??o.ground;if(!p)continue;if(c.kind==='balloon'){c.station={x:p.x,z:p.z};continue;}
  if(o.craft&&!AIRCRAFT[c.kind].guns)continue;c.mark={x:p.x,z:p.z,...(o.craft?{craft:o.craft.id}:o.at?.kind==='unit'?{unit:o.at.id}:o.at?{building:o.at.id}:{}),given:true};c.station={x:p.x,z:p.z};
  if(c.homeward&&c.readyAt===undefined&&(c.rounds>0||c.bombs>0)&&c.hp>AIRCRAFT[c.kind].hp*R.limp)c.homeward=undefined;
 }
}
type Aim=P&{y:number;foe:number;craft?:Craft;vx:number;vz:number};
function aimOf(g:Game,c:Craft):Aim|null{
 const m=c.mark;if(!m)return null;
 if(m.craft!==undefined){const o=g.state.air!.list.find(o=>o.id===m.craft&&flying(o));return o?{x:o.x,z:o.z,y:o.y,foe:o.team,craft:o,vx:Math.sin(o.yaw)*o.speed,vz:Math.cos(o.yaw)*o.speed}:null;}
 if(m.unit!==undefined){const u=g.state.units.find(u=>u.id===m.unit);return u&&foeOnGround(g,c.team,u)?{x:u.x,z:u.z,y:u.y,foe:u.team,vx:u.vx||0,vz:u.vz||0}:null;}
 if(m.building!==undefined){const b=g.state.buildings.find(b=>b.id===m.building&&b.hp>0&&g.isFoe(c.team,b.team));return b?{x:b.x,z:b.z,y:b.y,foe:b.team,vx:0,vz:0}:null;}
 return{x:m.x,z:m.z,y:g.height(m.x,m.z),foe:g.state.tribes.find(t=>t.alive&&g.isFoe(c.team,t.id))?.id??c.team,vx:0,vz:0};
}
/** Fighters first clear the sky, then the guns, then the thickest crowd. */
function choose(g:Game,c:Craft):Craft['mark']|undefined{
 const d=AIRCRAFT[c.kind];if(d.guns&&!d.hover){let best:Craft|undefined,low:number=R.sight;for(const o of craftOf(g)){if(!g.isFoe(c.team,o.team))continue;const on=craftOf(g,c.team).filter(f=>f!==c&&f.mark?.craft===o.id).length,s=dist(o,c)+on*45+(o.kind==='balloon'?25:0);if(s<low){low=s;best=o;}}if(best)return{x:best.x,z:best.z,craft:best.id};}
 if(!c.free)return undefined;let mark:Craft['mark']|undefined,most=0;
 for(const q of g.state.guns?.list??[]){if(q.hp<=0||q.phase==='wreck'||!q.crew.length||!g.isFoe(c.team,q.team)||dist(q,c)>R.sight)continue;const s=(q.kind==='airGun'?9:6)-dist(q,c)/60;if(s>most){most=s;mark={x:q.x,z:q.z,unit:q.crew[0]};}}
 // a ship is marked by her captain; one that dives is not seen
 for(const b of g.state.boats??[]){if(b.hp<=0||b.captain===undefined||!g.isFoe(c.team,b.team)||dist(b,c)>R.sight||hidden.under?.(g,b,dist(b,c)))continue;const s=(d.bombs?9:4)+(b.planId==='carrier'?3:0)-dist(b,c)/50;if(s>most){most=s;mark={x:b.x,z:b.z,unit:b.captain};}}
 const all=g.state.units.filter(u=>!u.boat&&foeOnGround(g,c.team,u)&&dist(u,c)<R.sight),step=Math.max(1,Math.floor(all.length/14));
 for(let i=(c.id+Math.floor(g.state.time))%step;i<all.length;i+=step){const u=all[i];let near=0,own=0;eachNear(g,u.x,u.z,6,o=>{if(o.team===u.team)near++;else if(o.team===c.team)own++;});const s=near-own*2.5-dist(u,c)/60;if(s>most){most=s;mark={x:u.x,z:u.z,unit:u.id};}}
 return mark;
}
const looked=new WeakMap<Craft,number>();
function pull(g:Game,c:Craft,seconds:number=R.awaySeconds){c.awayUntil=g.state.time+seconds*(.85+roll(g)*.4);c.burst=undefined;}
/** Bullets from the nose: into another craft, or along the ground where people stand. */
function fire(g:Game,c:Craft,a:Aim,dt:number){
 const guns=AIRCRAFT[c.kind].guns!,now=g.state.time;c.burst=(c.burst??0)+guns.rate*dt;if(c.firedAt===undefined||now-c.firedAt>.35)g.onSfx('fight:gun',{x:c.x,z:c.z},{weapon:'gun',team:c.team,heavy:true});c.firedAt=now;
 while(c.burst>=1&&c.rounds>0){c.burst--;c.rounds--;
  if(a.craft){const near=1-Math.min(1,Math.hypot(a.x-c.x,a.z-c.z,a.y-c.y)/R.bullets);if(roll(g)<(.12+.3*near)*(.8+.7*(c.flown??.1)))hurtCraft(g,a.craft,guns.bite*(.7+.6*roll(g)));continue;}
  c.flown=Math.min(1,(c.flown??.1)+.0012);const steady=1.15-.6*c.flown,along=spread(g)*2.6*steady,side=spread(g)*.95*steady,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),x=a.x+fx*along+fz*side,z=a.z+fz*along-fx*side;let hit:Unit|undefined,best=.75;
  eachNear(g,x,z,best,(u,d)=>{if(d<best&&u.hp>0){best=d;hit=u;}});if(hit)g.applyCombatDamage(hit.team===c.team?a.foe:c.team,hit,hit.maxHp*guns.hit,c.id);if(!hit||c.rounds%3===0)speck(g,x,g.height(x,z),z,'dirt');if(c.rounds%5===0)frighten(g,x,z,'canister',.5);
 }
}
function drop(g:Game,c:Craft,a:Aim){
 /* planes of a ship carry what sinks ships */const b=AIRCRAFT[c.kind].bombs!,s=ensureGuns(g),heavy=c.ship!==undefined;c.bombs--;c.stick=(c.stick??1)-1;c.nextBomb=g.state.time+.24;if(s.air.length<150)s.air.push({id:++s.n,gun:c.id,team:c.team,foe:a.foe,kind:'shell',by:heavy?'modernHowitzer':b.as,x:c.x+spread(g)*.7,y:c.y-.8,z:c.z+spread(g)*.7,vx:Math.sin(c.yaw)*c.speed,vy:0,vz:Math.cos(c.yaw)*c.speed,force:1,hit:[],at:g.state.time});
}
function steer(g:Game,c:Craft,to:P,high:number,dt:number,near=false){
 const d=AIRCRAFT[c.kind],want=turnTo(c.yaw,Math.atan2(to.x-c.x,to.z-c.z)),r=d.speed/d.turn,far=dist(c,to);
 // Too near and too far to the side to come round: straight out until there is room, or it would circle the mark for ever.
 if(near&&far<r*2&&far>4&&Math.abs(want)>.75&&c.awayUntil===undefined)c.awayUntil=g.state.time+r*1.9/d.speed;
 const turn=clamp(want*2.2,-d.turn,d.turn);c.yaw+=turn*dt;c.bank+=(turn/d.turn*.95-c.bank)*Math.min(1,dt*4);
 const ahead=c.speed*.8,x=c.x+Math.sin(c.yaw)*ahead,z=c.z+Math.cos(c.yaw)*ahead,low=Math.max(floor(g,c.x,c.z),floor(g,x,z))+4.5,rise=clamp(Math.max(low,high)-c.y,-d.climb*1.5*dt,d.climb*(c.y<low?2.5:1)*dt);
 c.y+=rise;c.nose+=(clamp(rise/dt/d.speed,-.6,.6)-c.nose)*Math.min(1,dt*5);c.speed+=(d.speed*(1-c.nose*.35)-c.speed)*Math.min(1,dt);c.x+=Math.sin(c.yaw)*c.speed*dt;c.z+=Math.cos(c.yaw)*c.speed*dt;
}
/** Round and round a place. */
function circle(g:Game,c:Craft,p:P,dt:number){const d=AIRCRAFT[c.kind],r=Math.max(16,d.speed/d.turn*1.25)+c.id%3*4,a=Math.atan2(c.x-p.x,c.z-p.z)+(c.id%2?.7:-.7);steer(g,c,{x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r},floor(g,p.x,p.z)+d.high+c.id%4*1.6,dt);}
function balloon(g:Game,c:Craft,dt:number){
 const d=AIRCRAFT.balloon,far=dist(c,c.station),k=Math.min(1,d.speed*dt/(far||1)),t=g.state.time;if(far>.3){c.x+=(c.station.x-c.x)*k;c.z+=(c.station.z-c.z)*k;}
 c.y+=clamp(g.height(c.x,c.z)+d.high-c.y,-2*dt,d.climb*dt);c.bank=Math.sin(t*.5+c.id)*.05;c.nose=Math.sin(t*.37+c.id)*.04;c.yaw+=Math.sin(t*.2+c.id)*.02*dt;
}
function fall(g:Game,c:Craft,dt:number){
 if(c.kind==='balloon'){c.y-=6*dt;c.bank+=.25*dt;}else{c.yaw+=(c.id%2?1:-1)*1.3*dt;c.bank+=(c.id%2?1:-1)*2.2*dt;c.nose=Math.max(-1.1,c.nose-.8*dt);c.speed=Math.max(8,c.speed*(1-.25*dt));c.y-=(5+c.speed*.35*-c.nose)*dt*1.6;c.x+=Math.sin(c.yaw)*c.speed*dt*.8;c.z+=Math.cos(c.yaw)*c.speed*dt*.8;}
 const at=floor(g,c.x,c.z);if(c.y>at+.5)return;c.y=at;c.phase='wreck';c.wreckAt=g.state.time;c.bank=c.id%2?.35:-.3;c.nose=-.25;c.speed=0;if(c.kind==='balloon')return;
 const s=ensureGuns(g);s.air.push({id:++s.n,gun:c.id,team:c.team,foe:g.state.tribes.find(t=>t.alive&&g.isFoe(c.team,t.id))?.id??c.team,kind:'shell',by:'mortar',x:c.x,y:g.height(c.x,c.z)+.4,z:c.z,vx:0,vy:-6,vz:0,force:1,hit:[],at:g.state.time});
}
/** Off a flat deck and back onto it: an engine run up at the stern, the length of the deck, over the bow and up; home from astern, down to the wires, stopped, and below. */
export const DECK_RUN={top:3.38,from:-14.5,bow:18.6,lift:15,/** seconds of running up the engine */warm:1.1,astern:85,high:13,glide:17,touch:-15.5,stop:16,stow:2.2} as const;
function onDeck(g:Game,c:Craft,dt:number):boolean{
 const D=DECK_RUN,k=c.deck!,b=g.state.boats?.find(b=>b.id===k.ship&&b.hp>0);if(!b){delete c.deck;return false;}const now=g.state.time,s=Math.sin(b.facing),o=Math.cos(b.facing),y=b.y+D.top;
 const sit=(z:number)=>{c.x=b.x+s*z;c.z=b.z+o*z;c.y=y;c.yaw=b.facing;c.bank=0;c.speed=k.v;};
 if(k.phase==='run'){if(now-k.since>D.warm)k.v+=D.lift*D.lift/(2*(D.bow-D.from-3))*dt;k.at+=k.v*dt;sit(k.at);c.nose=k.at>D.bow-7?Math.min(.16,c.nose+dt*.3):0;if(k.at>=D.bow){delete c.deck;c.speed=Math.max(D.lift,k.v);c.nose=.14;}return true;}
 if(k.phase==='astern'){const p={x:b.x-s*D.astern,z:b.z-o*D.astern};steer(g,c,p,b.y+D.high,dt);if(dist(c,p)<Math.max(16,AIRCRAFT[c.kind].speed/AIRCRAFT[c.kind].turn*.8)||now-k.since>40){k.phase='glide';k.since=now;}return true;}
 if(k.phase==='glide'){const x=b.x+s*D.touch,z=b.z+o*D.touch,far=Math.hypot(x-c.x,z-c.z),turn=turnTo(c.yaw,Math.atan2(x-c.x,z-c.z)),step=Math.min(far,c.speed*dt);c.yaw+=clamp(turn,-2*dt,2*dt);c.bank+=(clamp(turn*2,-.6,.6)-c.bank)*Math.min(1,dt*4);c.speed+=(D.glide-c.speed)*Math.min(1,dt);c.x+=(x-c.x)/(far||1)*step;c.z+=(z-c.z)/(far||1)*step;c.y+=(y+Math.max(0,far-1)*.11-c.y)*Math.min(1,dt*2.2);c.nose=far<14?.07:-.05;if(far<1.2){k.phase='roll';k.at=D.touch;k.v=D.glide*.8;k.since=now;}return true;}
 if(k.phase==='roll'){k.v=Math.max(0,k.v-(D.glide*.8)**2/(2*D.stop)*dt);k.at+=k.v*dt;sit(k.at);c.nose=0;if(k.v<=.05){k.phase='stow';k.v=0;k.since=now;}return true;}
 sit(k.at);return true;
}
function fly(g:Game,c:Craft,dt:number){
 if(c.deck&&onDeck(g,c,dt))return;
 const d=AIRCRAFT[c.kind],now=g.state.time;if(c.kind==='balloon'){balloon(g,c,dt);return;}
 if(d.hover&&!c.homeward&&c.quiet){hang(g,c,c.station,0,dt);return;}
 // home for shot, bombs and patches
 if(!c.homeward&&(d.guns?c.rounds<=0:c.bombs<=0&&!c.stick)||c.hp<d.hp*R.limp&&!c.homeward){c.homeward=true;c.readyAt=undefined;c.burst=undefined;if(d.bombs&&c.mark&&!c.mark.unit&&!c.mark.building)c.mark=undefined;}
 if(c.homeward){circle(g,c,c.home,dt);if(c.readyAt===undefined){if(dist(c,c.home)<Math.max(26,d.speed/d.turn*2))c.readyAt=now+d.ready;}else if(now>=c.readyAt){c.homeward=c.readyAt=undefined;c.rounds=d.guns?.rounds??0;c.bombs=d.bombs?.n??0;c.hp=Math.max(c.hp,d.hp*R.patch);c.sent=undefined;}return;}
 if(c.quiet){circle(g,c,c.station,dt);return;}
 let a=aimOf(g,c);
 // The man fell or ran: those round him are meant as well.
 if(c.mark&&!a){const m=c.mark;if(m.given&&m.unit!==undefined){let next:Unit|undefined,near=22;eachNear(g,m.x,m.z,22,(u,d)=>{if(d<near&&foeOnGround(g,c.team,u)){near=d;next=u;}});c.mark=next?{x:next.x,z:next.z,unit:next.id,given:true}:{x:m.x,z:m.z,given:true};a=aimOf(g,c);}else c.mark=undefined;}
 // Sent to a place where nobody is left: they look for others by themselves, near there.
 if(c.mark?.given&&a&&c.mark.unit===undefined&&c.mark.building===undefined&&c.mark.craft===undefined&&dist(c,c.mark)<R.bullets&&!c.stick){let left=false;const m=c.mark;eachNear(g,m.x,m.z,22,u=>{if(foeOnGround(g,c.team,u))left=true;});if(!left){c.mark=undefined;c.free=true;a=null;}}
 if(c.mark&&a&&c.mark.unit!==undefined){c.mark.x=a.x;c.mark.z=a.z;}
 if((!a||!c.mark!.given)&&(now-(looked.get(c)??-9)>1.1||now<(looked.get(c)??0))&&!(c.stick)){looked.set(c,now);const m=choose(g,c);if(m){c.mark=m;a=aimOf(g,c);}else if(!c.mark?.given){c.mark=undefined;a=null;}}
 if(!a){if(d.hover)hang(g,c,c.station,0,dt);else circle(g,c,c.station,dt);return;}
 if(d.hover){hover(g,c,a,d.hover,dt);return;}
 const far=dist(c,a),base=floor(g,a.x,a.z);
 if(c.awayUntil!==undefined){if(now<c.awayUntil){const out=Math.atan2(c.x-a.x,c.z-a.z)+(c.id%2?.35:-.35),x=c.x+Math.sin(out)*40,z=c.z+Math.cos(out)*40;steer(g,c,{x,z},base+d.high+3,dt);return;}c.awayUntil=undefined;}
 if(a.craft){ // behind the other one and a little ahead of where it is
  const t=Math.min(1.2,far/d.speed)*.8,to={x:a.x+a.vx*t,z:a.z+a.vz*t};steer(g,c,to,a.y,dt,true);const off=Math.abs(turnTo(c.yaw,Math.atan2(to.x-c.x,to.z-c.z)));
  const m=d.missiles;if(m&&(c.sent??0)<m.n&&far<m.reach&&far>16&&off<.4&&now-(c.sentAt??-9)>1.8){c.sent=(c.sent??0)+1;c.sentAt=now;(g.state.air!.darts??=[]).push({x:c.x,y:c.y-.5,z:c.z,yaw:c.yaw,nose:0,to:a.craft.id,team:c.team,at:now,bite:m.bite});g.onSfx('fight:gun',{x:c.x,z:c.z},{weapon:'gun',team:c.team,heavy:true});}
  if(far<R.bullets&&far>3&&off<R.aim*1.4&&Math.abs(a.y-c.y)<9)fire(g,c,a,dt);if(far<6)pull(g,c,1);return;}
 if(d.guns){const t=Math.min(2,far/d.speed),to={x:a.x+a.vx*t,z:a.z+a.vz*t},down=far<62?base+R.low+(d.high-R.low)*clamp((far-12)/50,0,1):base+d.high;steer(g,c,to,down,dt,true);
  if(far<R.bullets&&far>R.away&&Math.abs(turnTo(c.yaw,Math.atan2(to.x-c.x,to.z-c.z)))<R.aim){if(!c.burst)startle(g,c.team,a,c.yaw);fire(g,c,a,dt);}
  if(far<R.away)pull(g,c);return;}
 // bombs leave early and fall forward
 const h=Math.max(1,c.y-base),t=Math.sqrt(2*h/G),to={x:a.x+a.vx*t,z:a.z+a.vz*t},lead=c.speed*t,gap=c.speed*.24,b=d.bombs!;steer(g,c,to,base+d.high,dt,true);const along=(to.x-c.x)*Math.sin(c.yaw)+(to.z-c.z)*Math.cos(c.yaw),side=Math.abs((to.x-c.x)*Math.cos(c.yaw)-(to.z-c.z)*Math.sin(c.yaw));
 if(c.stick){if(now>=(c.nextBomb??0)&&c.bombs>0)drop(g,c,a);if(c.stick<=0||c.bombs<=0){c.stick=undefined;pull(g,c,3.6);}return;}
 if(side<5&&along>0&&along<=lead+gap*(Math.min(b.stick,c.bombs)-1)/2+1){c.stick=Math.min(b.stick,c.bombs);startle(g,c.team,to,c.yaw);drop(g,c,a);}
 else if(along<lead*.4&&along>-10&&dist(c,to)<lead)pull(g,c,3);
}
/** Standing in the air: to a place, at its height, slowly to a stop. `keep` metres away from it when it is a mark, and never quite still there. */
function hang(g:Game,c:Craft,p:P,keep:number,dt:number){
 const d=AIRCRAFT[c.kind],far=dist(c,p)||1,to=Math.atan2(p.x-c.x,p.z-c.z),gap=far-keep,side=keep?Math.sin(g.state.time*.31+c.id*1.7)*.32:0,go=clamp(gap*.35,-.45,1)*(Math.abs(gap)<1.5?0:1),fx=(p.x-c.x)/far,fz=(p.z-c.z)/far;
 if(!keep&&far<4)c.yaw+=Math.sin(g.state.time*.4+c.id)*.1*dt;else c.yaw+=clamp(turnTo(c.yaw,to)*2.4,-d.turn,d.turn)*dt;
 const vx=(fx*go+fz*side)*d.speed,vz=(fz*go-fx*side)*d.speed,ease=Math.min(1,dt*1.3),s=Math.sin(c.yaw),o=Math.cos(c.yaw),was={x:c.drift?.x??0,z:c.drift?.z??0};c.drift={x:was.x+(vx-was.x)*ease,z:was.z+(vz-was.z)*ease};
 c.x+=c.drift.x*dt;c.z+=c.drift.z*dt;const ahead=c.drift.x*s+c.drift.z*o,across=c.drift.x*o-c.drift.z*s;c.speed=Math.hypot(c.drift.x,c.drift.z);c.nose+=(clamp(-ahead/d.speed*.3,-.3,.2)-c.nose)*Math.min(1,dt*3);c.bank+=(clamp(across/d.speed*.6,-.35,.35)-c.bank)*Math.min(1,dt*3);
 const low=Math.max(floor(g,c.x,c.z),floor(g,c.x+c.drift.x,c.z+c.drift.z)),want=Math.max(low+4.5,floor(g,p.x,p.z)+d.high+c.id%4*1.1);c.y+=clamp(want-c.y,-d.climb*dt,d.climb*dt);
}
function hover(g:Game,c:Craft,a:Aim,keep:number,dt:number){
 hang(g,c,a,keep,dt);const now=g.state.time,far=dist(c,a),off=Math.abs(turnTo(c.yaw,Math.atan2(a.x-c.x,a.z-c.z)));if(far>R.bullets||far<6||off>R.aim)return;if(c.rounds>0){if(!c.burst)startle(g,c.team,a,c.yaw);fire(g,c,a,dt);}
 // rockets: one at a time, straight at the mark, at whatever armour or wall it is
 if(c.bombs>0&&!a.craft&&now>=(c.nextBomb??0)){const s=ensureGuns(g);if(s.air.length>=150)return;c.bombs--;c.nextBomb=now+1.5+roll(g);c.sentAt=now;const t=far/42,h=c.y-.6-a.y,x=a.x+a.vx*t+spread(g)*1.3,z=a.z+a.vz*t+spread(g)*1.3;s.air.push({id:++s.n,gun:c.id,team:c.team,foe:a.foe,kind:'shell',by:'mortar',x:c.x,y:c.y-.6,z:c.z,vx:(x-c.x)/t,vy:(-h+.5*G*t*t)/t,vz:(z-c.z)/t,force:1,hit:[],at:now});g.onSfx('fight:gun',{x:c.x,z:c.z},{weapon:'gun',team:c.team,heavy:true});}
}
/** Rockets after other craft: faster than any of them, but they cannot turn on the spot, and burn out. */
function tickDarts(g:Game,dt:number){
 const s=g.state.air!,now=g.state.time;if(!s.darts?.length)return;
 s.darts=s.darts.filter(q=>{const o=s.list.find(o=>o.id===q.to);if(!o||!flying(o)||now-q.at>3.2||now<q.at)return false;const v=82,f=Math.hypot(o.x-q.x,o.z-q.z),up=Math.atan2(o.y-q.y,f);q.yaw+=clamp(turnTo(q.yaw,Math.atan2(o.x-q.x,o.z-q.z)),-2.1*dt,2.1*dt);q.nose+=clamp(up-q.nose,-2*dt,2*dt);
  q.x+=Math.sin(q.yaw)*Math.cos(q.nose)*v*dt;q.z+=Math.cos(q.yaw)*Math.cos(q.nose)*v*dt;q.y+=Math.sin(q.nose)*v*dt;if(Math.hypot(o.x-q.x,o.y-q.y,o.z-q.z)>v*dt*.6+1.6)return true;speck(g,q.x,q.y,q.z,'flak');hurtCraft(g,o,q.bite*(.75+.5*roll(g)));return false;});
 if(!s.darts.length)delete s.darts;
}
/** The gunner in the back seat. */
function tail(g:Game,c:Craft,dt:number){const bite=AIRCRAFT[c.kind].tail;if(!bite)return;for(const o of craftOf(g)){if(!g.isFoe(c.team,o.team)||o.kind==='balloon')continue;const d=Math.hypot(o.x-c.x,o.z-c.z,o.y-c.y);if(d<30&&(o.x-c.x)*Math.sin(c.yaw)+(o.z-c.z)*Math.cos(c.yaw)<4){if(roll(g)<1.1*dt)hurtCraft(g,o,bite*2);c.firedAt=g.state.time;return;}}}
export function tickAir(g:Game,dt:number){
 const s=g.state.air;if(!s||!(dt>0))return;const now=g.state.time,half=g.world.size/2-4;
 for(let left=Math.min(dt,1);left>1e-6;){const h=Math.min(.1,left);left-=h;for(const c of s.list){if(c.phase==='falling')fall(g,c,h);else if(flying(c)){fly(g,c,h);tail(g,c,h);}c.x=clamp(c.x,-half,half);c.z=clamp(c.z,-half,half);}tickDarts(g,h);}
 s.list=s.list.filter(c=>c.phase!=='wreck'||now-(c.wreckAt??now)<R.wreck);s.specks=s.specks.filter(k=>k.at<=now&&now-k.at<4);
}
registerTickHook('air:work',tickAir);
