import type {Game} from './sim';
import type {Unit} from './types';
import {FIRST_PERSON_RULES} from './firstPerson';
import {MAX_DECK_STEP} from './transport';
import {eachNear} from './strike';

/** How the player's own person gets about: the same ground, walls and doors as for everybody, but sliding along whatever is in the way instead of stopping dead. */
export const WALK_RULES={/** straight on first, then more and more to the side */fan:[0,.3,-.3,.6,-.6,.9,-.9,1.2,-1.2,1.45,-1.45] as readonly number[],/** ground may fall away this steeply underfoot; uphill has the walker's own limit */down:2.2,piece:.3,
 /** share of two bodies' width that holds one back: a friend lets you squeeze by, a foe does not */friend:.45,foe:.8,trunk:.38,rock:.75} as const;
const R=WALK_RULES;
export type Trunk={x:number;z:number;r:number};
/** Trunks and rocks near enough to bump into. Looked up now and then, not at every step. */
export function trunksNear(g:Game,x:number,z:number,far=20):Trunk[]{
 const s=g.state,out:Trunk[]=[],near=(o:{x:number;z:number;amount:number})=>o.amount>0&&Math.abs(o.x-x)<far&&Math.abs(o.z-z)<far;
 for(const o of s.trees??[])if(near(o))out.push({x:o.x,z:o.z,r:R.trunk});
 for(const list of [s.stones,s.copper,s.iron])for(const o of list??[])if(near(o))out.push({x:o.x,z:o.z,r:R.rock});
 return out;
}
/** Whether this body may go from where it stands to (x,z). lift: how high it is in a leap. */
function open(g:Game,u:Unit,x:number,z:number,lift:number,trunks:readonly Trunk[],bodies:readonly {x:number;z:number;r:number}[]):boolean{
 if(!g.canStep(u,x,z))return false;
 const run=Math.hypot(x-u.x,z-u.z);if(run<1e-6)return true;
 const rise=g.travelHeight(x,z)-g.travelHeight(u.x,u.z),deck=g.onFinishedBridge(x,z)!==g.onFinishedBridge(u.x,u.z);
 if(rise>0?rise>(deck?MAX_DECK_STEP:lift+FIRST_PERSON_RULES.maxGrade*run):-rise>Math.max(MAX_DECK_STEP,R.down*run))return false;
 // Whoever already stands in a trunk or a crowd may always step out of it.
 const bump=(c:{x:number;z:number;r:number})=>{const now=Math.hypot(x-c.x,z-c.z);return now<c.r&&now<Math.hypot(u.x-c.x,u.z-c.z);};
 for(const c of trunks)if(bump(c))return false;
 for(const c of bodies)if(bump(c))return false;
 return true;
}
/** One stride of dx,dz. Moves the person and says how far they came. */
export function stride(g:Game,u:Unit,dx:number,dz:number,lift:number,trunks:readonly Trunk[]):number{
 const all=Math.hypot(dx,dz);if(all<1e-6)return 0;
 const bodies:{x:number;z:number;r:number}[]=[];const big=u.horse==='elephant'&&u.type==='cavalry'||u.type==='tank';/* men on foot do not stop an elephant, and nobody walks through one */eachNear(g,u.x,u.z,all+4,o=>{if(o!==u&&!(big&&o.r<.9&&(u.type!=='tank'||g.isFoe(u.team,o.team))))bodies.push({x:o.x,z:o.z,r:(o.r+u.r)*(o.r>1.2||big?.95:o.team!==u.team&&g.isFoe(u.team,o.team)?R.foe:R.friend)});});
 const near=trunks.map(t=>({x:t.x,z:t.z,r:t.r+u.r*.6})).filter(t=>Math.hypot(t.x-u.x,t.z-u.z)<all+t.r+.5),n=Math.max(1,Math.ceil(all/R.piece)),a0=Math.atan2(dx,dz);let gone=0;
 for(let i=0;i<n;i++){
  let moved=false;
  for(const a of R.fan){const l=all/n*Math.cos(a),x=u.x+Math.sin(a0+a)*l,z=u.z+Math.cos(a0+a)*l;if(!open(g,u,x,z,lift,near,bodies))continue;u.x=x;u.z=z;u.y=g.travelHeight(x,z);gone+=l;moved=true;break;}
  if(!moved)break;
 }
 return gone;
}

// -- the eye over the shoulder ---------------------------------------------------------------------------------------------
export const SHOULDER={back:2.9,side:.62,up:.3,least:.5,air:.28} as const;
/** Where the picture is taken from when the player looks over the person's shoulder: as far back as nothing stands in the way, never inside ground, wall or trunk. */
export function shoulderEye(g:Game,eye:{x:number;y:number;z:number},yaw:number,pitch:number,trunks:readonly Trunk[],/** further back behind a big beast */times=1):{x:number;y:number;z:number;back:number}{
 const S={...SHOULDER,back:SHOULDER.back*times},/* looking up, the picture is still taken from behind the shoulder: it once sank to his belt and looked up his coat */low=Math.min(pitch,.12),c=Math.cos(low),fx=-Math.sin(yaw)*c,fy=Math.sin(low),fz=-Math.cos(yaw)*c,rx=Math.cos(yaw),rz=-Math.sin(yaw),walls=g.state.buildings.filter(b=>b.hp>0&&g.solidBuilding(b)&&Math.abs(b.x-eye.x)<b.w+5&&Math.abs(b.z-eye.z)<b.d+5);
 const shut=(x:number,y:number,z:number)=>{
  if(y<g.travelHeight(x,z)+S.air)return true;
  for(const b of walls)if(Math.abs(x-b.x)<b.w*.5+S.air&&Math.abs(z-b.z)<b.d*.5+S.air&&y<b.y+Math.max(4.5,Math.min(b.w,b.d)*.9))return true;
  for(const t of trunks)if(Math.hypot(x-t.x,z-t.z)<t.r+S.air)return true;
  return false;
 };
 // first to the side of the head, then straight back along the look
 let side=0;for(let s=.1;s<=S.side+1e-6;s+=.13){if(shut(eye.x+rx*s,eye.y+S.up*s/S.side,eye.z+rz*s))break;side=s;}
 const x0=eye.x+rx*side,y0=eye.y+S.up*side/S.side,z0=eye.z+rz*side;let back=0;
 for(let s=.15;s<=S.back+1e-6;s+=.15){if(shut(x0-fx*s,y0-fy*s,z0-fz*s))break;back=s;}
 return{x:x0-fx*back,y:y0-fy*back,z:z0-fz*back,back};
}
