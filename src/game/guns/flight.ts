/** What flies, and what it does where it comes down. Every shot is a body in the air: it starts at the muzzle, falls, and strikes whoever and whatever stands in its way, friends too. */
import {atSea} from './atSea';
import {armsLevel,learnArms,ARMS_RULES} from '../armsSkill';
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {eachNear,hot,pastHelp} from '../strike';
import {combatLevel} from '../warfare';
import {matterOfWall} from '../siege/rules';
import {spotted} from '../air/state';
import {AIR_RULES} from '../air/rules';
import {GUNS,GUN_RULES as R,type GunKind,type ShotKind} from './rules';
import {ensureGuns,roll,spread,type Burst,type Gun,type P,type Shot} from './state';
const G=R.gravity,rad=Math.PI/180;
/** Angle and speed that carry a shot from the muzzle over `d` metres to a point `dy` higher. Null when it cannot reach. */
export function lay(kind:GunKind,d:number,dy:number,canister=false):{angle:number;speed:number}|null{
 const def=GUNS[kind];d=Math.max(1,d);
 if(def.lay==='flat'||canister){const v=def.speed||90,a=v**4-G*(G*d*d+2*dy*v*v);if(a<0)return null;return{angle:Math.atan((v*v-Math.sqrt(a))/(G*d)),speed:v};}
 const angle=(kind==='trebuchet'||kind==='stoneThrower'?46:kind==='mortar'?62:kind==='howitzer'?34:50)*rad,down=d*Math.tan(angle)-dy;if(down<=0)return null;return{angle,speed:Math.sqrt(G*d*d/(2*Math.cos(angle)**2*down))};
}
export const muzzleOf=(g:Game,q:Gun)=>{const [l,h]=GUNS[q.kind].muzzle;return{x:q.x+Math.sin(q.facing)*l,z:q.z+Math.cos(q.facing)*l,y:g.height(q.x,q.z)+h};};
/** How well this crew lays its piece on this mark: 1 is the piece's own spread. */
export function steadiness(q:Gun,crew:readonly Unit[],at:P):number{
 const skill=crew.length?crew.reduce((n,u)=>n+Math.max(Math.min(1,combatLevel(u)/5)*.7,armsLevel(u,'artillery'))*(u.type==='gunner'?1:.3),0)/crew.length:0,again=q.laid&&Math.hypot(q.laid.x-at.x,q.laid.z-at.z)<R.sameMark?q.laid.n:0;
 return(1.35-.6*skill)*(crew.some(u=>u.type==='gunner')?1:1.5)*Math.max(R.rangedBest,R.ranging**again);
}
export function shoot(g:Game,q:Gun,crew:readonly Unit[],at:P&{y:number},foe:number,kind:ShotKind){
 const s=ensureGuns(g),def=GUNS[q.kind],m=muzzleOf(g,q),d=Math.hypot(at.x-m.x,at.z-m.z),aim=lay(q.kind,d,at.y-m.y,kind==='canister');if(!aim)return false;
 const off=steadiness(q,crew,at)*(spotted(g,q.team,at)?AIR_RULES.spotted:1),yaw=Math.atan2(at.x-m.x,at.z-m.z)+spread(g)*def.yaw*rad*off,v=aim.speed*(1+spread(g)*def.reach*off*(def.lay==='high'?.5:1)),angle=aim.angle+(def.lay==='flat'?spread(g)*def.yaw*.35*rad*off:0);
 if(kind==='canister')canister(g,q,m,yaw,foe);
 else if(s.air.length<R.maxShots)s.air.push({id:++s.n,gun:q.id,team:q.team,foe,kind,by:q.kind,x:m.x,y:m.y,z:m.z,vx:Math.sin(yaw)*Math.cos(angle)*v,vy:Math.sin(angle)*v,vz:Math.cos(yaw)*Math.cos(angle)*v,force:1,hit:[],at:g.state.time});
 q.shots[kind]=Math.max(0,(q.shots[kind]??0)-1);q.laid=q.laid&&Math.hypot(q.laid.x-at.x,q.laid.z-at.z)<R.sameMark?{x:at.x,z:at.z,n:Math.min(20,q.laid.n+1)}:{x:at.x,z:at.z,n:1};q.firedAt=g.state.time;q.fired++;for(const u of crew)learnArms(g,u,'artillery',ARMS_RULES.arrow);
 return true;
}
/** A blow from a piece. Shot does not ask whose side a man is on. */
function strike(g:Game,s:{team:number;foe:number;gun:number},t:Unit|Building,dmg:number){const by=t.team===s.team?s.foe:s.team;const dead=t.kind==='unit'&&dmg>t.maxHp&&roll(g)<R.mortal?t:undefined;if(dead)pastHelp.add(dead);try{g.applyCombatDamage(by,t,dmg,s.gun);}finally{if(dead)pastHelp.delete(dead);}}
/** Near things shake those who live. */
export function frighten(g:Game,x:number,z:number,kind:ShotKind,more=1){
 const [r,much]=R.fright[kind];eachNear(g,x,z,r*Math.sqrt(more),(u,d)=>{if(u.type==='worker'&&!u.militia)return;u.nerve=Math.max(0,Math.round(((u.nerve??1)-much*more*(1-.6*d/(r*Math.sqrt(more)))/(1+.12*combatLevel(u))/(1+.4*(u.discipline??0)))*1e4)/1e4);});hot.set(g,g.state.time);
}
function canister(g:Game,q:Gun,m:P&{y:number},yaw:number,foe:number){
 const C=R.canister,far=GUNS[q.kind].canister??30,rough=GUNS[q.kind].hit/2,struck=new Set<Unit>();
 for(let i=0;i<C.balls;i++){const a=yaw+spread(g)*C.cone*.5*rad,sx=Math.sin(a),sz=Math.cos(a);let stopped=false;
  for(let d=1.5;d<far*1.25&&!stopped;d+=1){const x=m.x+sx*d,z=m.z+sz*d;if(g.height(x,z)>m.y+.6||wallAt(g,x,m.y,z,q))break;let hit:Unit|undefined,best=.55;eachNear(g,x,z,.55,(u,e)=>{if(e<best&&!q.crew.includes(u.id)){best=e;hit=u;}});
   if(hit){stopped=true;if(roll(g)<.9-.45*d/far){struck.add(hit);strike(g,{team:q.team,foe,gun:q.id},hit,hit.maxHp*C.hit*Math.min(1.2,rough+.2));}}}}
 for(const u of struck)frighten(g,u.x,u.z,'canister',.5);
}
const TALL:Record<string,number>={palisade:3.2,gate:3.6,stonewall:4.4,watchtower:8,keep:10,townhall:6};
/** The building a point is inside of, but for the walls a piece stands behind: it shoots through their openings. */
function wallAt(g:Game,x:number,y:number,z:number,from:{team:number;x:number;z:number}):Building|undefined{
 return g.state.buildings.find(b=>b.hp>0&&Math.abs(b.x-x)<=b.w*.45&&Math.abs(b.z-z)<=b.d*.45&&y<b.y+(TALL[b.type]??3.6)&&g.solidBuilding(b)&&!(b.team===from.team&&Math.hypot(b.x-from.x,b.z-from.z)<16));
}
function mark(g:Game,x:number,z:number,r:number,kind:Burst['kind'],y=g.height(x,z)){const b=ensureGuns(g).bursts;b.push({x,y,z,at:g.state.time,r,kind});while(b.length>R.maxBursts)b.shift();}
/** For what bursts without coming from a piece: a rocket, a tank's shell. */
export const markBurst=(g:Game,x:number,z:number,r:number)=>mark(g,x,z,r,'shell');
/** On or over the water: a hit on a hull, a column of spray, the track of a torpedo. */
export const markAt=(g:Game,x:number,y:number,z:number,r:number,kind:Burst['kind'])=>mark(g,x,z,r,kind,y);
function breakWall(g:Game,s:Shot,b:Building,share=1){const w=GUNS[s.by].wall,m=matterOfWall(b);strike(g,s,b,share*(m==='wood'?w[0]:m==='stone'?w[1]:w[2]));}
/** Off their feet, away from the blow. Horses only start aside; those on a wall keep their hold. */
function floor(g:Game,u:Unit,x:number,z:number,k:number){
 const F=R.floor;if(u.hp<=0||u.wallStand||k<1-F.near)return;const d=Math.hypot(u.x-x,u.z-z)||1,far=F.throw*k,px=u.x+(u.x-x)/d*far,pz=u.z+(u.z-z)/d*far;if(g.canStep(u,px,pz)){u.x=px;u.z=pz;u.y=g.travelHeight(px,pz);}
 if(u.type==='cavalry')return;const now=g.state.time;u.floored={at:now,until:now+F.seconds[0]+(F.seconds[1]-F.seconds[0])*roll(g)};u.vx=u.vz=0;u.cd=Math.max(u.cd,.6);
}
/** Clods, stones and splinters where a ball strikes the ground. */
function spray(g:Game,s:Shot,x:number,z:number){
 const r=(GUNS[s.by].spray??0)*(.6+.4*s.force);if(!r)return;const near:[Unit,number][]=[];eachNear(g,x,z,r,(u,d)=>{if(!u.boat&&!u.shelterId&&!s.hit.includes(u.id))near.push([u,d]);});
 for(const [u,d] of near){const k=1-d/r;strike(g,s,u,u.maxHp*R.sprayHit*k*(.5+roll(g))*s.force);floor(g,u,x,z,k*(.6+.5*s.force));}
}
/** A shell goes off, or a great stone comes down: worst in the middle, by luck farther out. */
function burst(g:Game,s:Shot,x:number,y:number,z:number){
 const def=GUNS[s.by],r=def.burst,near:[Unit,number][]=[];eachNear(g,x,z,r,(u,d)=>{if(!u.boat&&!u.shelterId)near.push([u,d]);});
 // everybody round it, friend or foe: crushed in the middle, torn, then only bruised and thrown over
 for(const [u,d] of near){const k=1-d/r;strike(g,s,u,u.maxHp*def.hit*(s.kind==='stone'?(d<r*.36?1:.42*k):(roll(g)<.3+k*.8?.2+k*.95:.06+.1*k)));floor(g,u,x,z,k);}
 for(const b of g.state.buildings)if(b.hp>0&&Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),Math.max(0,Math.abs(b.z-z)-b.d/2))<r*(s.kind==='shell'?.4:.3))breakWall(g,s,b,s.kind==='shell'?.7:.8);
 for(const q of ensureGuns(g).list)if(q.hp>0&&q.team!==s.team&&Math.hypot(q.x-x,q.z-z)<r*.7)hurtGun(g,q,q.maxHp*(s.kind==='stone'?.5:.3)*Math.min(1.4,def.hit/1.5));
 if(g.state.boats?.length)atSea.hit?.(g,s.team,x,z,r,def.wall[1],s.gun);
 mark(g,x,z,s.kind==='shell'?r:Math.max(1.4,r*.8),s.kind==='shell'?'shell':'earth',y);frighten(g,x,z,s.kind,Math.max(1,r/4.5));g.onSfx(s.kind==='shell'?'shellburst':'stonefall',{x,z});
}
export function hurtGun(g:Game,q:Gun,dmg:number){if(q.hp<=0)return;q.hp=Math.max(0,q.hp-dmg);if(q.hp>0)return;q.phase='wreck';q.want=q.mark=undefined;for(const id of q.crew){const u=g.state.units.find(u=>u.id===id);if(u)delete u.gunId;}q.crew=[];}
/** Moves everything in the air. Short steps, so that nothing passes through a man or a wall unseen. */
export function flyShots(g:Game,dt:number){
 const s=g.state.guns;if(!s?.air.length)return;const half=g.world.size/2;
 s.air=s.air.filter(b=>{
  const def=GUNS[b.by],n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy,b.vz)*dt/.9)),h=dt/n,home=s.list.find(q=>q.id===b.gun);
  for(let i=0;i<n;i++){
   b.vy-=G*h;b.x+=b.vx*h;b.y+=b.vy*h;b.z+=b.vz*h;if(Math.abs(b.x)>half||Math.abs(b.z)>half)return false;const ground=g.height(b.x,b.z);
   if(b.y<ground+12){const w=wallAt(g,b.x,b.y,b.z,home??{team:-1,x:0,z:0});if(w){
    if(b.kind==='shell'||b.kind==='stone')burst(g,b,b.x,b.y,b.z);else{mark(g,b.x,b.z,.9,'earth',b.y);breakWall(g,b,w,b.force);}if(w.hp>0||b.kind!=='ball')return false;b.force*=.45;b.vx*=.6;b.vz*=.6;}}
   if((b.kind==='ball'||b.kind==='bolt')&&b.y<ground+2&&b.y>ground-.3){
    let on:Unit|undefined,best=b.by==='bombard'?.95:.72;eachNear(g,b.x,b.z,best,(u,d)=>{if(d<best&&!b.hit.includes(u.id)&&!(home?.crew.includes(u.id)&&g.state.time-b.at<.4)){best=d;on=u;}});
    if(on){b.hit.push(on.id);strike(g,b,on,on.maxHp*def.hit*(.35+.65*b.force));frighten(g,b.x,b.z,b.kind);b.force-=b.kind==='bolt'?.55:b.by==='bombard'?R.body*.6:R.body;b.vx*=.95;b.vz*=.95;if(b.force<R.spent)return false;}
    for(const q of s.list)if(q.hp>0&&q.id!==b.gun&&!b.hit.includes(q.id)&&b.y<ground+1.5&&Math.hypot(q.x-b.x,q.z-b.z)<1.1){b.hit.push(q.id);if(b.kind==='ball')hurtGun(g,q,q.maxHp*.55*b.force);b.force*=.4;if(b.force<R.spent)return false;}
   }
   // over deep water: a hull is struck at the height of her deck, and what misses throws up the sea
   if(b.kind!=='bolt'&&b.y<ground+40){const sea=g.waterAt(b.x,b.z);if(sea>ground+1.2&&b.y<sea+1.6){const r=Math.max(3,def.burst);atSea.hit?.(g,b.team,b.x,b.z,r,def.wall[1]*b.force,b.gun);mark(g,b.x,b.z,Math.max(2,r*.7),'splash',sea);return false;}}
   if(b.y>ground)continue;
   if(g.waterAt(b.x,b.z)>ground+.15){mark(g,b.x,b.z,1.6,'splash',g.waterAt(b.x,b.z));return false;}
   if(b.kind==='shell'||b.kind==='stone'){burst(g,b,b.x,ground,b.z);return false;}
   if(b.kind==='bolt')return false;
   // a ball that comes in flat over firm ground skips on, lower and slower each time
   const flat=Math.hypot(b.vx,b.vz)||1,dx=b.vx/flat,dz=b.vz/flat,rise=(g.height(b.x+dx,b.z+dz)-ground),fall=Math.atan2(-b.vy,flat)/rad+Math.atan(rise)/rad,soft=(g.state.forces?.wet??0)>.45;
   mark(g,b.x,b.z,GUNS[b.by].spray??.8,'earth');spray(g,b,b.x,b.z);b.force-=R.bounce;if(b.force<R.spent||fall>R.skip*(soft?.55:1)||flat<14){frighten(g,b.x,b.z,'ball',.6);return false;}
   b.y=ground+.05;b.vy=Math.abs(b.vy)*R.lift+Math.max(0,rise)*flat*.5+1.1;b.vx*=.74;b.vz*=.74;
  }
  return g.state.time-b.at<14;
 });
}
/** Would a flat shot at this mark pass through our own people? Heads stand 2 m high; over a slope a gun may shoot above them. */
export function masked(g:Game,q:Gun,at:P&{y:number}):boolean{
 if(GUNS[q.kind].lay==='high')return false;const m=muzzleOf(g,q),d=Math.hypot(at.x-m.x,at.z-m.z),aim=lay(q.kind,d,at.y-m.y);if(!aim)return true;const fx=(at.x-m.x)/d,fz=(at.z-m.z)/d,c=Math.cos(aim.angle)*aim.speed;
 for(const u of g.state.units){if(u.team!==q.team||u.hp<=0||q.crew.includes(u.id))continue;const along=(u.x-m.x)*fx+(u.z-m.z)*fz;if(along<1||along>d+2)continue;const side=Math.abs((u.x-m.x)*fz-(u.z-m.z)*fx);if(side>R.mask+along*.012)continue;const t=along/c,y=m.y+Math.sin(aim.angle)*aim.speed*t-G*t*t/2;if(y<g.height(u.x,u.z)+R.head)return true;}
 return false;
}
