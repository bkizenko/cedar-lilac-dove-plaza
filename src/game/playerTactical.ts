import type {Game} from './sim';
import type {Building,Unit} from './types';

export const PLAYER_TACTICS={pursuitMeters:12,acquireMeters:16,slotTolerance:0.65} as const;
type Point={x:number;z:number};
export type PlayerTacticalOrder={
 mode:'focus'|'advance'|'post';
 /** Assigned formation destination, retained while engaging an enemy. */
 rally:Point;
 /** Formation offset for the approach, before spreading into combat slots. */
 offset:Point;
 slot:number;
 anchor?:Point;
 ignoredTarget?:number;
};

export function validPlayerTactical(value:unknown,half:number,nextId:number):value is PlayerTacticalOrder{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const t=value as PlayerTacticalOrder;
 const point=(p:Point|undefined,limit:number)=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>k==='x'||k==='z')&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=limit&&Math.abs(p.z)<=limit;
 return Object.keys(t).every(k=>['mode','rally','offset','slot','anchor','ignoredTarget'].includes(k))&&
  (t.mode==='focus'||t.mode==='advance'||t.mode==='post')&&point(t.rally,half)&&point(t.offset,half)&&
  Number.isSafeInteger(t.slot)&&t.slot>=0&&t.slot<nextId&&
  (t.anchor===undefined||point(t.anchor,half))&&
  (t.ignoredTarget===undefined||Number.isSafeInteger(t.ignoredTarget)&&t.ignoredTarget>0&&t.ignoredTarget<nextId);
}

const inside=(g:Game,p:Point):Point=>{
 const h=g.world.size/2-1.5;
 return {x:Math.max(-h,Math.min(h,p.x)),z:Math.max(-h,Math.min(h,p.z))};
};

/** Stable per-order slots: archers form a distant arc, melee infantry use concentric ranks.
 * A rectangular building is approached from its perimeter, not through its centre. */
export function tacticalContactSlot(g:Game,u:Unit,target:Unit|Building,slot:number,multipleRanks:boolean):Point{
 const ranged=u.range>=8,spacing=Math.max(1.45,u.r*2+.2);
 const edge=target.kind==='unit'?target.r:0.5;
 const near=Math.max(edge+u.r+.12,edge+u.range*(ranged?.72:.65));
 const capacity=Math.max(3,Math.floor(Math.PI*2*near/spacing));
 const rank=multipleRanks?Math.floor(slot/capacity):0;
 const angle=(slot%capacity)/capacity*Math.PI*2+rank*.35+(target.id%19)*.17;
 const dx=Math.cos(angle),dz=Math.sin(angle);
 const perimeter=target.kind==='building'?Math.min(target.w*.4/Math.max(.001,Math.abs(dx)),target.d*.4/Math.max(.001,Math.abs(dz))):0;
 const distance=perimeter+near+rank*spacing;
 return inside(g,{x:target.x+dx*distance,z:target.z+dz*distance});
}

export function newAdvanceTactic(g:Game,rally:Point,offset:Point,slot:number):PlayerTacticalOrder{
 return {mode:'advance',rally:inside(g,rally),offset,slot};
}
export function newPostTactic(g:Game,u:Unit,attacker:Unit):PlayerTacticalOrder{
 return {mode:'post',rally:inside(g,u),offset:{x:0,z:0},slot:u.id%16,anchor:{x:attacker.x,z:attacker.z}};
}
export function newFocusTactic(g:Game,u:Unit,target:Unit|Building,offset:Point,slot:number):PlayerTacticalOrder{
 const p=tacticalContactSlot(g,u,target,slot,true);
 const rally=g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)?p:inside(g,{x:u.x,z:u.z});
 return {mode:'focus',rally,offset,slot,anchor:{x:target.x,z:target.z}};
}
export function tacticalApproach(g:Game,u:Unit,target:Unit|Building,t:PlayerTacticalOrder):Point{
 // Keep the march's existing offset until close enough to fan out. Wide
 // formations also need to be able to close, rather than stall at a distant slot.
 const far=Math.max(14,Math.hypot(t.offset.x,t.offset.z)+6);
 if(Math.hypot(u.x-target.x,u.z-target.z)>far)return inside(g,{x:target.x+t.offset.x,z:target.z+t.offset.z});
 return tacticalContactSlot(g,u,target,t.slot,t.mode==='focus');
}

export function beyondPursuit(t:PlayerTacticalOrder,target:Unit|Building){
 return !!t.anchor&&Math.hypot(target.x-t.anchor.x,target.z-t.anchor.z)>PLAYER_TACTICS.pursuitMeters;
}

/** A completed/abandoned click must not become an unsolicited campaign of pillage.
 * Attack-move resumes the original slot, while a focused attack returns to its
 * initial engagement area and holds. Self-defense goes directly to the post.
 * The fleeing target cannot immediately
 * re-trigger this same attack-move. */
export function finishTacticalContact(g:Game,u:Unit,t:PlayerTacticalOrder,ignore?:number){
 if(ignore!==undefined)t.ignoredTarget=ignore;
 delete t.anchor;
 u.target=null;u.pillage=-1;u.tx=t.rally.x;u.tz=t.rally.z;
 u.stationOnArrival=true;
 u.order=t.mode==='advance'?'attackmove':'move';
 u.attackDestination=t.mode==='advance'?{...t.rally}:null;
 u.workReason=t.mode==='advance'?'Resuming attack-move':t.mode==='post'?'Returning to your post':'Returning to engagement position';
 g.invalidateRoute(u);
}
