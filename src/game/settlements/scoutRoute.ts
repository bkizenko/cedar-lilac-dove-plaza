import type {Game} from '../sim';
import type {Unit} from '../types';

/** The survey owns only this explorer's destination. Food, fog of war, path
 * finding, fatigue and the walk home belong to the normal expedition. */
export function surveyFor(g:Game,u:Unit){
 return g.state.settlements?.parties?.find(p=>p.survey&&p.scoutId===u.id&&p.approved&&u.team===0);
}
export function surveyTarget(g:Game,u:Unit){
 const p=surveyFor(g,u);
 if(!p)return null;
 const b=g.state.buildings.find(b=>b.id===p.hall&&b.team===0&&b.hp>0);
 if(!b)return null;
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0);
 let best:{x:number;z:number}|null=null,score=-Infinity;
 const offset=((p.attempts??0)*.381966+p.hall*.618034)%1;
 // Only route geometry and the explored mask are used. Resource decisions
 // wait for land to be visited. Prefer extending a survey to circling camp.
 for(const r of [260,310,370,440,530,650,800,1000,1250,1500]){
  if(r>g.world.size*1.4)break;
  for(let k=0;k<32;k++){
   const a=2*Math.PI*(k/32+offset),x=b.x+r*Math.cos(a),z=b.z+r*Math.sin(a);
   if(Math.max(Math.abs(x),Math.abs(z))>g.world.size/2-20||g.exploredAt(x,z)||
      !g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;
   const distance=Math.hypot(x-u.x,z-u.z);
   if(distance<24||halls.some(h=>Math.hypot(x-h.x,z-h.z)<232))continue;
   const rank=-distance-.4*Math.abs(330-r)-k*.01;
   if(rank>score){best={x,z};score=rank;}
  }
 }
 return best;
}
