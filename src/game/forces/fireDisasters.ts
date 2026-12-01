/**
 * D2 drought and flood events beyond bridge floods (backlog WLD-10). Optional state.fires.events; absent = none. Weather already has 'drought' and
 * 'flood' as states; this layer turns each spell into a recorded event with a warning banner when it starts and a recovery banner when it ends:
 *  - drought: wells run low (fire.ts suppression), fuel is dry (weatherFactors), so fire is likelier; no other loss.
 *  - flood: low ground floods. Each check, a finished building standing within floodFreeboard of the water surface is damaged (never below
 *    floodHpFloor of its max hp) and, once per event, a share of its local store is spoiled. Bridges keep their own F1 flood rules. A flood also douses fire.
 * Deterministic, capped, one pass per D1 check.
 */
import type {Game} from '../sim';
import {BUILDINGS} from '../constants';
import {buildingStore} from '../buildingStores';
import type {FireState} from './fire';

export type Disaster={id:number;kind:'drought'|'flood';startedAt:number;endedAt?:number;damaged:number;spoiled:number;hit:number[]};
export const DISASTER_RULES=Object.freeze({
 /** buildings whose ground is within this many metres above the water surface are flooded */floodFreeboard:.9,
 /** hp share lost per check, never below this share of max hp */floodHpLoss:.04,floodHpFloor:.5,/** share of local store spoiled once per event */spoilShare:.35,
 /** never touched by the flood rule (bridges have F1, water-side types stand in water) */exempt:['bridge','dock','farm','trench','canal','aqueduct','watermill'] as readonly string[],
 maximumEvents:12,maximumHit:200,
});
export const disasterOpen=(g:Game,kind:Disaster['kind'])=>g.state.fires?.events?.find(e=>e.kind===kind&&e.endedAt===undefined);
const near=(g:Game)=>g.state.buildings.some(b=>b.team===0&&b.hp>0);
function spoil(g:Game,id:number){
 const st=buildingStore(g,id);if(!st)return 0;let lost=0;
 for(const bag of [st.inputs,st.outputs])for(const k of Object.keys(bag)){const n=(bag as Record<string,number>)[k]||0,l=Math.floor(n*DISASTER_RULES.spoilShare);if(l>0){(bag as Record<string,number>)[k]=n-l;lost+=l;}}
 return lost;
}
export function tickDisasters(g:Game,f:FireState){
 const D=DISASTER_RULES,w=g.state.weather,ev=(f.events??=[]);
 for(const kind of ['drought','flood'] as const){
  const open=disasterOpen(g,kind);
  if(w===kind&&!open){ev.push({id:g.id(),kind,startedAt:g.state.time,damaged:0,spoiled:0,hit:[]});while(ev.length>D.maximumEvents)ev.shift();
   if(near(g))g.banner(kind==='drought'?'Drought. The wells run low and everything is tinder dry: keep fires tended, cut firebreaks, and keep a bucket line ready.':'Flood. Low ground will be awash: move stores off the floor and keep people from the water.',7);}
  else if(w!==kind&&open){open.endedAt=g.state.time;
   if(near(g))g.banner(kind==='drought'?'The drought has broken. Wells recover.':`The flood is going down.${open.damaged?` ${open.damaged} building${open.damaged>1?'s':''} damaged${open.spoiled?`, ${open.spoiled} stored goods spoiled`:''}. Repair them from the building panel.`:' Nothing was damaged.'}`,7);}
 }
 const fl=disasterOpen(g,'flood');if(!fl)return;
 for(const b of g.state.buildings){
  if(b.hp<=0||!g.finished(b)||D.exempt.includes(b.type)||!BUILDINGS[b.type])continue;
  if(g.height(b.x,b.z)-g.waterAt(b.x,b.z)>=D.floodFreeboard)continue;
  const floor=b.maxHp*D.floodHpFloor;if(b.hp>floor)b.hp=Math.max(floor,b.hp-b.maxHp*D.floodHpLoss);
  if(!fl.hit.includes(b.id)&&fl.hit.length<D.maximumHit){fl.hit.push(b.id);fl.damaged++;fl.spoiled+=spoil(g,b.id);}
 }
}
export function sanitizeDisasters(r:Record<string,unknown>):{events?:Disaster[]}{
 if(r.events===undefined)return{};const fin=(n:unknown,lo=0,hi=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 const events=(Array.isArray(r.events)?r.events as Record<string,unknown>[]:[]).filter(e=>e&&Number.isInteger(e.id)&&['drought','flood'].includes(e.kind as string)&&fin(e.startedAt)&&(e.endedAt===undefined||fin(e.endedAt))&&fin(e.damaged)&&fin(e.spoiled)&&Array.isArray(e.hit)&&(e.hit as unknown[]).every(n=>Number.isInteger(n))).map(e=>({...e,hit:(e.hit as number[]).slice(0,DISASTER_RULES.maximumHit)})).slice(-DISASTER_RULES.maximumEvents) as unknown as Disaster[];
 return{events};
}
