import {BUILDINGS} from './constants';
import {compactGrainWorkplace} from './cerealRules';
import type {Game} from './sim';
import {storeFloorFactor} from './homeFloors';
import type {BldType,Building,Cost} from './types';
import {shapeAreaPlots,validFieldShape,type FieldShape} from './fieldShape';
/** `shape`: a painted field's cell footprint (farm only); w/d are then its bounding box. */
export type PlotSize={w:number;d:number;shape?:FieldShape};
export function scalablePlot(type:BldType){return type==='farm'||type==='warehouse'||type==='pen';}
export function expandablePlot(type:BldType){return scalablePlot(type)||compactGrainWorkplace(type);}
export function expandedGrainWorkplace(b:Pick<Building,'type'|'w'|'d'>){
 return compactGrainWorkplace(b.type)&&plotArea(b)>1;
}
export const PLOT_SIZE_RULES={farmMaximumAxisMultiple:16,otherMaximumAxisMultiple:3} as const;
export function maximumPlotAxisMultiple(type:BldType){return type==='farm'?PLOT_SIZE_RULES.farmMaximumAxisMultiple:PLOT_SIZE_RULES.otherMaximumAxisMultiple;}
/** Physical row places, not invented workers: dispatch still selects real eligible people. */
export function fieldCrewSlots(b:Pick<Building,'type'|'w'|'d'>){return Math.ceil(3*plotArea(b));}
/** Same real seed quote is used by the preview and final placement action. */
export function fieldSeedIssue(available:number,required:number){const missing=Math.max(0,required-available);return missing>0?`Need ${missing} more seeds to mark this field`:null;}
export function validPlot(type:BldType,size:PlotSize){
 const base=BUILDINGS[type];
 if(size.shape&&(type!=='farm'||!validFieldShape(size.shape,size)))return false;
 if(!expandablePlot(type)||!Number.isFinite(size.w)||!Number.isFinite(size.d)||size.w<base.w||size.d<base.d||size.w>base.w*maximumPlotAxisMultiple(type)||size.d>base.d*maximumPlotAxisMultiple(type))return false;
 return !compactGrainWorkplace(type)||(size.w%base.w===0&&size.d%base.d===0);
}
export function plotArea(b:Pick<Building,'type'|'w'|'d'>&{shape?:FieldShape}){
 if(b.shape&&b.type==='farm')return Math.round(shapeAreaPlots(b.shape)*1e6)/1e6;
 const base=BUILDINGS[b.type];
 return expandablePlot(b.type)?Math.max(1,Math.round(b.w*b.d/(base.w*base.d)*1e6)/1e6):1;
}
/** The ground a building holds, with an extension that is on its way. An extension may grow to one side: its middle is then its own. */
export function reservedPlot(b:Pick<Building,'x'|'z'|'w'|'d'|'expansion'>){const e=b.expansion;return e?{x:e.x??b.x,z:e.z??b.z,w:e.w,d:e.d}:{x:b.x,z:b.z,w:b.w,d:b.d};}
export const PLOT_DRAG_RULES={minimumPointerPixels:8,minimumWorldMeters:2} as const;
export function plotDragIntent(start:{x:number;y:number}|null,pointer:{x:number;y:number},a:{x:number;z:number},b:{x:number;z:number}){
 return !!start&&Math.hypot(pointer.x-start.x,pointer.y-start.y)>=PLOT_DRAG_RULES.minimumPointerPixels&&Math.hypot(b.x-a.x,b.z-a.z)>PLOT_DRAG_RULES.minimumWorldMeters;
}
export function dragPlot(type:BldType,a:{x:number;z:number},b:{x:number;z:number}){
 const base=BUILDINGS[type];
 const w=Math.min(base.w*maximumPlotAxisMultiple(type),Math.max(base.w,Math.ceil(Math.abs(b.x-a.x)/2)*2));
 const d=Math.min(base.d*maximumPlotAxisMultiple(type),Math.max(base.d,Math.ceil(Math.abs(b.z-a.z)/2)*2));
 return {x:a.x+Math.sign(b.x-a.x||1)*w/2,z:a.z+Math.sign(b.z-a.z||1)*d/2,w,d};
}
export function penFenceWood(size:PlotSize){const base=BUILDINGS.pen;return Math.ceil(base.wood*(.25+.75*(size.w+size.d)/(base.w+base.d))-1e-6);}
/** `posts`: logs for the rows of interior posts a wider store needs (forces/buildings.ts enlargedAisle), fixed when the extension is planned. */
export function expansionCost(b:Pick<Building,'type'|'w'|'d'>&{storeys?:number},size:PlotSize&{posts?:number}){
 const delta=Math.max(0,plotArea({...b,...size})-plotArea(b));
 if(b.type==='pen')return{wood:Math.max(0,penFenceWood(size)-penFenceWood(b))};
 if(compactGrainWorkplace(b.type)){
  const base=BUILDINGS[b.type];
  return {wood:Math.ceil(base.wood*delta),stone:Math.ceil(base.stone*delta)};
 }
 return b.type==='farm'?{seeds:Math.ceil(4*delta-1e-6)}:{wood:Math.ceil(60*delta*storeFloorFactor(b)-1e-6)+(size.posts??0)};
}

/** The quoted footprint stays fixed. Every demand forecast sees just the
 * unpaid balance, including before the first tick of a legacy drawing. */
export function expansionBalance(b:Building):Cost{
 const e=b.expansion;if(!e||e.paid)return {};
 const quote=expansionCost(b,{w:e.w,d:e.d,posts:e.posts});
 if(b.type==='farm')return quote;
 return {wood:(quote.wood??0)-(e.reserved?.wood??0),stone:(quote.stone??0)-(e.reserved?.stone??0)};
}
/** Claim whole units from actual stock in construction-priority order. No
 * worker is needed to earmark goods, only to turn them into a larger building. */
export function fundExpansion(g:Game,b:Building){
 const e=b.expansion;
 if(!e||e.paid||b.type==='farm'||b.hp<=0||b.planPaused||g.state.ended||g.state.weather==='storm')return;
 const t=g.tribe(b.team);if(!t)return;
 const due=expansionBalance(b);
 const wood=Math.max(0,Math.min(due.wood??0,Math.floor(t.wood)));
 const stone=Math.max(0,Math.min(due.stone??0,Math.floor(t.stone)));
 if(!(wood||stone)||!g.canAfford(b.team,{wood,stone}))return;
 g.spend(b.team,{wood,stone});
 const held=e.reserved??={wood:0,stone:0};
 held.wood+=wood;held.stone+=stone;
 if(wood===due.wood&&stone===due.stone)g.workBoard.reset();
}
export function expansionStatus(g:Game,b:Building){
 const e=b.expansion;if(!e)return '';
 if(e.paid)return e.progress>=1?'Done as soon as people step outside':`Expanding ${Math.floor(e.progress*100)}%`;
 const quote=expansionCost(b,{w:e.w,d:e.d,posts:e.posts}),due=expansionBalance(b),t=g.tribe(b.team);
 if(b.type==='farm')return (t.seeds??0)>=(due.seeds??0)?'Materials ready':'Waiting for seeds';
 const tally=(['wood','stone'] as const).flatMap(k=>{
  const total=quote[k]??0;
  return total>0?[`${e.reserved?.[k]??0}/${total} ${k==='wood'?'logs':'stone'}`]:[];
 });
 const ready=!due.wood&&!due.stone;
 return [tally.length?'Reserved '+tally.join(' · '):'',ready?'Ready to build':''].filter(Boolean).join(' · ');
}
