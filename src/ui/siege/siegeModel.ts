import type {Game} from '../../game/sim';
import {siegeView,siegeDeployIssue,type SiegeView} from '../../game/siege/index';
import {FORT_TYPES,targetOk} from '../../game/siege/devices';
import {DEVICE_DEFS,type DeviceKind} from '../../game/siege/rules';

/** Pure read model for the riding and siege card. Null (no panel at all) when the world keeps no state.siege. */
export type SiegeCardModel={view:SiegeView;selected:number[];targets:{id:number;label:string}[];fp:boolean};
const costText=(c:{wood:number;stone:number;iron?:number;copper?:number;items:Record<string,number>})=>[c.wood?`${c.wood} timber`:'',c.stone?`${c.stone} stone`:'',c.iron?`${c.iron} iron`:'',c.copper?`${c.copper} copper`:'',...Object.entries(c.items).filter(([,n])=>n>0).map(([k,n])=>`${n} ${k}`)].filter(Boolean).join(', ');
export {costText};
export const stateWord=(s:string)=>s;
export function siegeCardModel(g:Game,firstPerson=false):SiegeCardModel|null{
 const view=siegeView(g);if(!view)return null;
 const selected=g.selectedUnits().filter(u=>u.team===0&&u.hp>0).map(u=>u.id);
 const targets:{id:number;label:string}[]=[];
 for(const a of view.advice)targets.push({id:a.target,label:a.title});
 const sb=g.state.selBld;if(sb&&sb.team!==0&&g.isFoe(0,sb.team)&&!targets.some(t=>t.id===sb.id)&&(FORT_TYPES.includes(sb.type)||sb.type==='townhall'||sb.raiderCamp))targets.push({id:sb.id,label:`Selected ${sb.raiderCamp?'camp':sb.type}`});
 return{view,selected,targets,fp:firstPerson};
}
export {siegeDeployIssue,targetOk,DEVICE_DEFS};export type {DeviceKind};
