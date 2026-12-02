/**
 * Neighbours package entry (NB1): neighbour requests, woodland residents, ruin exploration. Inert when state.neighbours is absent
 * (old saves and games without neighboursVersion 1).
 */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerTickHook,registerStateSanitizer} from '../extensions';
import {TEAM_NAMES} from '../constants';
import {emptyNeighboursState,sanitizeNeighboursState,type NeighboursState} from './schema';
import {reviewRequests,requestOptions,answerRequest,type RequestOption} from './requests';
import {tickWoodland,visibleWoodland,woodlandOptions,woodlandAct,WOODLAND_DEFS,type WoodlandOption} from './woodland';
import {tickRuinExplore,ruinRows,type RuinRow} from './ruinExplore';
export * from './schema';
export {answerRequest,requestOptions,reviewRequests,offerFor,takeGoods,giveGoods,type RequestOption} from './requests';
export {woodlandAct,woodlandOptions,woodlandSpots,placeWoodland,visibleWoodland,WOODLAND_DEFS,type WoodlandAction,type WoodlandOption} from './woodland';
export {surveyRuin,methodHintFor,ruinRows,tickRuinExplore,type RuinRow} from './ruinExplore';

export const neighboursEnabled=(s:Pick<GameState,'neighbours'>)=>s.neighbours!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureNeighboursState(s:GameState):NeighboursState{s.neighbours??=emptyNeighboursState();return s.neighbours;}

registerTickHook('neighbours:tick',(g,dt)=>{if(!g.state.neighbours)return;reviewRequests(g);tickWoodland(g);tickRuinExplore(g,dt);});
registerStateSanitizer('neighbours:schema',sanitizeNeighboursState);

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const compass=(from:{x:number;z:number},to:{x:number;z:number})=>{const a=Math.atan2(to.x-from.x,-(to.z-from.z)),n=['north','north-east','east','south-east','south','south-west','west','north-west'];return n[((Math.round(a/(Math.PI/4))%8)+8)%8];};
export type NeighboursView={
 requests:{id:number;title:string;text:string;status:'open'|'accepted';who:string;where:{x:number;z:number;meters:number;compass:string};options:RequestOption[]}[];
 woodland:{id:number;name:string;label:string;size:number;trust:number;status:string;hostile:boolean;where:{x:number;z:number;meters:number;compass:string};options:WoodlandOption[]}[];
 ruins:RuinRow[];recent:{id:number;title:string;status:string}[];
};
/** Read-only view for the UI. null when the feature is off, so nothing renders. */
export function neighboursView(g:Game):NeighboursView|null{
 const st=g.state.neighbours;if(!st)return null;
 const from=g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='leader')??g.campOf(0),where=(p:{x:number;z:number})=>({x:p.x,z:p.z,meters:Math.round(dist(from,p)),compass:compass(from,p)});
 return{
  requests:st.requests.map(q=>({id:q.id,title:q.title,text:q.text,status:q.status==='accepted'?'accepted' as const:'open' as const,who:(TEAM_NAMES as readonly string[])[q.team]??`society ${q.team}`,where:where(q),options:q.status==='open'?requestOptions(g,q):[]})),
  woodland:visibleWoodland(g).map(w=>({id:w.id,name:w.name,label:WOODLAND_DEFS[w.kind].label,size:w.size,trust:Math.round(w.trust*100)/100,status:w.status,hostile:w.hostile,where:where(w),options:woodlandOptions(g,w)})),
  ruins:ruinRows(g),recent:st.closed.slice(-4).reverse().map(q=>({id:q.id,title:q.title,status:q.status})),
 };
}
