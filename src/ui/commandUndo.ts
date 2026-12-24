import type {Game} from '../game/sim';
import {routeCorridors,roadSurfaced} from '../game/routeWear';
import {cancelRoad} from '../game/forces/roadCrews';
import {cancelManualHall} from '../game/settlements/manualHall';
import {pendingSitePreparation,cancelSitePreparation} from '../game/sitePreparation';
/** Stock a fresh placement can draw from the village store. */
export const UNDO_STOCK=['food','wood','stone','copper','iron','seeds'] as const;
type StockKey=typeof UNDO_STOCK[number];
export type StockSnapshot=Record<StockKey,number>;
/** How long the undo chip stays after a placement, in real seconds. */
export const UNDO_WINDOW_SECONDS=5;
export type PlacementUndo={buildingId:number;spent:Partial<StockSnapshot>;placedAt:number;/** a wall laid in one drag comes back up as one */group?:PlacementUndo[];/** a drawn road, by its way id (buildingId is then -1) */road?:number};
export function stockSnapshot(g:Game,team=0):StockSnapshot{const t=g.tribe(team);const out={} as StockSnapshot;for(const k of UNDO_STOCK)out[k]=Number((t as unknown as Record<string,number>)?.[k])||0;return out;}
/** Exactly what one placement took from the store (never negative). */
export function stockSpent(before:StockSnapshot,after:StockSnapshot):Partial<StockSnapshot>{const out:Partial<StockSnapshot>={};for(const k of UNDO_STOCK){const d=before[k]-after[k];if(d>1e-9)out[k]=d;}return out;}
export function undoIssue(g:Game,u:PlacementUndo|null|undefined):string|null{
 if(!u)return 'Nothing to undo';
 if(u.group){const all=u.group.map(x=>undoIssue(g,x));return all.some(i=>i===null)?null:all.find(i=>i!=='That site is already gone')??'That site is already gone';}
 if(u.road!==undefined){const c=routeCorridors(g).find(c=>c.id===u.road&&c.surface?.team===0);return!c?'That road is already gone':roadSurfaced(c)?'The road is finished':null;}
 const b=g.state.buildings.find(b=>b.id===u.buildingId&&b.team===0);
 if(!b||b.hp<=0)return 'That site is already gone';
 if((b.build||0)>0)return 'Building work has started — select it and reclaim instead';
 return null;
}
/** Cancel a just-placed site and refund exactly what was spent placing it; work already done is never refunded. */
export function undoPlacement(g:Game,u:PlacementUndo):{accepted:boolean;reason:string}{
 const issue=undoIssue(g,u);if(issue)return{accepted:false,reason:issue};
 if(u.road!==undefined){const back=cancelRoad(g,routeCorridors(g).find(c=>c.id===u.road)!)!;return{accepted:true,reason:`Road undone · ${back.stone} stone, ${back.wood} logs back`};}
 if(u.group){
  const before=stockSnapshot(g);let gone=0,kept=0;
  for(const x of u.group){if(undoPlacement(g,x).accepted)gone++;else if(g.state.buildings.some(b=>b.id===x.buildingId&&b.hp>0))kept++;}
  const back=Object.entries(stockSpent(stockSnapshot(g),before)).map(([k,n])=>`${Math.round(n)} ${k==='wood'?'logs':k}`);
  return{accepted:true,reason:`Wall undone: ${gone} sections${back.length?` · ${back.join(', ')} back`:''}${kept?` · ${kept} already begun stay`:''}`};
 }
 const b=g.state.buildings.find(b=>b.id===u.buildingId)!;
 if(g.state.selBld===b)g.clearSelect();
 if(pendingSitePreparation(b)){cancelSitePreparation(g,b);return{accepted:true,reason:'Placement undone — reserved materials returned'};}
 cancelManualHall(g,b);
 const t=g.tribe(0) as unknown as Record<string,number>;
 const back:string[]=[];
 if(!b.plannedCost)for(const k of UNDO_STOCK){const n=u.spent[k]||0;if(n>0){t[k]=(t[k]||0)+n;back.push(`${Math.round(n*10)/10} ${k}`);}}
 b.hp=0;b.queue=[];g.state.walkDirty=true;g.workBoard.reset();
 return{accepted:true,reason:back.length?`Placement undone — ${back.join(', ')} returned`:'Placement undone — nothing had been spent'};
}
