import type {Game} from '@/game/sim';
import type {Engine} from '@/game/engine';
import type {Unit,HudSnapshot} from '@/game/types';
import {hearthLedger,territoryHall} from '@/game/settlements/hearthCap';
import {isDependent} from '@/game/settlement';
import {hasTaskCommitment} from '@/game/workCommitments';
import {SCOPE_RADIUS} from '@/game/realm/regions';

export const SETTLEMENT_SCOPE_EVENT='hearthwild:settlement-scope';
export function requestSettlementScope(hallId:number|null){window.dispatchEvent(new CustomEvent(SETTLEMENT_SCOPE_EVENT,{detail:hallId}));}
export function scopeHalls(g:Game){return g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));}
export function inScopePoint(g:Game,hallId:number|null,p:{x:number;z:number}){
 return hallId===null||territoryHall(scopeHalls(g),p)?.id===hallId;
}
export function scopePeople(g:Game,hallId:number|null){
 const halls=scopeHalls(g);
 const ids=new Set(g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0).map(h=>h.id));
 return g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&(hallId===null||(u.homeHall!==undefined&&ids.has(u.homeHall)?u.homeHall:territoryHall(halls,u)?.id)===hallId));
}
export function scopeIdle(g:Game,hallId:number|null){
 return scopePeople(g,hallId).filter(u=>u.type==='worker'&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!u.militia&&!u.resting&&!u.emergency&&!u.recalled&&!u.buildOrder&&u.drill==null&&u.escortId===undefined&&!u.scout&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.carry===0&&(u.order==='hold'||u.order==='idle'));
}
export function scopeBuildings(g:Game,hallId:number|null){
 const halls=scopeHalls(g);
 return g.state.buildings.filter(b=>{
  if(b.team!==0||b.hp<=0)return false;
  if(hallId===null)return true;
  const h=territoryHall(halls,b);return h?.id===hallId&&Math.hypot(h.x-b.x,h.z-b.z)<=SCOPE_RADIUS;
 });
}
/** Only a live, completed, player-owned town hall changes the resource and command scope. */
export function selectedTownHall(g:Game,selection:HudSnapshot['selection']){
 return selection.kind==='building'&&selection.type==='townhall'&&selection.team===0&&selection.completed
  ?scopeHalls(g).find(b=>b.id===selection.buildingId)?.id??null:null;
}
/** A direct hall click is already selected: do not clear it or issue another worker selection. */
export function focusSelectedTown(engine:Engine,hallId:number){
 const hall=scopeHalls(engine.game).find(b=>b.id===hallId);if(!hall)return false;
 engine.activeSettlementHall=hallId;engine.focusMinimap(hall.x,hall.z);engine.pushHud();return true;
}
export function focusSettlement(engine:Engine,hallId:number|null){
 if(hallId!==null){
  const hall=scopeHalls(engine.game).find(b=>b.id===hallId);if(!hall)return;
  if(engine.isWorkerSession)engine.setWorkerSelection({selectedUnitIds:[],selectedBuildingId:hall.id});
  else engine.game.selectEntity(hall);
  focusSelectedTown(engine,hall.id);return;
 }
 engine.activeSettlementHall=null;
 if(engine.isWorkerSession)engine.setWorkerSelection({selectedUnitIds:[]});else engine.clearSelection();
 engine.focusHome();engine.pushHud();
}
export function focusResident(engine:Engine,person:Unit){
 if(engine.isWorkerSession)engine.setWorkerSelection({selectedUnitIds:[person.id]});
 else{engine.game.clearSelect();engine.game.selectEntity(person);}
 engine.focusMinimap(person.x,person.z);engine.pushHud();
}
export function settlementOptions(g:Game){return hearthLedger(g).sort((a,b)=>Number(b.capital)-Number(a.capital)||a.hall-b.hall);}
